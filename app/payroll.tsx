import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Pressable,
  Alert,
} from 'react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect, Stack } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as SecureStore from 'expo-secure-store';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Icon } from '../src/components/core/Icon';
import { EmptyState } from '../src/components/ui';
import { useAuthStore, getEmployee } from '../src/store/useAuthStore';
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

const SHORT_MONTHS = [
  '',
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function money(n?: number): string {
  if (n === undefined || n === null) return '—';
  return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function moneyWhole(n?: number): string {
  if (n === undefined || n === null) return '—';
  return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function getInitials(name?: string): string {
  if (!name) return '??';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getDeptName(department?: { _id: string; name: string } | string): string {
  if (!department) return '';
  if (typeof department === 'string') return department;
  return department.name || '';
}

export default function PayrollScreen() {
  const [slips, setSlips] = useState<SalarySlip[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { theme } = useUnistyles();

  const user = useAuthStore((s) => s.user);
  const employee = getEmployee(user);

  // Month navigation state - default to current month
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1); // 1-12
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());

  const goToPrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const goToNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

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

  // Filter slip for selected month/year
  const currentSlip = useMemo(() => {
    return slips.find((s) => s.month === selectedMonth && s.year === selectedYear) || null;
  }, [slips, selectedMonth, selectedYear]);

  // Compute earnings breakdown
  const earnings = useMemo(() => {
    if (!currentSlip) return null;
    const basic = currentSlip.basicPay ?? 0;
    const gross = currentSlip.grossPay ?? 0;
    const hra = Math.round(basic * 0.4 * 100) / 100;
    const da = 0;
    const specialAllowance = Math.round((gross - basic - hra - da) * 100) / 100;
    return { basic, hra, da, specialAllowance, total: gross };
  }, [currentSlip]);

  // Compute deductions
  const deductions = useMemo(() => {
    if (!currentSlip) return null;
    const total = currentSlip.totalDeductions ?? 0;
    return { total };
  }, [currentSlip]);

  // LOP days (workingDays - paidDays)
  const lopDays = useMemo(() => {
    if (!currentSlip) return 0;
    if (currentSlip.workingDays !== undefined && currentSlip.paidDays !== undefined) {
      return Math.max(0, currentSlip.workingDays - currentSlip.paidDays);
    }
    return 0;
  }, [currentSlip]);

  // Payment date formatted
  const paymentDateFormatted = useMemo(() => {
    if (!currentSlip?.paymentDate) return null;
    const d = new Date(currentSlip.paymentDate);
    return `${d.getDate()} ${SHORT_MONTHS[d.getMonth() + 1]} ${d.getFullYear()}`;
  }, [currentSlip]);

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
      <Stack.Screen options={{ title: 'Payslip' }} />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Period Navigator */}
        <View style={styles.periodNav}>
          <Pressable onPress={goToPrevMonth} hitSlop={12} style={styles.navArrow}>
            <Icon name="chevronL" size={20} color={theme.colors.textMuted} />
          </Pressable>
          <View style={styles.periodCenter}>
            <Text style={styles.periodLabel}>SALARY MONTH</Text>
            <Text style={styles.periodValue}>
              {MONTHS[selectedMonth]} {selectedYear}
            </Text>
          </View>
          <Pressable onPress={goToNextMonth} hitSlop={12} style={styles.navArrow}>
            <Icon name="chevronR" size={20} color={theme.colors.textMuted} />
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator color={theme.colors.primary} style={styles.spinner} />
        ) : !currentSlip ? (
          <EmptyState title={`No salary slip for ${MONTHS[selectedMonth]} ${selectedYear}.`} />
        ) : (
          <>
            {/* Net Pay Hero Card */}
            <LinearGradient
              colors={['#16A34A', '#15803D']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroCard}
            >
              <Text style={styles.heroLabel}>NET PAY</Text>
              <Text style={styles.heroAmount}>{money(currentSlip.netPay)}</Text>
              {paymentDateFormatted && (
                <Text style={styles.heroSubtitle}>
                  Credited {paymentDateFormatted}
                </Text>
              )}
              <View style={styles.heroBadges}>
                {currentSlip.status === 'finalized' && (
                  <View style={styles.heroBadge}>
                    <Text style={styles.heroBadgeText}>{'✓'} Finalized</Text>
                  </View>
                )}
                {currentSlip.status === 'draft' && (
                  <View style={[styles.heroBadge, styles.heroBadgeDraft]}>
                    <Text style={styles.heroBadgeText}>Draft</Text>
                  </View>
                )}
                {currentSlip.paidDays !== undefined && (
                  <View style={styles.heroBadge}>
                    <Text style={styles.heroBadgeText}>{currentSlip.paidDays} days</Text>
                  </View>
                )}
                {lopDays > 0 && (
                  <View style={styles.heroBadge}>
                    <Text style={styles.heroBadgeText}>{lopDays} LOP</Text>
                  </View>
                )}
              </View>
            </LinearGradient>

            {/* Employee Info Row */}
            <View style={styles.employeeCard}>
              <View style={styles.employeeAvatar}>
                <Text style={styles.employeeInitials}>{getInitials(employee.name)}</Text>
              </View>
              <View style={styles.employeeInfo}>
                <Text style={styles.employeeName} numberOfLines={1}>
                  {employee.name || 'Employee'}
                  {employee.empId ? ` · ${employee.empId}` : ''}
                </Text>
                <Text style={styles.employeeRole} numberOfLines={1}>
                  {[employee.designation, getDeptName(employee.department)]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            </View>

            {/* Earnings Section */}
            {earnings && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitleEarnings}>EARNINGS</Text>
                  <Text style={styles.sectionTotalEarnings}>{money(earnings.total)}</Text>
                </View>
                <View style={styles.sectionBody}>
                  <EarningRow label="Basic" value={money(earnings.basic)} />
                  <EarningRow label="HRA" value={money(earnings.hra)} />
                  <EarningRow label="DA" value={moneyWhole(earnings.da)} />
                  <EarningRow label="Special Allowance" value={money(earnings.specialAllowance)} last />
                </View>
              </View>
            )}

            {/* Deductions Section */}
            {deductions && deductions.total > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitleDeductions}>DEDUCTIONS</Text>
                  <Text style={styles.sectionTotalDeductions}>- {money(deductions.total)}</Text>
                </View>
                <View style={styles.sectionBody}>
                  <DeductionRow label="Total Deductions" value={`-${money(deductions.total)}`} last />
                </View>
              </View>
            )}

            {/* Summary Card */}
            <View style={styles.summaryCard}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Gross earnings</Text>
                <Text style={styles.summaryValue}>{money(currentSlip.grossPay)}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total deductions</Text>
                <Text style={styles.summaryValueRed}>
                  -{money(currentSlip.totalDeductions)}
                </Text>
              </View>
              <View style={[styles.summaryRow, styles.summaryRowNet]}>
                <Text style={styles.summaryNetLabel}>Net pay</Text>
                <Text style={styles.summaryNetValue}>{money(currentSlip.netPay)}</Text>
              </View>
            </View>

            {/* Download PDF Button */}
            <Pressable
              style={({ pressed }) => [styles.downloadBtn, pressed && styles.downloadBtnPressed]}
              onPress={() => openPdf(currentSlip)}
              disabled={downloadingId === currentSlip._id}
            >
              {downloadingId === currentSlip._id ? (
                <ActivityIndicator color={theme.colors.primary} />
              ) : (
                <View style={styles.downloadBtnContent}>
                  <Icon name="download" size={18} color={theme.colors.primary} />
                  <Text style={styles.downloadBtnText}>Download PDF</Text>
                </View>
              )}
            </Pressable>
          </>
        )}
      </ScrollView>
    </>
  );
}

function EarningRow({
  label,
  value,
  last,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.breakdownRow, !last && styles.breakdownRowBorder]}>
      <Text style={styles.breakdownLabel}>{label}</Text>
      <Text style={styles.breakdownValueEarning}>{value}</Text>
    </View>
  );
}

function DeductionRow({
  label,
  value,
  last,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.breakdownRow, !last && styles.breakdownRowBorder]}>
      <Text style={styles.breakdownLabel}>{label}</Text>
      <Text style={styles.breakdownValueDeduction}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },
  scroll: {
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing['3xl'],
    gap: theme.spacing.md,
  },
  spinner: {
    marginTop: theme.spacing.xl,
  },

  /* Period Navigator */
  periodNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
  },
  navArrow: {
    padding: theme.spacing.xs,
  },
  periodCenter: {
    alignItems: 'center',
  },
  periodLabel: {
    fontSize: theme.typography.size.xs,
    fontWeight: theme.typography.weight.semibold,
    color: theme.colors.primary,
    letterSpacing: theme.typography.letterSpacing.wider,
    textTransform: 'uppercase',
  },
  periodValue: {
    fontSize: theme.typography.size.lg,
    fontWeight: theme.typography.weight.bold,
    color: theme.colors.text,
    marginTop: 2,
  },

  /* Hero Card */
  heroCard: {
    borderRadius: theme.radii.xl,
    padding: theme.spacing.xl,
    ...theme.shadow.s2,
  },
  heroLabel: {
    fontSize: theme.typography.size.sm,
    fontWeight: theme.typography.weight.semibold,
    color: 'rgba(255,255,255,0.8)',
    letterSpacing: theme.typography.letterSpacing.wider,
  },
  heroAmount: {
    fontSize: theme.typography.size['4xl'],
    fontWeight: theme.typography.weight.extrabold,
    color: '#FFFFFF',
    marginTop: theme.spacing.xs,
    fontVariant: ['tabular-nums'],
  },
  heroSubtitle: {
    fontSize: theme.typography.size.sm,
    color: 'rgba(255,255,255,0.7)',
    marginTop: theme.spacing.xs,
  },
  heroBadges: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
    flexWrap: 'wrap',
  },
  heroBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: theme.radii.pill,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  heroBadgeDraft: {
    backgroundColor: 'rgba(245,158,11,0.3)',
  },
  heroBadgeText: {
    fontSize: theme.typography.size.sm,
    fontWeight: theme.typography.weight.semibold,
    color: '#FFFFFF',
  },

  /* Employee Info Row */
  employeeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  employeeAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F97316',
    alignItems: 'center',
    justifyContent: 'center',
  },
  employeeInitials: {
    fontSize: theme.typography.size.md,
    fontWeight: theme.typography.weight.bold,
    color: '#FFFFFF',
  },
  employeeInfo: {
    flex: 1,
  },
  employeeName: {
    fontSize: theme.typography.size.md,
    fontWeight: theme.typography.weight.semibold,
    color: theme.colors.text,
  },
  employeeRole: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textMuted,
    marginTop: 2,
  },

  /* Section (Earnings / Deductions) */
  section: {
    gap: 0,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.xs,
    marginBottom: theme.spacing.sm,
  },
  sectionTitleEarnings: {
    fontSize: theme.typography.size.sm,
    fontWeight: theme.typography.weight.bold,
    color: theme.colors.success,
    letterSpacing: theme.typography.letterSpacing.wider,
  },
  sectionTotalEarnings: {
    fontSize: theme.typography.size.md,
    fontWeight: theme.typography.weight.bold,
    color: theme.colors.success,
    fontVariant: ['tabular-nums'],
  },
  sectionTitleDeductions: {
    fontSize: theme.typography.size.sm,
    fontWeight: theme.typography.weight.bold,
    color: theme.colors.danger,
    letterSpacing: theme.typography.letterSpacing.wider,
  },
  sectionTotalDeductions: {
    fontSize: theme.typography.size.md,
    fontWeight: theme.typography.weight.bold,
    color: theme.colors.danger,
    fontVariant: ['tabular-nums'],
  },
  sectionBody: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },

  /* Breakdown Rows */
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
  },
  breakdownRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  breakdownLabel: {
    fontSize: theme.typography.size.md,
    color: theme.colors.text,
  },
  breakdownValueEarning: {
    fontSize: theme.typography.size.md,
    fontWeight: theme.typography.weight.semibold,
    color: theme.colors.text,
    fontVariant: ['tabular-nums'],
  },
  breakdownValueDeduction: {
    fontSize: theme.typography.size.md,
    fontWeight: theme.typography.weight.semibold,
    color: theme.colors.danger,
    fontVariant: ['tabular-nums'],
  },

  /* Summary Card */
  summaryCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryRowNet: {
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  summaryLabel: {
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
  },
  summaryValue: {
    fontSize: theme.typography.size.md,
    fontWeight: theme.typography.weight.semibold,
    color: theme.colors.text,
    fontVariant: ['tabular-nums'],
  },
  summaryValueRed: {
    fontSize: theme.typography.size.md,
    fontWeight: theme.typography.weight.semibold,
    color: theme.colors.danger,
    fontVariant: ['tabular-nums'],
  },
  summaryNetLabel: {
    fontSize: theme.typography.size.lg,
    fontWeight: theme.typography.weight.bold,
    color: theme.colors.text,
  },
  summaryNetValue: {
    fontSize: theme.typography.size.xl,
    fontWeight: theme.typography.weight.bold,
    color: theme.colors.primary,
    fontVariant: ['tabular-nums'],
  },

  /* Download Button */
  downloadBtn: {
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surface,
  },
  downloadBtnPressed: {
    backgroundColor: theme.colors.primary50,
  },
  downloadBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  downloadBtnText: {
    color: theme.colors.primary,
    fontWeight: theme.typography.weight.semibold,
    fontSize: theme.typography.size.lg,
  },
}));
