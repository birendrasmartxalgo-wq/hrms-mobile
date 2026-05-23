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
  Text,
  View,
} from 'react-native';
import { Stack } from 'expo-router';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { api } from '../src/api/client';
import { Icon } from '../src/components/core/Icon';
import { Banner, ChipGroup, Chip, EmptyState, ListCard } from '../src/components/ui';
import { useAuthStore } from '../src/store/useAuthStore';
import {
  useMyDocumentsQuery,
  type EmployeeDocument,
} from '../src/services/documentsApi';

async function downloadDocument(doc: EmployeeDocument): Promise<void> {
  if (!doc.key) {
    Alert.alert('Unavailable', 'This document has no stored file yet.');
    return;
  }

  let presignedUrl: string | null = null;
  try {
    const { data, error } = await api.post<{ url: string }>('/uploads/sign-get', {
      key: doc.key,
      filename: doc.name,
      expiresIn: 900,
    });
    if (error) throw new Error((error.value as any)?.message ?? `Sign failed (HTTP ${error.status})`);
    presignedUrl = data?.url ?? null;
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

function categoryTint(cat: string, theme: { colors: any }): { bg: string; fg: string } {
  const map: Record<string, { bg: string; fg: string }> = {
    identity: { bg: theme.colors.success100, fg: theme.colors.success },
    employment: { bg: theme.colors.primary100, fg: theme.colors.primary600 },
    education: { bg: theme.colors.info100, fg: theme.colors.infoText },
    financial: { bg: theme.colors.warn100, fg: theme.colors.warnText },
    other: { bg: theme.colors.violet100, fg: theme.colors.violet },
  };
  return map[cat] ?? map.other;
}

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
  const { theme } = useUnistyles();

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

        <ChipGroup scrollable>
          {TABS.map((t) => (
            <Chip
              key={t.id}
              label={t.label}
              active={tab === t.id}
              onPress={() => setTab(t.id)}
            />
          ))}
        </ChipGroup>

        {isLoading ? (
          <ActivityIndicator style={styles.spinner} />
        ) : error ? (
          <Banner variant="danger">{(error as Error).message}</Banner>
        ) : visible.length === 0 ? (
          <EmptyState
            title={tab === 'all' ? 'No documents on file yet.' : `No ${tab} documents.`}
          />
        ) : (
          <ScrollView contentContainerStyle={styles.list}>
            <ListCard>
              {visible.map((d) => {
                const cat = (d.category as TabId) ?? categorize(d.name);
                const tint = categoryTint(cat, theme);
                const ext = fileExt(d.name, d.mimeType);
                return (
                  <View key={d._id} style={styles.row}>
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
                          <Icon name="check" size={12} color={theme.colors.success} stroke={3} />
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
            </ListCard>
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
  spinner: {
    marginTop: theme.spacing.xl,
  },
  list: {
    padding: theme.spacing.lg,
    paddingTop: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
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
  actionBtnPressed: { opacity: theme.opacity.dimmed },
}));
