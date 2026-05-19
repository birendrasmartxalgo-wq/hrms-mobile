/**
 * Documents — read-only viewer for an employee's uploaded files +
 * the still-missing items from the onboarding checklist.
 * Ported from design_screen/screens-e.jsx:7-100.
 *
 * Upload is HR-owned (see CLAUDE.md → Domain rules → Onboarding).
 * The trailing upload button in the prototype is therefore intentionally
 * omitted on the employee screen.
 */
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet as RNStyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack } from 'expo-router';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as SecureStore from 'expo-secure-store';
import { StyleSheet } from 'react-native-unistyles';
import { Icon } from '../src/components/core/Icon';
import { useAuthStore } from '../src/store/useAuthStore';
import {
  useMyDocumentsQuery,
  type EmployeeDocument,
} from '../src/services/documentsApi';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:6000';

async function downloadDocument(doc: EmployeeDocument): Promise<void> {
  if (!doc.key) {
    Alert.alert('Unavailable', 'This document has no stored file yet.');
    return;
  }
  const token = await SecureStore.getItemAsync('hrms_token');
  if (!token) {
    Alert.alert('Not signed in', 'Please sign in again.');
    return;
  }

  // 1. Request a presigned GET URL.
  let presignedUrl: string | null = null;
  try {
    const res = await fetch(`${API_URL}/api/v1/uploads/sign-get`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ key: doc.key, filename: doc.name, expiresIn: 900 }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      throw new Error(j?.message ?? `Sign failed (HTTP ${res.status})`);
    }
    const j = await res.json();
    presignedUrl = j?.url;
  } catch (e: any) {
    Alert.alert('Download failed', e?.message ?? 'Could not get download URL.');
    return;
  }
  if (!presignedUrl) {
    Alert.alert('Download failed', 'No URL returned.');
    return;
  }

  // 2. Download the bytes to a cache file, then offer to share / open.
  const safeName = doc.name.replace(/[^A-Za-z0-9._-]/g, '_');
  const target = (FileSystem as any).cacheDirectory + safeName;
  try {
    const { uri, status } = await FileSystem.downloadAsync(presignedUrl, target);
    if (status < 200 || status >= 300) {
      Alert.alert('Download failed', `Server returned ${status}`);
      return;
    }
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: doc.mimeType,
        dialogTitle: doc.name,
      });
    } else {
      Alert.alert('Downloaded', `Saved to ${uri}`);
    }
  } catch (e: any) {
    Alert.alert('Download failed', e?.message ?? 'Network error.');
  }
}

type TabId = 'all' | 'identity' | 'employment' | 'education' | 'financial' | 'other';

const TABS: { id: TabId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'identity', label: 'Identity' },
  { id: 'employment', label: 'Employment' },
  { id: 'education', label: 'Education' },
  { id: 'financial', label: 'Financial' },
];

const CATEGORY_TINTS: Record<string, { bg: string; fg: string }> = {
  identity: { bg: '#D1FAE5', fg: '#16A34A' },
  employment: { bg: '#E8EAFE', fg: '#4F46E5' },
  education: { bg: '#E0F2FE', fg: '#0369A1' },
  financial: { bg: '#FEF3C7', fg: '#B45309' },
  other: { bg: '#EDE9FE', fg: '#7C3AED' },
};

function categorize(name: string): TabId {
  const lower = name.toLowerCase();
  if (/aadhar|pan|passport|driving/.test(lower)) return 'identity';
  if (/offer|joining|nda|relieving|appointment/.test(lower)) return 'employment';
  if (/degree|certificate|diploma|qualification|education/.test(lower)) return 'education';
  if (/bank|salary|tax|form\s*16|payslip/.test(lower)) return 'financial';
  return 'other';
}

function fileExt(name: string, mime?: string): string {
  const dot = name.lastIndexOf('.');
  if (dot > 0 && dot < name.length - 1) return name.slice(dot + 1).toLowerCase();
  if (mime) {
    if (mime.includes('pdf')) return 'pdf';
    if (mime.includes('jpeg')) return 'jpg';
    if (mime.includes('png')) return 'png';
  }
  return 'file';
}

function fmtSize(bytes?: number): string {
  if (!bytes || bytes < 1) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function fmtDate(iso?: string): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function DocumentsScreen() {
  const user = useAuthStore((s) => s.user);
  const employeeId = ((user?.employee as any)?._id || user?.employee) as string | undefined;
  const empIdStr = employeeId ? String(employeeId) : undefined;
  const [tab, setTab] = useState<TabId>('all');

  const { data, isLoading, error } = useMyDocumentsQuery(empIdStr);

  const documents = data?.documents ?? [];
  const verifiedCount = documents.filter((d) => d.verified).length;

  const visible = useMemo<EmployeeDocument[]>(() => {
    if (tab === 'all') return documents;
    return documents.filter((d) => (d.category ?? categorize(d.name)) === tab);
  }, [documents, tab]);

  return (
    <>
      <Stack.Screen
        options={{
          title: 'My Documents',
          headerBackTitle: 'Back',
        }}
      />
      <View style={styles.container}>
        <Text style={styles.subtitle}>
          {documents.length} file{documents.length === 1 ? '' : 's'} · {verifiedCount} verified
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabRow}
        >
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => setTab(t.id)}
                style={[styles.tab, active && styles.tabActive]}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {isLoading ? (
          <ActivityIndicator style={styles.spinner} />
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{(error as Error).message}</Text>
          </View>
        ) : visible.length === 0 ? (
          <Text style={styles.empty}>
            {tab === 'all' ? 'No documents on file yet.' : `No ${tab} documents.`}
          </Text>
        ) : (
          <ScrollView contentContainerStyle={styles.list}>
            <View style={styles.card}>
              {visible.map((d, i) => {
                const cat = (d.category as TabId) ?? categorize(d.name);
                const tint = CATEGORY_TINTS[cat] ?? CATEGORY_TINTS.other;
                const ext = fileExt(d.name, d.mimeType);
                const last = i === visible.length - 1;
                return (
                  <View key={d._id} style={[styles.row, !last && styles.rowDivider]}>
                    <View style={[styles.fileBadge, { backgroundColor: tint.bg }]}>
                      <Icon name="fileText" size={18} color={tint.fg} stroke={2} />
                      <Text style={[styles.fileExt, { color: tint.fg }]}>{ext}</Text>
                    </View>
                    <View style={styles.meta}>
                      <View style={styles.nameRow}>
                        <Text style={styles.name} numberOfLines={1}>
                          {d.name}
                        </Text>
                        {d.verified ? (
                          <Icon name="check" size={12} color="#16A34A" stroke={3} />
                        ) : null}
                      </View>
                      <Text style={styles.sub}>
                        {fmtSize(d.size)}
                        {d.uploadedAt ? ` · ${fmtDate(d.uploadedAt)}` : ''}
                      </Text>
                    </View>
                    <Pressable
                      style={({ pressed }) => [styles.actionBtn, pressed && styles.actionBtnPressed]}
                      hitSlop={6}
                      onPress={() => downloadDocument(d)}
                    >
                      <Icon name="download" size={16} />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },
  subtitle: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.sm,
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
  },
  tabRow: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    gap: theme.spacing.xs,
    flexDirection: 'row',
  },
  tab: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surface,
    ...theme.shadow.s1,
  },
  tabActive: {
    backgroundColor: theme.colors.primary,
  },
  tabText: {
    fontSize: theme.typography.size.md,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  tabTextActive: {
    color: theme.colors.onPrimary,
  },
  spinner: {
    marginTop: theme.spacing.xl,
  },
  empty: {
    textAlign: 'center',
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xl,
  },
  errorBox: {
    margin: theme.spacing.lg,
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.danger50,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.danger100,
  },
  errorText: {
    fontSize: theme.typography.size.md,
    color: theme.colors.danger,
  },
  list: {
    padding: theme.spacing.lg,
    paddingTop: 0,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    overflow: 'hidden',
    ...theme.shadow.s2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
  rowDivider: {
    borderBottomWidth: RNStyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  fileBadge: {
    width: 40,
    height: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileExt: {
    fontSize: 8,
    fontWeight: '700',
    marginTop: 1,
    textTransform: 'uppercase',
  },
  meta: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  name: {
    flex: 1,
    fontSize: theme.typography.size.lg,
    fontWeight: '600',
    color: theme.colors.text,
  },
  sub: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  actionBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnPressed: { opacity: 0.6 },
}));
