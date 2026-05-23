/**
 * Attendance — today's status + entry points to the punch flow modal.
 *
 * The camera, geolocation, presigned upload, and the punch API call live in
 * `src/components/punch/PunchFlow.tsx` (the polished modal). This screen only:
 *   1. shows today's status (punched in / out, source, hours)
 *   2. exposes Punch-In / Punch-Out buttons that open the modal
 *   3. surfaces the offline queue + repunch-request banner
 */
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { api } from '../../src/api/client';
import { GlassContainer } from '../../src/components/core/GlassContainer';
import { Icon } from '../../src/components/core/Icon';
import { Banner } from '../../src/components/ui';
import { PunchFlow, type PunchMode } from '../../src/components/punch/PunchFlow';
import { drainQueue, queuedCount } from '../../src/services/offlineQueue';
import {
  readTodaySnapshot,
  writeTodaySnapshot,
} from '../../src/services/attendanceCache';
import { useAuthStore } from '../../src/store/useAuthStore';

async function fetchToday(): Promise<any | null> {
  const { data, error } = await api.get('/attendance/today');
  if (error) return null;
  return data;
}

async function fetchRepunchStatus(): Promise<{ status: 'pending' | 'approved' | 'rejected' } | null> {
  const { data, error } = await api.get<{ data: any }>('/attendance/repunch-status');
  if (error || !data) return null;
  return (data as any)?.data || null;
}

function fmtTime(iso?: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fmtHours(minutes?: number): string {
  if (!minutes || minutes < 0) return '0h 00m';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export default function AttendanceScreen() {
  const [today, setToday] = useState<any | null>(null);
  const [pending, setPending] = useState(0);
  const [repunch, setRepunch] = useState<{ status: 'pending' | 'approved' | 'rejected' } | null>(
    null,
  );
  const [punchMode, setPunchMode] = useState<PunchMode | null>(null);
  const { theme } = useUnistyles();

  const user = useAuthStore((s) => s.user);
  const employeeId = ((user?.employee as any)?._id || user?.employee) as string | undefined;
  const empIdStr = employeeId ? String(employeeId) : undefined;

  const refreshState = useCallback(async () => {
    const drain = await drainQueue();
    const [fresh, rp] = await Promise.all([fetchToday(), fetchRepunchStatus()]);
    if (fresh) {
      setToday(fresh);
      writeTodaySnapshot(fresh);
    }
    setRepunch(rp);
    setPending(await queuedCount());
    if (drain.replayed > 0) {
      Alert.alert(
        'Synced',
        `${drain.replayed} offline punch${drain.replayed > 1 ? 'es' : ''} synced.`,
      );
    }
  }, []);

  useEffect(() => {
    (async () => {
      const cached = await readTodaySnapshot();
      if (cached) setToday(cached);
      await refreshState();
    })();
  }, [refreshState]);

  useFocusEffect(
    useCallback(() => {
      refreshState();
    }, [refreshState]),
  );

  const att = today?.attendance ?? {};
  const punchedIn = !!att.punchIn?.time;
  const punchedOut = !!att.punchOut?.time;
  const inDisabled = punchedIn && !punchedOut;
  const outDisabled = !punchedIn || punchedOut;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      <GlassContainer style={styles.heroCard}>
        <View style={styles.heroHeader}>
          <View>
            <Text style={styles.heroLabel}>Today</Text>
            <Text style={styles.heroDate}>
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'long',
                day: '2-digit',
                month: 'short',
              })}
            </Text>
          </View>
          <View
            style={[
              styles.statusPill,
              {
                backgroundColor: punchedOut
                  ? theme.colors.primary100
                  : punchedIn
                    ? theme.colors.success100
                    : theme.colors.bgAlt,
              },
            ]}
          >
            <Text
              style={[
                styles.statusPillText,
                {
                  color: punchedOut
                    ? theme.colors.primary700
                    : punchedIn
                      ? theme.colors.success
                      : theme.colors.textMuted,
                },
              ]}
            >
              {punchedOut ? 'Done' : punchedIn ? 'At work' : 'Not in yet'}
            </Text>
          </View>
        </View>

        <View style={styles.heroStats}>
          <Stat label="In" value={fmtTime(att.punchIn?.time)} />
          <View style={styles.statDivider} />
          <Stat label="Out" value={fmtTime(att.punchOut?.time)} />
          <View style={styles.statDivider} />
          <Stat label="Hours" value={fmtHours(att.netWorkingMinutes)} />
        </View>
      </GlassContainer>

      {pending > 0 ? (
        <Banner variant="info" icon="refresh">
          {pending} action{pending > 1 ? 's' : ''} queued · will sync on reconnect
        </Banner>
      ) : null}

      {repunch?.status === 'pending' ? (
        <Banner variant="warn" icon="clock">Re-punch request pending admin approval</Banner>
      ) : null}
      {repunch?.status === 'approved' ? (
        <Banner variant="success" icon="check">Re-punch approved — you can punch in again</Banner>
      ) : null}
      {repunch?.status === 'rejected' ? (
        <Banner variant="danger" icon="x">Re-punch request rejected</Banner>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          onPress={() => setPunchMode('punch-in')}
          disabled={inDisabled}
          style={({ pressed }) => [
            styles.actionBtn,
            styles.punchInBtn,
            inDisabled && styles.actionBtnDisabled,
            pressed && !inDisabled && styles.actionBtnPressed,
          ]}
        >
          <Icon name="arrowRight" size={18} color={theme.colors.onPrimary} stroke={2.2} />
          <Text style={styles.punchInText}>Punch In</Text>
        </Pressable>

        <Pressable
          onPress={() => setPunchMode('punch-out')}
          disabled={outDisabled}
          style={({ pressed }) => [
            styles.actionBtn,
            styles.punchOutBtn,
            outDisabled && styles.actionBtnDisabled,
            pressed && !outDisabled && styles.actionBtnPressed,
          ]}
        >
          <Icon name="logout" size={18} color={theme.colors.primary} stroke={2.2} />
          <Text style={styles.punchOutText}>Punch Out</Text>
        </Pressable>
      </View>

      <PunchFlow
        open={!!punchMode}
        mode={punchMode ?? 'punch-in'}
        employeeId={empIdStr}
        onClose={() => setPunchMode(null)}
        onSuccess={refreshState}
      />
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  scroll: {
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  heroCard: { padding: theme.spacing.lg },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: theme.colors.textMuted,
  },
  heroDate: {
    fontSize: theme.typography.size.xl,
    fontWeight: '700',
    color: theme.colors.text,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radii.pill,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  heroStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  stat: { flex: 1 },
  statDivider: { width: 1, height: 36, backgroundColor: theme.colors.border },
  statLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  statValue: {
    fontSize: theme.typography.size.lg,
    fontWeight: '700',
    color: theme.colors.text,
    marginTop: 4,
  },

  actions: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: theme.radii.md,
  },
  actionBtnDisabled: { opacity: theme.opacity.disabled },
  actionBtnPressed: { opacity: theme.opacity.pressed },
  punchInBtn: {
    backgroundColor: theme.colors.primary,
    ...theme.shadow.primary,
  },
  punchInText: {
    color: theme.colors.onPrimary,
    fontWeight: '700',
    fontSize: 15,
  },
  punchOutBtn: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  punchOutText: {
    color: theme.colors.primary,
    fontWeight: '700',
    fontSize: 15,
  },
}));
