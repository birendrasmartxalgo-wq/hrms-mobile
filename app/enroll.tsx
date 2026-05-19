/**
 * EnrollWizard — HR/admin three-step new-employee enrollment.
 * Ported from design_screen/screens-d.jsx:577.
 *
 * Step 1: details form  → POST /api/v1/employees (captures new _id)
 * Step 2: documents     → per-doc presigned PUT + POST /:id/documents/by-key
 * Step 3: review        → done (record + uploads already persisted)
 *
 * Mobile uses the JSON sibling route (added in G4); the multipart route stays
 * for the web admin.
 */
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet as RNStyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, Stack } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Icon } from '../src/components/core/Icon';
import {
  registerDocumentByKey,
  signUpload,
  uploadToS3,
} from '../src/services/presignedUpload';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:6000';

type Form = {
  name: string;
  email: string;
  empId: string;
  department: string;
  designation: string;
  role: 'employee' | 'hr' | 'admin';
  dateOfJoining: string;
  phone: string;
  password: string;
};

type DocSlot = {
  type: string;
  label: string;
  required: boolean;
};

type SlotStatus = 'idle' | 'picking' | 'uploading' | 'uploaded' | 'failed';

type SlotState = {
  status: SlotStatus;
  fileName?: string;
  error?: string;
};

const DOC_SLOTS: DocSlot[] = [
  { type: 'aadhar', label: 'Aadhar Card', required: true },
  { type: 'pan', label: 'PAN Card', required: true },
  { type: 'bank_details', label: 'Bank Account Details', required: true },
  { type: 'qualification_cert', label: 'Highest Qualification Cert', required: true },
  { type: 'offer_letter', label: 'Offer Letter', required: true },
  { type: 'joining_letter', label: 'Joining Letter', required: true },
  { type: 'nda', label: 'Company Signed NDA', required: true },
  { type: 'relieving_letter', label: 'Relieving Letter', required: false },
  { type: 'police_verification', label: 'Police Verification', required: false },
];

const STEPS = ['Details', 'Documents', 'Review'] as const;

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function isoToDisplay(iso: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

async function enrollEmployee(
  form: Form,
): Promise<{ ok: boolean; status: number; body: any }> {
  const token = await SecureStore.getItemAsync('hrms_token');
  const res = await fetch(`${API_URL}/api/v1/employees`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      password: form.password,
      empId: form.empId.trim() || undefined,
      department: form.department.trim() || undefined,
      designation: form.designation.trim() || undefined,
      role: form.role,
      dateOfJoining: form.dateOfJoining || undefined,
      phone: form.phone.trim() || undefined,
    }),
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, body };
}

export default function EnrollScreen() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>({
    name: '',
    email: '',
    empId: '',
    department: 'Engineering',
    designation: '',
    role: 'employee',
    dateOfJoining: todayIso(),
    phone: '',
    password: '',
  });
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [slots, setSlots] = useState<Record<string, SlotState>>({});
  const qc = useQueryClient();

  const enrollMut = useMutation({
    mutationFn: enrollEmployee,
    onSuccess: (res) => {
      if (!res.ok) {
        Alert.alert(
          'Enrollment failed',
          res.body?.message ?? `Server returned ${res.status}`,
        );
        return;
      }
      // enrollEmployee returns `{ ok, employee: { _id, empId } }` at top level.
      const newId = res.body?.employee?._id ?? res.body?._id;
      if (!newId) {
        Alert.alert('Enrollment created', 'But no employee id returned; documents step disabled.');
        return;
      }
      setCreatedId(String(newId));
      qc.invalidateQueries({ queryKey: ['team'] });
      setStep(1);
    },
    onError: (err: any) => {
      Alert.alert('Enrollment failed', err?.message ?? 'Network error');
    },
  });

  const update = <K extends keyof Form>(k: K, v: Form[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const detailsValid = useMemo(() => {
    return (
      form.name.trim().length > 1 &&
      /.+@.+\..+/.test(form.email) &&
      form.password.length >= 8
    );
  }, [form]);

  const uploadedRequired = useMemo(() => {
    return DOC_SLOTS.filter(
      (s) => s.required && slots[s.type]?.status === 'uploaded',
    ).length;
  }, [slots]);

  const requiredCount = useMemo(
    () => DOC_SLOTS.filter((s) => s.required).length,
    [],
  );

  const setSlot = (type: string, patch: Partial<SlotState>) => {
    setSlots((cur) => ({ ...cur, [type]: { ...(cur[type] ?? { status: 'idle' }), ...patch } }));
  };

  async function pickAndUpload(slot: DocSlot) {
    if (!createdId) {
      Alert.alert('Save details first', 'Complete step 1 before uploading documents.');
      return;
    }
    setSlot(slot.type, { status: 'picking' });

    // Document picker for PDF/Image. ImagePicker is fine too — keep both options.
    let uri: string | undefined;
    let name: string | undefined;
    let mime: string | undefined;
    let size: number | undefined;
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) {
        setSlot(slot.type, { status: 'idle' });
        return;
      }
      const asset = result.assets?.[0];
      if (!asset) {
        setSlot(slot.type, { status: 'idle' });
        return;
      }
      uri = asset.uri;
      name = asset.name;
      mime = asset.mimeType ?? 'application/octet-stream';
      size = asset.size ?? 0;
    } catch (e: any) {
      setSlot(slot.type, { status: 'failed', error: e?.message ?? 'Picker failed' });
      return;
    }
    if (!uri || !name || !mime) {
      setSlot(slot.type, { status: 'failed', error: 'Invalid file' });
      return;
    }

    setSlot(slot.type, { status: 'uploading', fileName: name });

    const signed = await signUpload({
      purpose: 'document',
      contentType: mime,
      filename: name,
      employeeId: createdId,
      docId: slot.type,
    });
    if (!signed) {
      setSlot(slot.type, { status: 'failed', error: 'Could not sign upload' });
      return;
    }

    const putOk = await uploadToS3(signed, uri);
    if (!putOk) {
      setSlot(slot.type, { status: 'failed', error: 'S3 PUT failed' });
      return;
    }

    const registered = await registerDocumentByKey({
      employeeId: createdId,
      key: signed.key,
      name,
      size: size ?? 0,
      contentType: mime,
      docType: slot.type,
    });
    if (!registered.ok) {
      setSlot(slot.type, { status: 'failed', error: registered.message ?? 'Register failed' });
      return;
    }
    setSlot(slot.type, { status: 'uploaded', fileName: name });
  }

  async function pickFromCameraRoll(slot: DocSlot) {
    if (!createdId) {
      Alert.alert('Save details first', 'Complete step 1 before uploading documents.');
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Photo library permission is required.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
    });
    if (result.canceled || !result.assets?.[0]?.uri) return;
    const asset = result.assets[0];
    setSlot(slot.type, { status: 'uploading', fileName: asset.fileName ?? 'photo.jpg' });

    const signed = await signUpload({
      purpose: 'document',
      contentType: asset.mimeType ?? 'image/jpeg',
      filename: asset.fileName ?? 'photo.jpg',
      employeeId: createdId,
      docId: slot.type,
    });
    if (!signed) {
      setSlot(slot.type, { status: 'failed', error: 'Could not sign upload' });
      return;
    }
    const putOk = await uploadToS3(signed, asset.uri);
    if (!putOk) {
      setSlot(slot.type, { status: 'failed', error: 'S3 PUT failed' });
      return;
    }
    const registered = await registerDocumentByKey({
      employeeId: createdId,
      key: signed.key,
      name: asset.fileName ?? 'photo.jpg',
      size: asset.fileSize ?? 0,
      contentType: asset.mimeType ?? 'image/jpeg',
      docType: slot.type,
    });
    if (!registered.ok) {
      setSlot(slot.type, { status: 'failed', error: registered.message ?? 'Register failed' });
      return;
    }
    setSlot(slot.type, { status: 'uploaded', fileName: asset.fileName ?? 'photo.jpg' });
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Enroll Employee', headerBackTitle: 'Back' }} />
      <View style={styles.container}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Stepper step={step} />

          {step === 0 ? (
            <DetailsForm form={form} update={update} />
          ) : step === 1 ? (
            <DocumentsStep
              createdId={createdId}
              slots={slots}
              uploadedRequired={uploadedRequired}
              requiredCount={requiredCount}
              onPickFile={pickAndUpload}
              onPickPhoto={pickFromCameraRoll}
            />
          ) : (
            <ReviewStep form={form} uploadedRequired={uploadedRequired} requiredCount={requiredCount} />
          )}
        </ScrollView>

        <View style={styles.footer}>
          {step > 0 ? (
            <Pressable
              onPress={() => setStep((s) => s - 1)}
              disabled={enrollMut.isPending}
              style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}
            >
              <Icon name="arrowLeft" size={16} />
              <Text style={styles.ghostBtnText}>Back</Text>
            </Pressable>
          ) : null}
          {step === 0 ? (
            <Pressable
              onPress={() => detailsValid && enrollMut.mutate(form)}
              disabled={!detailsValid || enrollMut.isPending}
              style={({ pressed }) => [
                styles.primaryBtn,
                (!detailsValid || enrollMut.isPending) && styles.btnDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryBtnText}>
                {enrollMut.isPending ? 'Creating…' : 'Save & Continue'}
              </Text>
              <Icon name="arrowRight" size={16} color="#FFFFFF" stroke={2.2} />
            </Pressable>
          ) : step === 1 ? (
            <Pressable
              onPress={() => setStep(2)}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
            >
              <Text style={styles.primaryBtnText}>Review</Text>
              <Icon name="arrowRight" size={16} color="#FFFFFF" stroke={2.2} />
            </Pressable>
          ) : (
            <Pressable
              onPress={() =>
                Alert.alert('Enrolled', `${form.name} has been added.`, [
                  { text: 'OK', onPress: () => router.back() },
                ])
              }
              style={({ pressed }) => [styles.successBtn, pressed && styles.pressed]}
            >
              <Icon name="check" size={16} color="#FFFFFF" stroke={2.4} />
              <Text style={styles.primaryBtnText}>Done</Text>
            </Pressable>
          )}
        </View>
      </View>
    </>
  );
}

function Stepper({ step }: { step: number }) {
  const { theme } = useUnistyles();
  return (
    <View style={styles.stepperCard}>
      <View style={styles.stepperRow}>
        {STEPS.map((label, i) => {
          const done = i < step;
          const active = i === step;
          const bg = done
            ? theme.colors.success
            : active
              ? theme.colors.primary
              : theme.colors.bgAlt;
          const fg = i <= step ? theme.colors.onPrimary : theme.colors.textSoft;
          return (
            <View key={label} style={styles.stepperItem}>
              <View style={styles.stepCircleWrap}>
                <View style={[styles.stepCircle, { backgroundColor: bg }]}>
                  {done ? (
                    <Icon name="check" size={16} stroke={3} color="#FFFFFF" />
                  ) : (
                    <Text style={[styles.stepNum, { color: fg }]}>{i + 1}</Text>
                  )}
                </View>
                <Text
                  style={[
                    styles.stepLabel,
                    { color: active ? theme.colors.primary : theme.colors.textMuted },
                  ]}
                >
                  {label}
                </Text>
              </View>
              {i < STEPS.length - 1 ? (
                <View
                  style={[
                    styles.stepRail,
                    { backgroundColor: done ? theme.colors.success : theme.colors.border },
                  ]}
                />
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

function DetailsForm({
  form,
  update,
}: {
  form: Form;
  update: <K extends keyof Form>(k: K, v: Form[K]) => void;
}) {
  const { theme } = useUnistyles();
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Employee Details</Text>
      <Text style={styles.cardSub}>Fill in basic information.</Text>

      <FormField label="Full Name" required>
        <TextInput
          value={form.name}
          onChangeText={(v) => update('name', v)}
          placeholder="John Doe"
          placeholderTextColor={theme.colors.textSoft}
          style={styles.input}
        />
      </FormField>
      <FormField label="Email Address" required>
        <TextInput
          value={form.email}
          onChangeText={(v) => update('email', v)}
          placeholder="john@smartxalgo.com"
          placeholderTextColor={theme.colors.textSoft}
          autoCapitalize="none"
          keyboardType="email-address"
          style={styles.input}
        />
      </FormField>
      <FormField label="Temporary Password" required hint="Min 8 chars">
        <TextInput
          value={form.password}
          onChangeText={(v) => update('password', v)}
          placeholder="Tell them to reset on first login"
          placeholderTextColor={theme.colors.textSoft}
          secureTextEntry
          style={styles.input}
        />
      </FormField>

      <View style={styles.formRow}>
        <View style={styles.formCol}>
          <FormField label="Employee ID">
            <TextInput
              value={form.empId}
              onChangeText={(v) => update('empId', v)}
              placeholder="EMP000"
              placeholderTextColor={theme.colors.textSoft}
              autoCapitalize="characters"
              style={styles.input}
            />
          </FormField>
        </View>
        <View style={styles.formCol}>
          <FormField label="Role">
            <RoleSelect value={form.role} onChange={(v) => update('role', v)} />
          </FormField>
        </View>
      </View>

      <View style={styles.formRow}>
        <View style={styles.formCol}>
          <FormField label="Department">
            <TextInput
              value={form.department}
              onChangeText={(v) => update('department', v)}
              placeholder="Engineering"
              placeholderTextColor={theme.colors.textSoft}
              style={styles.input}
            />
          </FormField>
        </View>
        <View style={styles.formCol}>
          <FormField label="Designation">
            <TextInput
              value={form.designation}
              onChangeText={(v) => update('designation', v)}
              placeholder="Software Engineer"
              placeholderTextColor={theme.colors.textSoft}
              style={styles.input}
            />
          </FormField>
        </View>
      </View>

      <FormField label="Date of Joining (YYYY-MM-DD)">
        <TextInput
          value={form.dateOfJoining}
          onChangeText={(v) => update('dateOfJoining', v)}
          placeholder="2026-05-16"
          placeholderTextColor={theme.colors.textSoft}
          style={styles.input}
        />
      </FormField>
      <FormField label="Phone Number">
        <TextInput
          value={form.phone}
          onChangeText={(v) => update('phone', v)}
          placeholder="+91 98765 43210"
          placeholderTextColor={theme.colors.textSoft}
          keyboardType="phone-pad"
          style={styles.input}
        />
      </FormField>
    </View>
  );
}

function RoleSelect({
  value,
  onChange,
}: {
  value: Form['role'];
  onChange: (v: Form['role']) => void;
}) {
  const roles: Form['role'][] = ['employee', 'hr', 'admin'];
  return (
    <View style={styles.segmented}>
      {roles.map((r) => {
        const active = value === r;
        return (
          <Pressable
            key={r}
            onPress={() => onChange(r)}
            style={[styles.segment, active && styles.segmentActive]}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{r}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function DocumentsStep({
  createdId,
  slots,
  uploadedRequired,
  requiredCount,
  onPickFile,
  onPickPhoto,
}: {
  createdId: string | null;
  slots: Record<string, SlotState>;
  uploadedRequired: number;
  requiredCount: number;
  onPickFile: (slot: DocSlot) => void;
  onPickPhoto: (slot: DocSlot) => void;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Document Upload</Text>
      <Text style={styles.cardSub}>
        Required uploads ({uploadedRequired}/{requiredCount}). Tap a row to pick a PDF or image.
        Optional docs can be uploaded later from the employee's profile.
      </Text>
      <View style={styles.docList}>
        {DOC_SLOTS.map((slot) => (
          <DocRow
            key={slot.type}
            slot={slot}
            state={slots[slot.type] ?? { status: 'idle' }}
            disabled={!createdId}
            onPickFile={() => onPickFile(slot)}
            onPickPhoto={() => onPickPhoto(slot)}
          />
        ))}
      </View>
    </View>
  );
}

function DocRow({
  slot,
  state,
  disabled,
  onPickFile,
  onPickPhoto,
}: {
  slot: DocSlot;
  state: SlotState;
  disabled: boolean;
  onPickFile: () => void;
  onPickPhoto: () => void;
}) {
  const { theme } = useUnistyles();
  const isUploaded = state.status === 'uploaded';
  const isUploading = state.status === 'uploading' || state.status === 'picking';
  const isFailed = state.status === 'failed';

  return (
    <View
      style={[
        styles.docRow,
        isUploaded && styles.docRowDone,
        isFailed && styles.docRowFailed,
        disabled && styles.docRowDisabled,
      ]}
    >
      <View
        style={[
          styles.docBadge,
          isUploaded && { backgroundColor: theme.colors.success },
        ]}
      >
        {isUploading ? (
          <ActivityIndicator size="small" color={theme.colors.primary} />
        ) : (
          <Icon
            name={isUploaded ? 'check' : 'upload'}
            size={18}
            stroke={2.2}
            color={isUploaded ? theme.colors.onPrimary : theme.colors.primary}
          />
        )}
      </View>
      <View style={styles.docMeta}>
        <Text style={styles.docName}>{slot.label}</Text>
        <Text style={styles.docSub}>
          {isUploaded
            ? state.fileName ?? 'Uploaded'
            : isFailed
              ? state.error ?? 'Failed'
              : isUploading
                ? state.fileName ?? 'Uploading…'
                : slot.required
                  ? 'Required · PDF or image'
                  : 'Optional'}
        </Text>
      </View>
      <View style={styles.docActions}>
        {!isUploading ? (
          <>
            <Pressable
              onPress={onPickFile}
              disabled={disabled}
              hitSlop={6}
              style={({ pressed }) => [styles.docBtn, pressed && styles.pressed]}
            >
              <Icon name="file" size={16} />
            </Pressable>
            <Pressable
              onPress={onPickPhoto}
              disabled={disabled}
              hitSlop={6}
              style={({ pressed }) => [styles.docBtn, pressed && styles.pressed]}
            >
              <Icon name="camera" size={16} />
            </Pressable>
          </>
        ) : null}
      </View>
    </View>
  );
}

function ReviewStep({
  form,
  uploadedRequired,
  requiredCount,
}: {
  form: Form;
  uploadedRequired: number;
  requiredCount: number;
}) {
  const rows: [string, string][] = [
    ['Name', form.name || '—'],
    ['Email', form.email || '—'],
    ['Employee ID', form.empId || '(auto)'],
    ['Department', form.department || '—'],
    ['Designation', form.designation || '—'],
    ['Role', form.role],
    ['Date of Joining', isoToDisplay(form.dateOfJoining)],
    ['Phone', form.phone || '—'],
    ['Documents', `${uploadedRequired}/${requiredCount} required uploaded`],
  ];
  return (
    <>
      <View style={[styles.card, styles.reviewHero]}>
        <View style={styles.reviewCheck}>
          <Icon name="check" size={36} stroke={3} color="#16A34A" />
        </View>
        <Text style={styles.reviewTitle}>Enrollment complete</Text>
        <Text style={styles.reviewSub}>
          Employee record + uploaded docs are saved. Outstanding documents can
          still be uploaded from their profile.
        </Text>
      </View>
      <View style={styles.card}>
        {rows.map(([k, v], i, arr) => (
          <View key={k} style={[styles.reviewRow, i < arr.length - 1 && styles.reviewRowDivider]}>
            <Text style={styles.reviewKey}>{k}</Text>
            <Text style={styles.reviewValue}>{v}</Text>
          </View>
        ))}
      </View>
    </>
  );
}

function FormField({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.field}>
      <View style={styles.fieldHeader}>
        <Text style={styles.fieldLabel}>
          {label}
          {required ? <Text style={styles.required}> *</Text> : null}
        </Text>
        {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  scroll: { padding: theme.spacing.lg, paddingBottom: 100, gap: theme.spacing.md },

  stepperCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    padding: 16,
    ...theme.shadow.s1,
  },
  stepperRow: { flexDirection: 'row', alignItems: 'center' },
  stepperItem: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  stepCircleWrap: { alignItems: 'center', gap: 6, minWidth: 60 },
  stepCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: { fontWeight: '700', fontSize: 13 },
  stepLabel: { fontSize: 11, fontWeight: '600' },
  stepRail: { flex: 1, height: 2, marginHorizontal: 4 },

  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    padding: 16,
    ...theme.shadow.s1,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: theme.colors.text },
  cardSub: {
    fontSize: 13,
    color: theme.colors.textMuted,
    marginTop: 4,
    marginBottom: 14,
  },

  field: { marginBottom: 14 },
  fieldHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: theme.colors.textMuted,
  },
  fieldHint: { fontSize: 11, color: theme.colors.textSoft },
  required: { color: theme.colors.danger },
  input: {
    height: 44,
    paddingHorizontal: 14,
    backgroundColor: theme.colors.surface2,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    fontSize: 15,
    color: theme.colors.text,
  },
  formRow: { flexDirection: 'row', gap: 10 },
  formCol: { flex: 1 },

  segmented: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface2,
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  segment: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
  segmentActive: { backgroundColor: theme.colors.primary },
  segmentText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textMuted,
    textTransform: 'capitalize',
  },
  segmentTextActive: { color: theme.colors.onPrimary },

  docList: { gap: 10 },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: theme.colors.surface2,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: theme.colors.borderStrong,
    borderRadius: 12,
  },
  docRowDone: {
    borderStyle: 'solid',
    borderColor: theme.colors.success,
    backgroundColor: theme.colors.success50,
  },
  docRowFailed: {
    borderColor: theme.colors.danger,
    backgroundColor: theme.colors.danger50,
  },
  docRowDisabled: { opacity: 0.55 },
  docBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docMeta: { flex: 1, minWidth: 0 },
  docName: { fontWeight: '600', fontSize: 13.5, color: theme.colors.text },
  docSub: { fontSize: 11, color: theme.colors.textMuted, marginTop: 2 },
  docActions: { flexDirection: 'row', gap: 4 },
  docBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },

  reviewHero: { alignItems: 'center' },
  reviewCheck: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 16,
    color: theme.colors.text,
  },
  reviewSub: {
    color: theme.colors.textMuted,
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
  reviewRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  reviewRowDivider: {
    borderBottomWidth: RNStyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  reviewKey: { fontSize: 13, color: theme.colors.textMuted },
  reviewValue: { fontSize: 13, fontWeight: '600', color: theme.colors.text },

  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.lg,
    backgroundColor: theme.colors.bg,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  ghostBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: theme.colors.bgAlt,
    borderRadius: 12,
    paddingVertical: 14,
  },
  ghostBtnText: { fontWeight: '600', color: theme.colors.textMuted },
  primaryBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: theme.colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    ...theme.shadow.primary,
  },
  successBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: theme.colors.success,
    borderRadius: 12,
    paddingVertical: 14,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  btnDisabled: { opacity: 0.5 },
  pressed: { opacity: 0.85 },
}));
