/**
 * SalaryConfig — HR/admin form for editing one employee's salary structure.
 * Ported from design_screen/screens-d.jsx:341.
 *
 * Endpoints (apps/api/src/modules/payroll/controller.ts):
 *   GET   /api/v1/payroll/employee/:empId/config
 *   PATCH /api/v1/payroll/employee/:empId/config
 *
 * The route param is `empId` (the EMPxxx string), NOT the Mongo _id.
 */
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:6000';

type SalaryConfig = {
  _id: string;
  name: string;
  empId: string;
  annualCTC?: number;
  basicPercent?: number;
  daAmount?: number;
  enableEPF?: boolean;
  enableESI?: boolean;
  bankAccountName?: string;
  bankAccountNo?: string;
  bankName?: string;
  bankAddress?: string;
  ifscCode?: string;
  epfNo?: string;
  esiNo?: string;
};

async function authedFetch(path: string, init?: RequestInit) {
  const token = await SecureStore.getItemAsync('hrms_token');
  return fetch(`${API_URL}/api/v1${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

function configKey(empId: string) {
  return ['salaryConfig', empId] as const;
}

function INR(n: number): string {
  return n.toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  });
}

function num(s: string): number {
  const cleaned = s.replace(/[^\d.]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export default function SalaryConfigScreen() {
  const params = useLocalSearchParams<{ empId: string; name?: string }>();
  const empId = params.empId as string;
  const displayName = (params.name as string | undefined) ?? empId;
  const { theme } = useUnistyles();
  const qc = useQueryClient();

  const { data, isLoading, error } = useQuery({
    enabled: !!empId,
    queryKey: configKey(empId),
    queryFn: async (): Promise<SalaryConfig> => {
      const res = await authedFetch(`/payroll/employee/${empId}/config`);
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j?.message ?? `Failed (HTTP ${res.status})`);
      }
      return (await res.json()) as SalaryConfig;
    },
  });

  const [ctc, setCtc] = useState('600000');
  const [basicPct, setBasicPct] = useState('50');
  const [enableEPF, setEnableEPF] = useState(true);
  const [enableESI, setEnableESI] = useState(false);
  const [ifscCode, setIfsc] = useState('');
  const [bankAccountNo, setBankAccountNo] = useState('');
  const [bankName, setBankName] = useState('');
  const [epfNo, setEpfNo] = useState('');

  useEffect(() => {
    if (!data) return;
    if (data.annualCTC !== undefined) setCtc(String(data.annualCTC));
    if (data.basicPercent !== undefined) setBasicPct(String(data.basicPercent));
    if (data.enableEPF !== undefined) setEnableEPF(!!data.enableEPF);
    if (data.enableESI !== undefined) setEnableESI(!!data.enableESI);
    if (data.ifscCode) setIfsc(data.ifscCode);
    if (data.bankAccountNo) setBankAccountNo(data.bankAccountNo);
    if (data.bankName) setBankName(data.bankName);
    if (data.epfNo) setEpfNo(data.epfNo);
  }, [data]);

  const ctcNum = num(ctc);
  const basicPctNum = Math.min(100, Math.max(0, num(basicPct)));
  const basic = (ctcNum * basicPctNum) / 100;
  const hra = basic * 0.4;
  const special = Math.max(0, ctcNum - basic - hra);

  const save = useMutation({
    mutationFn: async () => {
      const body = {
        annualCTC: ctcNum,
        basicPercent: basicPctNum,
        enableEPF,
        enableESI,
        ifscCode: ifscCode.trim() || undefined,
        bankAccountNo: bankAccountNo.trim() || undefined,
        bankName: bankName.trim() || undefined,
        epfNo: epfNo.trim() || undefined,
      };
      const res = await authedFetch(`/payroll/employee/${empId}/config`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j?.message ?? `Failed (HTTP ${res.status})`);
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: configKey(empId) });
      Alert.alert('Saved', 'Salary config updated.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    },
    onError: (err: any) => Alert.alert('Save failed', err?.message ?? 'Network error'),
  });

  return (
    <>
      <Stack.Screen
        options={{
          title: `Salary · ${displayName}`,
          headerBackTitle: 'Back',
        }}
      />
      <View style={styles.container}>
        <ScrollView contentContainerStyle={styles.scroll}>
          {isLoading ? (
            <ActivityIndicator style={styles.spinner} />
          ) : error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{(error as Error).message}</Text>
            </View>
          ) : (
            <>
              <SectionLabel>Salary Components</SectionLabel>
              <View style={styles.card}>
                <Field label="Annual CTC (₹)" required hint="8 digits max">
                  <TextInput
                    value={ctc}
                    onChangeText={setCtc}
                    keyboardType="numeric"
                    placeholder="600000"
                    placeholderTextColor={theme.colors.textSoft}
                    style={styles.input}
                  />
                </Field>
                <Field label="Basic %" hint="Default 50">
                  <TextInput
                    value={basicPct}
                    onChangeText={setBasicPct}
                    keyboardType="numeric"
                    placeholder="50"
                    placeholderTextColor={theme.colors.textSoft}
                    style={styles.input}
                  />
                </Field>
              </View>

              <View style={styles.autoCard}>
                <Text style={styles.autoLabel}>Auto-calculated (annual)</Text>
                <View style={styles.autoRow}>
                  <View style={styles.autoCol}>
                    <Text style={styles.autoCaption}>Basic</Text>
                    <Text style={styles.autoValue}>{INR(basic)}</Text>
                  </View>
                  <View style={styles.autoCol}>
                    <Text style={styles.autoCaption}>HRA (40% of basic)</Text>
                    <Text style={styles.autoValue}>{INR(hra)}</Text>
                  </View>
                </View>
                <View style={styles.autoRow}>
                  <View style={styles.autoCol}>
                    <Text style={styles.autoCaption}>Special Allowance</Text>
                    <Text style={styles.autoValue}>{INR(special)}</Text>
                  </View>
                </View>
              </View>

              <SectionLabel>Bank & Statutory</SectionLabel>
              <View style={styles.card}>
                <Field label="IFSC Code">
                  <TextInput
                    value={ifscCode}
                    onChangeText={setIfsc}
                    placeholder="e.g. SBIN0001786"
                    placeholderTextColor={theme.colors.textSoft}
                    autoCapitalize="characters"
                    style={styles.input}
                  />
                </Field>
                <Field label="Bank Account No.">
                  <TextInput
                    value={bankAccountNo}
                    onChangeText={setBankAccountNo}
                    placeholder="9–18 digits"
                    placeholderTextColor={theme.colors.textSoft}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </Field>
                <Field label="Bank Name">
                  <TextInput
                    value={bankName}
                    onChangeText={setBankName}
                    placeholder="e.g. HDFC Bank"
                    placeholderTextColor={theme.colors.textSoft}
                    style={styles.input}
                  />
                </Field>
                <Field label="EPF UAN">
                  <TextInput
                    value={epfNo}
                    onChangeText={setEpfNo}
                    placeholder="12-digit EPF number"
                    placeholderTextColor={theme.colors.textSoft}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </Field>
              </View>

              <ToggleRow
                title="Enable EPF Deduction"
                sub="12% employee + 12% employer"
                value={enableEPF}
                onChange={setEnableEPF}
              />
              <ToggleRow
                title="Enable ESI"
                sub="For CTC ≤ ₹21,000/mo"
                value={enableESI}
                onChange={setEnableESI}
              />
            </>
          )}
        </ScrollView>

        {!isLoading && !error ? (
          <View style={styles.footer}>
            <Pressable
              onPress={() => router.back()}
              style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}
            >
              <Text style={styles.ghostBtnText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => save.mutate()}
              disabled={save.isPending}
              style={({ pressed }) => [
                styles.primaryBtn,
                save.isPending && styles.btnDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryBtnText}>
                {save.isPending ? 'Saving…' : 'Save Config'}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.sectionLabelWrap}>
      <Text style={styles.sectionLabel}>{children}</Text>
    </View>
  );
}

function Field({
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

function ToggleRow({
  title,
  sub,
  value,
  onChange,
}: {
  title: string;
  sub: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const { theme } = useUnistyles();
  return (
    <View style={styles.toggleRow}>
      <View style={styles.toggleMeta}>
        <Text style={styles.toggleTitle}>{title}</Text>
        <Text style={styles.toggleSub}>{sub}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
        thumbColor={theme.colors.surface}
      />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  scroll: { padding: theme.spacing.lg, paddingBottom: 100, gap: theme.spacing.md },
  spinner: { marginTop: theme.spacing.xl },
  errorBox: {
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.danger50,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.danger100,
  },
  errorText: { fontSize: theme.typography.size.md, color: theme.colors.danger },

  sectionLabelWrap: { paddingTop: theme.spacing.sm, paddingBottom: theme.spacing.xs },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: theme.colors.textMuted,
  },

  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    padding: 16,
    ...theme.shadow.s1,
  },

  field: { marginBottom: 14 },
  fieldHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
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

  autoCard: {
    padding: 12,
    backgroundColor: theme.colors.success50,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.success,
  },
  autoLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.success,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  autoRow: { flexDirection: 'row', marginTop: 8, gap: 12 },
  autoCol: { flex: 1 },
  autoCaption: { color: theme.colors.textMuted, fontSize: 11 },
  autoValue: { fontWeight: '700', fontSize: 14, color: theme.colors.text, marginTop: 2 },

  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  toggleMeta: { flex: 1, paddingRight: 10 },
  toggleTitle: { fontWeight: '600', fontSize: 14, color: theme.colors.text },
  toggleSub: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },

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
    backgroundColor: theme.colors.bgAlt,
    borderRadius: 12,
    alignItems: 'center',
    paddingVertical: 14,
  },
  ghostBtnText: { fontWeight: '600', color: theme.colors.textMuted },
  primaryBtn: {
    flex: 2,
    backgroundColor: theme.colors.primary,
    borderRadius: 12,
    alignItems: 'center',
    paddingVertical: 14,
    ...theme.shadow.primary,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  btnDisabled: { opacity: 0.5 },
  pressed: { opacity: 0.85 },
}));
