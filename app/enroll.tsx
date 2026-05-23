/**
 * EnrollWizard -- HR/admin three-step new-employee enrollment.
 *
 * Step 1: Employee Details form
 * Step 2: Document Upload (presigned S3)
 * Step 3: Review & Submit
 *
 * Preserves the presigned-upload flow from the original implementation:
 *   signUpload -> uploadToS3 -> registerDocumentByKey
 */
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet as RNStyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, Stack } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { api } from '../src/api/client';
import { Icon } from '../src/components/core/Icon';
import {
  registerDocumentByKey,
  signUpload,
  uploadToS3,
} from '../src/services/presignedUpload';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type Form = {
  name: string;
  email: string;
  department: string;
  designation: string;
  role: 'employee' | 'hr' | 'admin';
  dateOfJoining: Date;
  emergencyContact: string;
};

type DocSlot = {
  type: string;
  label: string;
  required: boolean;
  hint: string;
};

type SlotStatus = 'idle' | 'picking' | 'uploading' | 'uploaded' | 'failed';

type SlotState = {
  status: SlotStatus;
  fileName?: string;
  fileSize?: number;
  error?: string;
};

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const DEPARTMENTS = [
  'Engineering',
  'Design',
  'Marketing',
  'Sales',
  'Human Resources',
  'Finance',
  'Operations',
  'Product',
  'Legal',
  'Support',
];

const DOC_SLOTS: DocSlot[] = [
  { type: 'aadhar', label: 'Aadhar Card', required: true, hint: 'Required' },
  { type: 'pan', label: 'PAN Card', required: true, hint: 'Required' },
  {
    type: 'bank_details',
    label: 'Bank Account Details',
    required: true,
    hint: 'Required · PDF, JPG · 10 MB max',
  },
  {
    type: 'qualification_cert',
    label: 'Highest Qualification Cert',
    required: true,
    hint: 'Required · PDF, JPG · 10 MB max',
  },
];

const STEPS = ['Details', 'Documents', 'Review'] as const;

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function formatDate(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function formatDateDisplay(d: Date): string {
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function enrollEmployee(
  form: Form,
): Promise<{ ok: boolean; status: number; body: any }> {
  const { data, error } = await api.post('/employees', {
    name: form.name.trim(),
    email: form.email.trim().toLowerCase(),
    department: form.department.trim() || undefined,
    designation: form.designation.trim() || undefined,
    role: form.role,
    dateOfJoining: form.dateOfJoining.toISOString().slice(0, 10),
    phone: form.emergencyContact.trim() || undefined,
  });
  if (error) return { ok: false, status: error.status, body: error.value };
  return { ok: true, status: 200, body: data };
}

/* ------------------------------------------------------------------ */
/*  Main Screen                                                        */
/* ------------------------------------------------------------------ */

export default function EnrollScreen() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>({
    name: '',
    email: '',
    department: '',
    designation: '',
    role: 'employee',
    dateOfJoining: new Date(),
    emergencyContact: '',
  });
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [slots, setSlots] = useState<Record<string, SlotState>>({});
  const [submitting, setSubmitting] = useState(false);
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
      const newId = res.body?.employee?._id ?? res.body?._id;
      if (!newId) {
        Alert.alert(
          'Enrollment created',
          'But no employee id returned; documents step disabled.',
        );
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
    return form.name.trim().length > 1 && /.+@.+\..+/.test(form.email);
  }, [form.name, form.email]);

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
    setSlots((cur) => ({
      ...cur,
      [type]: { ...(cur[type] ?? { status: 'idle' }), ...patch },
    }));
  };

  /* ---------- Document picker (PDF / image) ---------- */

  async function pickAndUpload(slot: DocSlot) {
    if (!createdId) {
      Alert.alert(
        'Save details first',
        'Complete step 1 before uploading documents.',
      );
      return;
    }
    setSlot(slot.type, { status: 'picking' });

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
      setSlot(slot.type, {
        status: 'failed',
        error: e?.message ?? 'Picker failed',
      });
      return;
    }
    if (!uri || !name || !mime) {
      setSlot(slot.type, { status: 'failed', error: 'Invalid file' });
      return;
    }

    setSlot(slot.type, { status: 'uploading', fileName: name, fileSize: size });

    const signed = await signUpload({
      purpose: 'document',
      contentType: mime,
      filename: name,
      employeeId: createdId,
      docId: slot.type,
    });
    if (!signed) {
      setSlot(slot.type, {
        status: 'failed',
        error: 'Could not sign upload',
      });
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
      setSlot(slot.type, {
        status: 'failed',
        error: registered.message ?? 'Register failed',
      });
      return;
    }
    setSlot(slot.type, { status: 'uploaded', fileName: name, fileSize: size });
  }

  /* ---------- Image picker (camera roll fallback) ---------- */

  async function pickFromCameraRoll(slot: DocSlot) {
    if (!createdId) {
      Alert.alert(
        'Save details first',
        'Complete step 1 before uploading documents.',
      );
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
    setSlot(slot.type, {
      status: 'uploading',
      fileName: asset.fileName ?? 'photo.jpg',
      fileSize: asset.fileSize,
    });

    const signed = await signUpload({
      purpose: 'document',
      contentType: asset.mimeType ?? 'image/jpeg',
      filename: asset.fileName ?? 'photo.jpg',
      employeeId: createdId,
      docId: slot.type,
    });
    if (!signed) {
      setSlot(slot.type, {
        status: 'failed',
        error: 'Could not sign upload',
      });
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
      setSlot(slot.type, {
        status: 'failed',
        error: registered.message ?? 'Register failed',
      });
      return;
    }
    setSlot(slot.type, {
      status: 'uploaded',
      fileName: asset.fileName ?? 'photo.jpg',
      fileSize: asset.fileSize,
    });
  }

  /* ---------- Step 1 validation & save ---------- */

  function handleSaveAndContinue() {
    if (!form.name.trim()) {
      Alert.alert('Missing field', 'Full Name is required.');
      return;
    }
    if (!/.+@.+\..+/.test(form.email)) {
      Alert.alert('Missing field', 'A valid Email Address is required.');
      return;
    }
    enrollMut.mutate(form);
  }

  /* ---------- Step 3 submit ---------- */

  function handleSubmitEnrollment() {
    setSubmitting(true);
    Alert.alert(
      'Confirm Enrollment',
      `Are you sure you want to enroll ${form.name}?`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => setSubmitting(false),
        },
        {
          text: 'Submit',
          onPress: () => {
            setSubmitting(false);
            Alert.alert('Enrolled', `${form.name} has been successfully enrolled.`, [
              { text: 'OK', onPress: () => router.back() },
            ]);
          },
        },
      ],
    );
  }

  /* ---------- Render ---------- */

  return (
    <>
      <Stack.Screen options={{ title: 'Enroll Employee', headerBackTitle: 'Back' }} />
      <View style={styles.container}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Stepper */}
          <Stepper step={step} />

          {/* Step content */}
          {step === 0 && <DetailsForm form={form} update={update} />}
          {step === 1 && (
            <DocumentsStep
              createdId={createdId}
              slots={slots}
              uploadedRequired={uploadedRequired}
              requiredCount={requiredCount}
              onPickFile={pickAndUpload}
              onPickPhoto={pickFromCameraRoll}
            />
          )}
          {step === 2 && <ReviewStep form={form} />}
        </ScrollView>

        {/* Footer */}
        <View style={styles.footer}>
          {step === 0 ? (
            <Pressable
              onPress={handleSaveAndContinue}
              disabled={!detailsValid || enrollMut.isPending}
              style={({ pressed }) => [
                styles.primaryBtn,
                styles.primaryBtnFull,
                (!detailsValid || enrollMut.isPending) && styles.btnDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryBtnText}>
                {enrollMut.isPending ? 'Creating...' : 'Save & Continue'}
              </Text>
              {!enrollMut.isPending && (
                <Icon name="arrowRight" size={16} color="#FFFFFF" stroke={2.2} />
              )}
              {enrollMut.isPending && (
                <ActivityIndicator size="small" color="#FFFFFF" />
              )}
            </Pressable>
          ) : (
            <>
              <Pressable
                onPress={() => setStep((s) => s - 1)}
                disabled={enrollMut.isPending}
                style={({ pressed }) => [
                  styles.ghostBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Icon name="arrowLeft" size={16} />
                <Text style={styles.ghostBtnText}>Back</Text>
              </Pressable>

              {step === 1 ? (
                <Pressable
                  onPress={() => setStep(2)}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.primaryBtnText}>Review</Text>
                  <Icon name="arrowRight" size={16} color="#FFFFFF" stroke={2.2} />
                </Pressable>
              ) : (
                <Pressable
                  onPress={handleSubmitEnrollment}
                  disabled={submitting}
                  style={({ pressed }) => [
                    styles.successBtn,
                    submitting && styles.btnDisabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Icon name="check" size={16} color="#FFFFFF" stroke={2.4} />
                  <Text style={styles.primaryBtnText}>Submit Enrollment</Text>
                </Pressable>
              )}
            </>
          )}
        </View>
      </View>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Stepper                                                            */
/* ------------------------------------------------------------------ */

function Stepper({ step }: { step: number }) {
  const { theme } = useUnistyles();
  return (
    <View style={styles.stepperCard}>
      <View style={styles.stepperRow}>
        {STEPS.map((label, i) => {
          const done = i < step;
          const active = i === step;
          const circleBg = done
            ? theme.colors.success
            : active
              ? theme.colors.primary
              : theme.colors.bgAlt;
          const circleFg =
            done || active ? theme.colors.onPrimary : theme.colors.textSoft;
          const labelColor = active
            ? theme.colors.primary
            : done
              ? theme.colors.success
              : theme.colors.textMuted;

          return (
            <View key={label} style={styles.stepperItem}>
              {/* Connector line before (skip for first) */}
              {i > 0 && (
                <View
                  style={[
                    styles.stepRail,
                    {
                      backgroundColor:
                        i <= step ? theme.colors.success : theme.colors.border,
                    },
                  ]}
                />
              )}

              {/* Circle + label */}
              <View style={styles.stepCircleWrap}>
                <View style={[styles.stepCircle, { backgroundColor: circleBg }]}>
                  {done ? (
                    <Icon name="check" size={16} stroke={3} color="#FFFFFF" />
                  ) : (
                    <Text style={[styles.stepNum, { color: circleFg }]}>
                      {i + 1}
                    </Text>
                  )}
                </View>
                <Text style={[styles.stepLabel, { color: labelColor }]}>
                  {label}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Step 1: Details Form                                               */
/* ------------------------------------------------------------------ */

function DetailsForm({
  form,
  update,
}: {
  form: Form;
  update: <K extends keyof Form>(k: K, v: Form[K]) => void;
}) {
  const { theme } = useUnistyles();
  const [showDatePicker, setShowDatePicker] = useState(false);

  function handleDateChange(_event: DateTimePickerEvent, selectedDate?: Date) {
    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      update('dateOfJoining', selectedDate);
    }
  }

  function showDepartmentPicker() {
    Alert.alert(
      'Select Department',
      undefined,
      [
        ...DEPARTMENTS.map((dept) => ({
          text: dept,
          onPress: () => update('department', dept),
        })),
        { text: 'Cancel', style: 'cancel' as const },
      ],
    );
  }

  function showRolePicker() {
    Alert.alert(
      'Select Role',
      undefined,
      [
        { text: 'Employee', onPress: () => update('role', 'employee') },
        { text: 'HR', onPress: () => update('role', 'hr') },
        { text: 'Admin', onPress: () => update('role', 'admin') },
        { text: 'Cancel', style: 'cancel' as const },
      ],
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Employee Details</Text>
      <Text style={styles.cardSub}>Fill in basic information.</Text>

      {/* Full Name */}
      <FormField label="Full Name" required>
        <TextInput
          value={form.name}
          onChangeText={(v) => update('name', v)}
          placeholder="John Doe"
          placeholderTextColor={theme.colors.textSoft}
          style={styles.input}
        />
      </FormField>

      {/* Email Address */}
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

      {/* Department + Designation row */}
      <View style={styles.formRow}>
        <View style={styles.formCol}>
          <FormField label="Department" required>
            <Pressable
              onPress={showDepartmentPicker}
              style={styles.selectInput}
            >
              <Text
                style={[
                  styles.selectText,
                  !form.department && { color: theme.colors.textSoft },
                ]}
                numberOfLines={1}
              >
                {form.department || 'Select...'}
              </Text>
              <Icon
                name="chevronD"
                size={16}
                color={theme.colors.textMuted}
                stroke={2}
              />
            </Pressable>
          </FormField>
        </View>
        <View style={styles.formCol}>
          <FormField label="Designation" required>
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

      {/* Role + Date of Joining row */}
      <View style={styles.formRow}>
        <View style={styles.formCol}>
          <FormField label="Role">
            <Pressable onPress={showRolePicker} style={styles.selectInput}>
              <Text style={styles.selectText} numberOfLines={1}>
                {form.role.charAt(0).toUpperCase() + form.role.slice(1)}
              </Text>
              <Icon
                name="chevronD"
                size={16}
                color={theme.colors.textMuted}
                stroke={2}
              />
            </Pressable>
          </FormField>
        </View>
        <View style={styles.formCol}>
          <FormField label="Date of Joining">
            <Pressable
              onPress={() => setShowDatePicker(true)}
              style={styles.selectInput}
            >
              <Text
                style={[styles.selectText, { fontVariant: ['tabular-nums'] }]}
                numberOfLines={1}
              >
                {formatDate(form.dateOfJoining)}
              </Text>
              <Icon
                name="calendar"
                size={16}
                color={theme.colors.textMuted}
                stroke={1.8}
              />
            </Pressable>
          </FormField>
        </View>
      </View>

      {showDatePicker && (
        <DateTimePicker
          value={form.dateOfJoining}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleDateChange}
        />
      )}

      {/* Save & Continue button inline (matches mockup with button between fields) */}
      {/* Emergency Contact */}
      <FormField label="Emergency Contact">
        <TextInput
          value={form.emergencyContact}
          onChangeText={(v) => update('emergencyContact', v)}
          placeholder="+91 98765 43210"
          placeholderTextColor={theme.colors.textSoft}
          keyboardType="phone-pad"
          style={styles.input}
        />
      </FormField>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Step 2: Document Upload                                            */
/* ------------------------------------------------------------------ */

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
      <Text style={styles.cardSub}>Upload required documents.</Text>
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
  const isUploading =
    state.status === 'uploading' || state.status === 'picking';
  const isFailed = state.status === 'failed';

  function handlePress() {
    if (disabled || isUploading) return;
    Alert.alert('Upload Document', `Choose source for ${slot.label}`, [
      { text: 'Files (PDF/Image)', onPress: onPickFile },
      { text: 'Photo Library', onPress: onPickPhoto },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled || isUploading}
      style={({ pressed }) => [
        styles.docRow,
        isUploaded && styles.docRowDone,
        isFailed && styles.docRowFailed,
        disabled && styles.docRowDisabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      {/* Icon badge */}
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

      {/* Meta */}
      <View style={styles.docMeta}>
        <Text style={styles.docName}>{slot.label}</Text>
        <Text style={styles.docSub}>
          {isUploaded
            ? `${state.fileName ?? 'Uploaded'}${state.fileSize ? ' · ' + formatFileSize(state.fileSize) : ''}`
            : isFailed
              ? state.error ?? 'Failed'
              : isUploading
                ? state.fileName ?? 'Uploading...'
                : slot.hint}
        </Text>
      </View>

      {/* Required badge */}
      {slot.required && (
        <View style={styles.requiredBadge}>
          <Text style={styles.requiredBadgeText}>Required</Text>
        </View>
      )}
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/*  Step 3: Review & Submit                                            */
/* ------------------------------------------------------------------ */

function ReviewStep({ form }: { form: Form }) {
  const { theme } = useUnistyles();
  const rows: [string, string][] = [
    ['Name', form.name || '—'],
    ['Email', form.email || '—'],
    ['Department', form.department || '—'],
    ['Designation', form.designation || '—'],
    ['Role', form.role.charAt(0).toUpperCase() + form.role.slice(1)],
    ['Date of Joining', formatDateDisplay(form.dateOfJoining)],
  ];

  return (
    <>
      {/* Hero card */}
      <View style={[styles.card, styles.reviewHero]}>
        <View style={styles.reviewCheck}>
          <Icon name="check" size={36} stroke={3} color="#16A34A" />
        </View>
        <Text style={styles.reviewTitle}>Ready to enroll</Text>
        <Text style={styles.reviewSub}>
          Review the summary and submit to onboard.
        </Text>
      </View>

      {/* Summary card */}
      <View style={styles.card}>
        {rows.map(([k, v], i, arr) => (
          <View
            key={k}
            style={[
              styles.reviewRow,
              i < arr.length - 1 && styles.reviewRowDivider,
            ]}
          >
            <Text style={styles.reviewKey}>{k}</Text>
            <Text style={styles.reviewValue}>{v}</Text>
          </View>
        ))}
      </View>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  FormField                                                          */
/* ------------------------------------------------------------------ */

function FormField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.field}>
      <View style={styles.fieldHeader}>
        <Text style={styles.fieldLabel}>
          {label}
          {required ? <Text style={styles.requiredStar}> *</Text> : null}
        </Text>
      </View>
      {children}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Styles                                                             */
/* ------------------------------------------------------------------ */

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },
  scroll: {
    padding: theme.spacing.lg,
    paddingBottom: 120,
    gap: theme.spacing.md,
  },

  /* ---- Stepper ---- */
  stepperCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    paddingVertical: 20,
    paddingHorizontal: 16,
    ...theme.shadow.s1,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  stepperItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
  },
  stepCircleWrap: {
    alignItems: 'center',
    gap: 6,
    minWidth: 60,
  },
  stepCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {
    fontWeight: theme.typography.weight.bold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  stepLabel: {
    fontSize: 11,
    fontWeight: theme.typography.weight.semibold,
    marginTop: 2,
  },
  stepRail: {
    flex: 1,
    height: 2.5,
    marginTop: 17,
    marginHorizontal: -4,
    borderRadius: 2,
  },

  /* ---- Card ---- */
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 16,
  },
  cardTitle: {
    fontSize: theme.typography.size.lg,
    fontWeight: theme.typography.weight.bold,
    color: theme.colors.text,
  },
  cardSub: {
    fontSize: theme.typography.size.base,
    color: theme.colors.textMuted,
    marginTop: 4,
    marginBottom: 16,
  },

  /* ---- Form ---- */
  field: {
    marginBottom: 16,
  },
  fieldHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: theme.typography.weight.bold,
    color: theme.colors.text,
  },
  requiredStar: {
    color: theme.colors.danger,
  },
  input: {
    height: 48,
    paddingHorizontal: 14,
    backgroundColor: theme.colors.surface2,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    fontSize: 15,
    color: theme.colors.text,
  },
  selectInput: {
    height: 48,
    paddingHorizontal: 14,
    backgroundColor: theme.colors.surface2,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectText: {
    fontSize: 15,
    color: theme.colors.text,
    flex: 1,
  },
  formRow: {
    flexDirection: 'row',
    gap: 10,
  },
  formCol: {
    flex: 1,
  },

  /* ---- Documents ---- */
  docList: {
    gap: 12,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: theme.colors.surface2,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
  },
  docRowDone: {
    borderColor: theme.colors.success,
    backgroundColor: theme.colors.success50,
  },
  docRowFailed: {
    borderColor: theme.colors.danger,
    backgroundColor: theme.colors.danger50,
  },
  docRowDisabled: {
    opacity: theme.opacity.disabled,
  },
  docBadge: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docMeta: {
    flex: 1,
    minWidth: 0,
  },
  docName: {
    fontWeight: theme.typography.weight.semibold,
    fontSize: 14,
    color: theme.colors.text,
  },
  docSub: {
    fontSize: 11,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  requiredBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  requiredBadgeText: {
    fontSize: 12,
    fontWeight: theme.typography.weight.semibold,
    color: theme.colors.danger,
  },

  /* ---- Review ---- */
  reviewHero: {
    alignItems: 'center',
    paddingVertical: 28,
  },
  reviewCheck: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.colors.success50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  reviewTitle: {
    fontSize: 20,
    fontWeight: theme.typography.weight.bold,
    color: theme.colors.text,
  },
  reviewSub: {
    color: theme.colors.textMuted,
    fontSize: 13,
    marginTop: 6,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  reviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  reviewRowDivider: {
    borderBottomWidth: RNStyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  reviewKey: {
    fontSize: 14,
    color: theme.colors.textMuted,
  },
  reviewValue: {
    fontSize: 14,
    fontWeight: theme.typography.weight.semibold,
    color: theme.colors.text,
    textAlign: 'right',
    flexShrink: 1,
    marginLeft: 16,
  },

  /* ---- Footer ---- */
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  ghostBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: theme.colors.bg,
    borderRadius: theme.radii.md,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  ghostBtnText: {
    fontWeight: theme.typography.weight.semibold,
    color: theme.colors.textMuted,
    fontSize: 15,
  },
  primaryBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radii.md,
    paddingVertical: 14,
    ...theme.shadow.primary,
  },
  primaryBtnFull: {
    flex: 1,
  },
  primaryBtnText: {
    color: theme.colors.onPrimary,
    fontWeight: theme.typography.weight.bold,
    fontSize: 15,
  },
  successBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.success,
    borderRadius: theme.radii.md,
    paddingVertical: 14,
  },
  btnDisabled: {
    opacity: theme.opacity.disabled,
  },
  pressed: {
    opacity: theme.opacity.pressed,
  },
}));
