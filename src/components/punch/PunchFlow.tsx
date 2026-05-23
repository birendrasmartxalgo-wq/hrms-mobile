/**
 * PunchFlow — modal that walks the user through location → selfie → upload → success.
 *
 * Owns the camera, geolocation, geofence pre-check, presigned upload, and punch
 * call. The screen that mounts it (`app/(tabs)/attendance.tsx`) is responsible
 * only for showing today's status + opening this modal on action.
 *
 * All existing logic from the legacy inline flow is preserved verbatim — only
 * the chrome (step indicator, capture overlay, success card) is new. See
 * design_screen/screens-b.jsx:245-431 for the visual spec.
 */
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet as RNStyleSheet,
  Text,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { api } from '../../api/client';
import { Icon } from '../core/Icon';
import { enqueueAction, queuedCount } from '../../services/offlineQueue';
import { signSelfieUpload, uploadToS3 } from '../../services/presignedUpload';
import { checkGeofence } from '../../services/geofence';

export type PunchMode = 'punch-in' | 'punch-out';

type GeofenceState =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'ok'; distance: number; radius: number }
  | { kind: 'outside'; distance: number; radius: number }
  | { kind: 'denied' }
  | { kind: 'error'; message: string };

type Phase = 'location' | 'camera' | 'submitting' | 'success';

type PunchResultBody = {
  message?: string;
  attendance?: { punchIn?: { time?: string }; punchOut?: { time?: string } };
};

interface PunchFlowProps {
  open: boolean;
  mode: PunchMode;
  employeeId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

async function punchWithKey(
  type: PunchMode,
  params: { lat: number; lng: number; accuracy: number; selfieKey: string },
): Promise<{ ok: boolean; status: number; body: any } | { networkError: true }> {
  try {
    const { data, error } = await api.post(`/attendance/${type}`, {
      lat: params.lat,
      lng: params.lng,
      accuracy: params.accuracy,
      source: 'mobile',
      selfieKey: params.selfieKey,
    });
    if (error) return { ok: false, status: error.status, body: error.value };
    return { ok: true, status: 200, body: data };
  } catch {
    return { networkError: true };
  }
}

async function punchMultipart(
  type: PunchMode,
  params: { lat: number; lng: number; accuracy: number; selfieUri: string },
): Promise<{ ok: boolean; status: number; body: any } | { networkError: true }> {
  const form = new FormData();
  form.append('lat', String(params.lat));
  form.append('lng', String(params.lng));
  form.append('accuracy', String(params.accuracy));
  form.append('source', 'mobile');
  form.append('selfie', { uri: params.selfieUri, name: 'selfie.jpg', type: 'image/jpeg' } as any);
  try {
    const { data, error } = await api.post(`/attendance/${type}`, form);
    if (error) return { ok: false, status: error.status, body: error.value };
    return { ok: true, status: 200, body: data };
  } catch {
    return { networkError: true };
  }
}

export function PunchFlow({ open, mode, employeeId, onClose, onSuccess }: PunchFlowProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const { theme } = useUnistyles();

  const [phase, setPhase] = useState<Phase>('location');
  const [geofence, setGeofence] = useState<GeofenceState>({ kind: 'idle' });
  const [location, setLocation] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [resultBody, setResultBody] = useState<PunchResultBody | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isPunchIn = mode === 'punch-in';
  const stepIndex = phase === 'location' ? 0 : phase === 'camera' || phase === 'submitting' ? 1 : 2;
  const stepLabel =
    phase === 'location'
      ? 'Verify location'
      : phase === 'camera'
        ? 'Take selfie'
        : phase === 'submitting'
          ? 'Submitting…'
          : isPunchIn
            ? "You're punched in"
            : 'Have a great evening!';

  useEffect(() => {
    if (!open) return;
    setPhase('location');
    setGeofence({ kind: 'idle' });
    setLocation(null);
    setResultBody(null);
    setError(null);
    void verifyLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function verifyLocation() {
    setGeofence({ kind: 'checking' });
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') {
      setGeofence({ kind: 'denied' });
      return;
    }
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const loc = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy ?? 0,
      };
      setLocation(loc);
      const fence = await checkGeofence({ lat: loc.lat, lng: loc.lng });
      if (!fence.configured) {
        setGeofence({ kind: 'ok', distance: 0, radius: 0 });
        return;
      }
      if (fence.withinGeofence) {
        setGeofence({ kind: 'ok', distance: Math.round(fence.distanceM), radius: fence.radiusM });
      } else {
        setGeofence({
          kind: 'outside',
          distance: Math.round(fence.distanceM),
          radius: fence.radiusM,
        });
      }
    } catch (e: any) {
      setGeofence({ kind: 'error', message: e?.message ?? 'Location error' });
    }
  }

  async function handleCapture() {
    if (!cameraRef.current || !location) return;
    setPhase('submitting');
    setError(null);

    let photoUri: string | undefined;
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.5, base64: false });
      photoUri = photo?.uri;
    } catch (e: any) {
      setPhase('camera');
      setError(e?.message ?? 'Failed to capture selfie');
      return;
    }
    if (!photoUri) {
      setPhase('camera');
      setError('Failed to capture selfie');
      return;
    }

    // Preferred: presigned PUT → JSON punch with selfieKey. Falls back to multipart.
    let result: Awaited<ReturnType<typeof punchWithKey>> | null = null;
    if (employeeId) {
      const signed = await signSelfieUpload({
        contentType: 'image/jpeg',
        employeeId,
      });
      if (signed) {
        const uploaded = await uploadToS3(signed, photoUri);
        if (uploaded) {
          result = await punchWithKey(mode, {
            lat: location.lat,
            lng: location.lng,
            accuracy: location.accuracy,
            selfieKey: signed.key,
          });
        }
      }
    }
    if (!result) {
      result = await punchMultipart(mode, {
        lat: location.lat,
        lng: location.lng,
        accuracy: location.accuracy,
        selfieUri: photoUri,
      });
    }

    if ('networkError' in result) {
      await enqueueAction({
        kind: 'punch',
        punchType: mode,
        lat: location.lat,
        lng: location.lng,
        accuracy: location.accuracy,
        selfieUri: photoUri,
      });
      const queued = await queuedCount();
      Alert.alert(
        'Offline',
        `No connection — punch ${isPunchIn ? 'in' : 'out'} saved. ${queued} action${
          queued === 1 ? '' : 's'
        } queued.`,
      );
      onSuccess();
      onClose();
      return;
    }

    if (result.ok) {
      setResultBody(result.body as PunchResultBody);
      setPhase('success');
      return;
    }

    const code = result.body?.code as string | undefined;
    const message = result.body?.message || `Punch ${mode} failed (HTTP ${result.status})`;
    setPhase('camera');
    setError(message);
    if (code === 'OUTSIDE_GEOFENCE') {
      // Re-check fence to update the UI before the user goes back.
      void verifyLocation();
    }
  }

  function handleDone() {
    onSuccess();
    onClose();
  }

  if (!permission?.granted && phase === 'camera') {
    // Camera permission needed before showing the live preview.
    return (
      <Modal visible={open} animationType="slide" transparent onRequestClose={onClose}>
        <View style={styles.root}>
          <Pressable style={styles.backdrop} onPress={onClose} />
          <View style={styles.sheet}>
            <SheetHeader step={stepIndex} label="Camera permission" onClose={onClose} />
            <View style={styles.permissionBox}>
              <Text style={styles.permissionText}>
                We need camera access to capture punch selfies.
              </Text>
              <Pressable
                onPress={requestPermission}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
              >
                <Text style={styles.primaryBtnText}>Grant Camera Permission</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible={open} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.sheet}>
          <SheetHeader step={stepIndex} label={stepLabel} onClose={onClose} />

          {phase === 'location' ? (
            <View style={styles.body}>
              <GeofenceCard state={geofence} />
              {geofence.kind === 'denied' ? (
                <Pressable
                  onPress={verifyLocation}
                  style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
                >
                  <Text style={styles.primaryBtnText}>Retry</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => setPhase('camera')}
                  disabled={geofence.kind !== 'ok' && geofence.kind !== 'outside'}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    (geofence.kind !== 'ok' && geofence.kind !== 'outside') && styles.primaryBtnDisabled,
                    pressed && styles.primaryBtnPressed,
                  ]}
                >
                  <Text style={styles.primaryBtnText}>Continue to Selfie</Text>
                  <Icon name="arrowRight" size={16} color={theme.colors.onPrimary} stroke={2.2} />
                </Pressable>
              )}
            </View>
          ) : null}

          {(phase === 'camera' || phase === 'submitting') ? (
            <View style={styles.body}>
              <View style={styles.cameraRingOuter}>
                <View style={styles.cameraRingInner}>
                  <View style={styles.cameraWrap}>
                    <CameraView ref={cameraRef} style={styles.camera} facing="front" />
                  </View>
                </View>
              </View>
              <Text style={styles.cameraHint}>
                {phase === 'submitting'
                  ? 'Uploading selfie…'
                  : 'Center your face in the frame'}
              </Text>
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
              {phase === 'submitting' ? (
                <ActivityIndicator size="large" color={theme.colors.primary} style={styles.spinner} />
              ) : (
                <Pressable
                  onPress={handleCapture}
                  style={({ pressed }) => [styles.shutter, pressed && styles.shutterPressed]}
                >
                  <View style={styles.shutterInner} />
                </Pressable>
              )}
            </View>
          ) : null}

          {phase === 'success' ? (
            <View style={styles.body}>
              <View
                style={[
                  styles.successCircle,
                  { backgroundColor: isPunchIn ? theme.colors.success100 : theme.colors.primary100 },
                ]}
              >
                <Icon
                  name={isPunchIn ? 'check' : 'logout'}
                  size={44}
                  color={isPunchIn ? theme.colors.success : theme.colors.primary700}
                  stroke={3}
                />
              </View>
              <Text style={styles.successTitle}>
                {isPunchIn ? "You're punched in" : 'Have a great evening!'}
              </Text>
              <Text style={styles.successSub}>
                {(isPunchIn
                  ? resultBody?.attendance?.punchIn?.time
                  : resultBody?.attendance?.punchOut?.time)
                  ? new Date(
                      (isPunchIn
                        ? resultBody!.attendance!.punchIn!.time
                        : resultBody!.attendance!.punchOut!.time)!,
                    ).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                  : new Date().toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
              </Text>

              <Pressable
                onPress={handleDone}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
              >
                <Text style={styles.primaryBtnText}>Done</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

function SheetHeader({
  step,
  label,
  onClose,
}: {
  step: number;
  label: string;
  onClose: () => void;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.grabber} />
      <View style={styles.headerTop}>
        <Text style={styles.stepText}>STEP {Math.min(step + 1, 3)} / 3</Text>
        <Pressable onPress={onClose} hitSlop={8}>
          <Icon name="x" size={20} />
        </Pressable>
      </View>
      <Text style={styles.headerTitle}>{label}</Text>
      <View style={styles.progressRow}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.progressDot, i <= step && styles.progressDotActive]} />
        ))}
      </View>
    </View>
  );
}

function GeofenceCard({ state }: { state: GeofenceState }) {
  if (state.kind === 'idle' || state.kind === 'checking') {
    return (
      <View style={styles.geoCard}>
        <ActivityIndicator />
        <Text style={styles.geoText}>Checking your location…</Text>
      </View>
    );
  }
  if (state.kind === 'denied') {
    return (
      <View style={styles.geoCardWarn}>
        <Icon name="pin" size={18} />
        <View style={{ flex: 1 }}>
          <Text style={styles.geoTitle}>Location permission denied</Text>
          <Text style={styles.geoSub}>Grant location access to verify you're at the office.</Text>
        </View>
      </View>
    );
  }
  if (state.kind === 'error') {
    return (
      <View style={styles.geoCardWarn}>
        <Icon name="pin" size={18} />
        <View style={{ flex: 1 }}>
          <Text style={styles.geoTitle}>Could not read location</Text>
          <Text style={styles.geoSub}>{state.message}</Text>
        </View>
      </View>
    );
  }
  if (state.kind === 'ok') {
    return (
      <View style={styles.geoCardOk}>
        <View style={styles.geoRipple} />
        <View style={{ flex: 1 }}>
          <Text style={styles.geoTitle}>Within office geofence</Text>
          {state.radius > 0 ? (
            <Text style={styles.geoSub}>
              {state.distance}m from center · within {state.radius}m radius
            </Text>
          ) : (
            <Text style={styles.geoSub}>Geofence not configured — proceeding.</Text>
          )}
        </View>
        <View style={styles.geoPill}>
          <Icon name="check" size={12} stroke={3} />
          <Text style={styles.geoPillText}>Verified</Text>
        </View>
      </View>
    );
  }
  // outside
  return (
    <View style={styles.geoCardWarn}>
      <Icon name="pin" size={18} />
      <View style={{ flex: 1 }}>
        <Text style={styles.geoTitle}>Outside office geofence</Text>
        <Text style={styles.geoSub}>
          You're {state.distance}m away (allowed {state.radius}m). The server may reject this punch.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    ...RNStyleSheet.absoluteFillObject,
    backgroundColor: theme.colors.overlayStrong,
  },
  sheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '92%',
    ...theme.shadow.s3,
  },
  header: { paddingHorizontal: 20, paddingBottom: 14 },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 4,
    backgroundColor: theme.colors.borderStrong,
    marginTop: 10,
    marginBottom: 14,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  stepText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    color: theme.colors.textMuted,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.4,
    color: theme.colors.text,
    marginTop: 2,
  },
  progressRow: { flexDirection: 'row', gap: 4, marginTop: 12 },
  progressDot: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.colors.border,
  },
  progressDotActive: { backgroundColor: theme.colors.primary },

  body: {
    paddingHorizontal: 20,
    paddingBottom: 54,
    paddingTop: 4,
    gap: theme.spacing.lg,
    alignItems: 'stretch',
  },

  geoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: theme.colors.surface2,
    borderRadius: 12,
  },
  geoCardOk: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: theme.colors.success50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.success100,
  },
  geoCardWarn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: theme.colors.warn50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.warn100,
  },
  geoRipple: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.colors.success,
  },
  geoText: {
    fontSize: 14,
    color: theme.colors.text,
  },
  geoTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.text,
  },
  geoSub: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  geoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.success100,
  },
  geoPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.success,
  },

  cameraRingOuter: {
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 3,
    borderColor: '#D4A017',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 0 18px rgba(212, 160, 23, 0.35)',
  },
  cameraRingInner: {
    width: 248,
    height: 248,
    borderRadius: 124,
    borderWidth: 2,
    borderColor: '#F5D064',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraWrap: {
    width: 236,
    height: 236,
    borderRadius: 118,
    overflow: 'hidden',
  },
  camera: { flex: 1 },
  cameraHint: {
    textAlign: 'center',
    fontSize: 13,
    color: theme.colors.textMuted,
  },
  errorText: {
    textAlign: 'center',
    fontSize: 13,
    color: theme.colors.danger,
    fontWeight: '600',
  },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: theme.colors.surface,
    borderWidth: 4,
    borderColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    ...theme.shadow.primary,
  },
  shutterPressed: { opacity: theme.opacity.pressed, transform: [{ scale: 0.96 }] },
  shutterInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.colors.primary,
  },
  spinner: { alignSelf: 'center' },

  successCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    color: theme.colors.text,
  },
  successSub: {
    textAlign: 'center',
    color: theme.colors.textMuted,
    marginTop: -8,
  },

  permissionBox: {
    padding: 20,
    gap: 16,
    alignItems: 'stretch',
  },
  permissionText: {
    textAlign: 'center',
    fontSize: 14,
    color: theme.colors.text,
  },

  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    ...theme.shadow.primary,
  },
  primaryBtnDisabled: { opacity: theme.opacity.disabled },
  primaryBtnPressed: { opacity: theme.opacity.pressed },
  primaryBtnText: {
    color: theme.colors.onPrimary,
    fontWeight: '600',
    fontSize: 15,
  },
}));
