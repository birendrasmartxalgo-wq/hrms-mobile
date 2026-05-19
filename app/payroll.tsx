import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Pressable,
  Alert,
} from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect, Stack } from 'expo-router';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as SecureStore from 'expo-secure-store';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { GlassContainer } from '../src/components/core/GlassContainer';
import { fetchMySlips, getPdfUrl, type SalarySlip } from '../src/services/payrollApi';

const MONTHS = [
  '',
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function money(n?: number): string {
  if (n === undefined || n === null) return '—';
  return n.toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  });
}

export default function PayrollScreen() {
  const [slips, setSlips] = useState<SalarySlip[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { theme } = useUnistyles();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setSlips(await fetchMySlips());
    } finally {
      setLoading(false);
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      setSlips(await fetchMySlips());
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const openPdf = async (slip: SalarySlip) => {
    const token = await SecureStore.getItemAsync('hrms_token');
    if (!token) {
      Alert.alert('Not signed in', 'Please sign in again.');
      return;
    }
    setDownloadingId(slip._id);
    try {
      const url = getPdfUrl(slip._id);
      const filename = `salary-slip-${slip.year}-${String(slip.month).padStart(2, '0')}.pdf`;
      const targetUri = (FileSystem as any).cacheDirectory + filename;

      const { uri, status } = await FileSystem.downloadAsync(url, targetUri, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (status < 200 || status >= 300) {
        Alert.alert('Download failed', `Server returned ${status}`);
        return;
      }

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: filename,
          UTI: 'com.adobe.pdf',
        });
      } else {
        Alert.alert('Downloaded', `Saved to ${uri}`);
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Could not download PDF');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Salary Slips' }} />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {loading ? (
          <ActivityIndicator color={theme.colors.primary} style={styles.spinner} />
        ) : slips.length === 0 ? (
          <Text style={styles.empty}>No finalized salary slips yet.</Text>
        ) : (
          slips.map((s) => (
            <GlassContainer key={s._id} style={styles.card}>
              <View style={styles.headerRow}>
                <Text style={styles.month}>
                  {MONTHS[s.month] || s.month} {s.year}
                </Text>
                <Text style={styles.status}>{s.status}</Text>
              </View>
              <Text style={styles.net}>{money(s.netPay)}</Text>
              <View style={styles.detailsRow}>
                <Detail label="Gross" value={money(s.grossPay)} />
                <Detail label="Basic" value={money(s.basicPay)} />
                <Detail label="Deductions" value={money(s.totalDeductions)} />
              </View>
              {s.paidDays !== undefined && (
                <Text style={styles.days}>
                  Paid {s.paidDays}/{s.workingDays} days
                </Text>
              )}
              <Pressable
                style={({ pressed }) => [styles.downloadBtn, pressed && styles.downloadBtnPressed]}
                onPress={() => openPdf(s)}
                disabled={downloadingId === s._id}
              >
                {downloadingId === s._id ? (
                  <ActivityIndicator color={theme.colors.primary} />
                ) : (
                  <Text style={styles.downloadBtnText}>Open PDF</Text>
                )}
              </Pressable>
            </GlassContainer>
          ))
        )}
      </ScrollView>
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  scroll: { padding: theme.spacing.lg, gap: theme.spacing.md },
  spinner: { marginTop: theme.spacing.xl },
  card: { padding: theme.spacing.lg },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  month: {
    fontSize: theme.typography.size.xl,
    fontWeight: '700',
    color: theme.colors.text,
  },
  status: {
    fontSize: theme.typography.size.sm,
    fontWeight: '700',
    color: theme.colors.success,
    textTransform: 'uppercase',
  },
  net: {
    fontSize: theme.typography.size['2xl'],
    fontWeight: '700',
    color: theme.colors.primary,
    marginTop: theme.spacing.sm,
  },
  detailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: theme.spacing.md,
  },
  detail: { flex: 1 },
  detailLabel: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textMuted,
  },
  detailValue: {
    fontSize: theme.typography.size.md,
    color: theme.colors.text,
    fontWeight: '600',
    marginTop: 2,
  },
  days: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.sm,
  },
  downloadBtn: {
    marginTop: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    alignItems: 'center',
  },
  downloadBtnPressed: {
    backgroundColor: theme.colors.primary50,
  },
  downloadBtnText: {
    color: theme.colors.primary,
    fontWeight: '600',
    fontSize: theme.typography.size.lg,
  },
  empty: {
    textAlign: 'center',
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xl,
  },
}));
