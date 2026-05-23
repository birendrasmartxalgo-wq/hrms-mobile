import {
  View,
  Text,
  ScrollView,
  Alert,
  Pressable,
  ActivityIndicator,
  Platform,
  TextInput,
  Switch,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Icon } from '../src/components/core/Icon';
import { ModalSheet, ChipGroup, Chip, ActionFooter, EmptyState, SectionHeader } from '../src/components/ui';
import { statusColor } from '../src/theme/helpers';
import {
  applyLeave,
  cancelLeave,
  fetchLeaveBalance,
  fetchMyLeaves,
  uploadLeaveAttachment,
  withdrawLeave,
  type ApplyLeavePayload,
  type Leave,
  type LeaveBalanceResponse,
  type LeaveType,
} from '../src/services/leavesApi';

const LEAVE_TYPES: LeaveType[] = ['CL', 'SL', 'EL', 'CO', 'LOP', 'ML', 'PL', 'BL'];
const LEAVE_TYPE_LABEL: Record<LeaveType, string> = {
  CL: 'Casual',
  SL: 'Sick',
  EL: 'Earned',
  CO: 'Comp Off',
  LOP: 'Loss of Pay',
  ML: 'Maternity',
  PL: 'Paternity',
  BL: 'Bereavement',
};

const TYPE_COLORS: Record<string, string> = {
  CL: '#5B5BF5',
  SL: '#EF4444',
  EL: '#16A34A',
  CO: '#B45309',
  LOP: '#64748B',
  ML: '#EC4899',
  PL: '#7C3AED',
  BL: '#0EA5E9',
};

type Filter = 'mine' | 'pending' | 'all';

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function LeavesScreen() {
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [balanceData, setBalanceData] = useState<LeaveBalanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('mine');
  const [showApply, setShowApply] = useState(false);
  const { theme } = useUnistyles();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, bal] = await Promise.all([fetchMyLeaves(), fetchLeaveBalance()]);
      setLeaves(list);
      setBalanceData(bal);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = useMemo(() => {
    if (filter === 'pending') return leaves.filter((l) => l.status === 'pending');
    return leaves;
  }, [leaves, filter]);

  const handleAttach = async (leave: Leave) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Photo access is required.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });
    if (result.canceled || !result.assets?.[0]?.uri) return;
    const asset = result.assets[0];
    const { ok, body } = await uploadLeaveAttachment(
      leave._id,
      asset.uri,
      asset.fileName || 'attachment.jpg',
      asset.mimeType || 'image/jpeg',
    );
    if (ok) {
      Alert.alert('Attached', 'Document uploaded.');
      load();
    } else {
      Alert.alert('Failed', body?.message || 'Could not upload.');
    }
  };

  const handleCancel = (leave: Leave) => {
    const action = leave.status === 'pending' ? 'cancel' : 'withdraw';
    Alert.alert(
      `${action[0].toUpperCase() + action.slice(1)} leave?`,
      `${leave.startDate.slice(0, 10)} → ${leave.endDate.slice(0, 10)}`,
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes',
          style: 'destructive',
          onPress: async () => {
            const fn = action === 'cancel' ? cancelLeave : withdrawLeave;
            const res = await fn(leave._id);
            if (res.ok) load();
            else Alert.alert('Error', `Failed to ${action} leave`);
          },
        },
      ],
    );
  };

  const balance = balanceData?.balance ?? 0;
  const totalAccrued = balanceData?.totalAccrued ?? 0;
  const totalTaken = balanceData?.totalTaken ?? 0;
  const remaining = Math.max(0, totalAccrued - totalTaken);
  const byType = balanceData?.byType ?? {};
  const year = balanceData?.year ?? new Date().getFullYear();

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* ── Filter Chips ── */}
        <View style={styles.chipsRow}>
          {([['mine', 'My leaves'], ['pending', 'Pending'], ['all', 'All']] as const).map(
            ([key, label]) => (
              <Pressable
                key={key}
                onPress={() => setFilter(key)}
                style={[styles.filterChip, filter === key && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipText, filter === key && styles.filterChipTextActive]}>
                  {label}
                </Text>
              </Pressable>
            ),
          )}
        </View>

        {/* ── Balance Hero ── */}
        <LinearGradient
          colors={['#5B5BF5', '#7C3AED']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <Text style={styles.heroTitle}>LEAVE BALANCE — {year}</Text>
          <View style={styles.heroBalanceRow}>
            <Text style={styles.heroBalance}>{balance}</Text>
            <Text style={styles.heroBalanceSuffix}> days available</Text>
          </View>
          <Text style={styles.heroSub}>Carry-forward capped at 1.5/month</Text>
          <View style={styles.heroBar}>
            <View
              style={[
                styles.heroBarFill,
                { width: `${totalAccrued > 0 ? (remaining / totalAccrued) * 100 : 0}%` },
              ]}
            />
          </View>
          <View style={styles.heroStats}>
            <View>
              <Text style={styles.heroStatLabel}>Accrued</Text>
              <Text style={styles.heroStatValue}>{totalAccrued}</Text>
            </View>
            <View>
              <Text style={styles.heroStatLabel}>Taken</Text>
              <Text style={styles.heroStatValue}>{totalTaken}</Text>
            </View>
            <View>
              <Text style={styles.heroStatLabel}>Remaining</Text>
              <Text style={styles.heroStatValue}>{remaining}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* ── By Type Grid ── */}
        <SectionHeader paddingHorizontal={false}>By Type</SectionHeader>
        <View style={styles.typeGrid}>
          {Object.entries(byType)
            .filter(([k]) => LEAVE_TYPES.includes(k as LeaveType))
            .map(([code, taken]) => {
              const total = totalAccrued > 0 ? Math.max(taken as number, 1) : 0;
              const color = TYPE_COLORS[code] || theme.colors.primary;
              return (
                <View key={code} style={styles.typeCard}>
                  <View style={styles.typeCardHeader}>
                    <Text style={styles.typeLabel}>
                      {LEAVE_TYPE_LABEL[code as LeaveType] || code}
                    </Text>
                    <View style={[styles.typeBadge, { backgroundColor: color + '18' }]}>
                      <Text style={[styles.typeBadgeText, { color }]}>
                        {balance} / {totalAccrued}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.typeBar}>
                    <View
                      style={[
                        styles.typeBarFill,
                        {
                          backgroundColor: color,
                          width: `${totalAccrued > 0 ? Math.min(100, (balance / totalAccrued) * 100) : 0}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              );
            })}
        </View>

        {/* ── Leave Requests ── */}
        <SectionHeader paddingHorizontal={false}>My Leave Requests</SectionHeader>

        {loading ? (
          <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 20 }} />
        ) : filtered.length === 0 ? (
          <EmptyState title="No leave requests found." />
        ) : (
          filtered.map((lv) => {
            const sc = statusColor(lv.status, theme);
            const days = lv.daysRequested ?? 1;
            return (
              <View key={lv._id} style={styles.requestCard}>
                <View style={styles.requestHeader}>
                  <View style={styles.requestIconWrap}>
                    <Icon name="coffee" size={20} color={theme.colors.primary} />
                  </View>
                  <View style={styles.requestMeta}>
                    <Text style={styles.requestType}>
                      {LEAVE_TYPE_LABEL[lv.leaveType] || lv.leaveType} Leave
                    </Text>
                    <Text style={styles.requestDates}>
                      {fmtDate(lv.startDate)}
                      {lv.startDate !== lv.endDate ? ` – ${fmtDate(lv.endDate)}` : ''}
                      {' · '}
                      {lv.halfDay ? '½ day' : `${days} day${days === 1 ? '' : 's'}`}
                    </Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
                    <Text style={[styles.statusBadgeText, { color: sc.fg }]}>
                      {lv.status}
                    </Text>
                  </View>
                </View>
                {lv.reason ? (
                  <Text style={styles.requestReason} numberOfLines={2}>
                    Reason: <Text style={{ fontWeight: '600' }}>{lv.reason}</Text>
                  </Text>
                ) : null}
                <View style={styles.requestActions}>
                  {(lv.status === 'pending' || lv.status === 'approved') && (
                    <Pressable onPress={() => handleCancel(lv)}>
                      <Text style={styles.cancelText}>
                        {lv.status === 'pending' ? 'Cancel' : 'Withdraw'}
                      </Text>
                    </Pressable>
                  )}
                  {lv.status !== 'cancelled' && lv.status !== 'rejected' && (
                    <Pressable onPress={() => handleAttach(lv)}>
                      <Text style={styles.attachText}>Attach</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* ── FAB ── */}
      <Pressable
        onPress={() => setShowApply(true)}
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.9 }]}
      >
        <Icon name="plus" size={18} color="#FFFFFF" stroke={2.5} />
        <Text style={styles.fabText}>Apply for Leave</Text>
      </Pressable>

      <ApplyLeaveModal
        visible={showApply}
        onClose={() => setShowApply(false)}
        onApplied={() => {
          setShowApply(false);
          load();
        }}
      />
    </View>
  );
}

// ─── Apply Leave Modal (unchanged logic) ──────────────────────────────

interface ApplyLeaveModalProps {
  visible: boolean;
  onClose: () => void;
  onApplied: () => void;
}

function ApplyLeaveModal({ visible, onClose, onApplied }: ApplyLeaveModalProps) {
  const [leaveType, setLeaveType] = useState<LeaveType>('CL');
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [reason, setReason] = useState('');
  const [halfDay, setHalfDay] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const { theme } = useUnistyles();

  const reset = () => {
    setLeaveType('CL');
    setStartDate(null);
    setEndDate(null);
    setReason('');
    setHalfDay(false);
  };

  const toIso = (d: Date) => d.toISOString().slice(0, 10);
  const formatLabel = (d: Date | null) => (d ? toIso(d) : 'Select date');

  const onStartChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') setShowStartPicker(false);
    if (event.type === 'set' && selected) {
      setStartDate(selected);
      if (endDate && endDate < selected) setEndDate(selected);
    }
  };

  const onEndChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') setShowEndPicker(false);
    if (event.type === 'set' && selected) setEndDate(selected);
  };

  const dayCount = useMemo(() => {
    if (!startDate || !endDate) return 0;
    const diff = Math.max(1, Math.round((endDate.getTime() - startDate.getTime()) / 86_400_000) + 1);
    return halfDay ? 0.5 : diff;
  }, [startDate, endDate, halfDay]);

  const canSubmit = !!(startDate && endDate && reason.trim());

  const submit = async () => {
    if (!canSubmit || !startDate || !endDate) {
      Alert.alert('Missing info', 'Start date, end date, and reason are required.');
      return;
    }
    if (endDate < startDate) {
      Alert.alert('Invalid dates', 'End date must be on or after start date.');
      return;
    }
    const payload: ApplyLeavePayload = {
      leaveType,
      startDate: toIso(startDate),
      endDate: toIso(endDate),
      reason: reason.trim(),
      halfDay: halfDay || undefined,
    };
    setSubmitting(true);
    const { ok, body } = await applyLeave(payload);
    setSubmitting(false);
    if (ok) {
      reset();
      onApplied();
    } else {
      Alert.alert('Failed', body?.message || 'Could not apply for leave.');
    }
  };

  return (
    <ModalSheet
      open={visible}
      onClose={onClose}
      title="Apply for Leave"
      subtitle="Submit a leave request to your manager."
      footer={
        <ActionFooter
          onCancel={onClose}
          confirmLabel="Submit Request"
          onConfirm={submit}
          confirmDisabled={!canSubmit}
          loading={submitting}
        />
      }
    >
      <Text style={styles.fieldLabel}>Leave Type</Text>
      <ChipGroup>
        {LEAVE_TYPES.map((t) => (
          <Chip key={t} label={t} active={leaveType === t} onPress={() => setLeaveType(t)} />
        ))}
      </ChipGroup>

      <View style={styles.dateRow}>
        <View style={styles.dateCol}>
          <Text style={styles.fieldLabel}>From</Text>
          <Pressable style={styles.dateBtn} onPress={() => setShowStartPicker(true)}>
            <Text style={styles.dateBtnText}>{formatLabel(startDate)}</Text>
          </Pressable>
        </View>
        <View style={styles.dateCol}>
          <Text style={styles.fieldLabel}>To</Text>
          <Pressable style={styles.dateBtn} onPress={() => setShowEndPicker(true)}>
            <Text style={styles.dateBtnText}>{formatLabel(endDate)}</Text>
          </Pressable>
        </View>
      </View>
      {showStartPicker && (
        <DateTimePicker
          value={startDate || new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={onStartChange}
          minimumDate={new Date()}
        />
      )}
      {showEndPicker && (
        <DateTimePicker
          value={endDate || startDate || new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={onEndChange}
          minimumDate={startDate || new Date()}
        />
      )}

      <View style={styles.halfDayRow}>
        <View style={styles.halfDayMeta}>
          <Text style={styles.halfDayTitle}>Half day</Text>
          <Text style={styles.halfDaySub}>Counted as 0.5 day</Text>
        </View>
        <Switch
          value={halfDay}
          onValueChange={setHalfDay}
          trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
          thumbColor={theme.colors.surface}
        />
      </View>

      <View style={styles.reasonHeader}>
        <Text style={styles.fieldLabel}>Reason</Text>
        <Text style={styles.reasonCount}>{reason.length}/200</Text>
      </View>
      <TextInput
        value={reason}
        onChangeText={(t) => setReason(t.slice(0, 200))}
        placeholder="Briefly describe the reason for leave…"
        placeholderTextColor={theme.colors.textSoft}
        multiline
        style={styles.reasonInput}
      />

      {dayCount > 0 ? (
        <View style={styles.summary}>
          <View style={styles.summaryBadge}>
            <Text style={styles.summaryBadgeText}>{dayCount}</Text>
          </View>
          <View style={styles.summaryMeta}>
            <Text style={styles.summaryTitle}>
              Applying for {dayCount} day{dayCount === 1 ? '' : 's'}
            </Text>
            <Text style={styles.summarySub}>Manager will review your request.</Text>
          </View>
        </View>
      ) : null}
    </ModalSheet>
  );
}

// ─── styles ────────────────────────────────────────────────────────────

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  scroll: {
    padding: theme.spacing.lg,
    paddingBottom: 100,
  },

  // Filter chips
  chipsRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  filterChip: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  filterChipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  filterChipText: {
    fontSize: theme.typography.size.md,
    fontWeight: '600',
    color: theme.colors.text,
  },
  filterChipTextActive: {
    color: theme.colors.onPrimary,
  },

  // Hero card
  heroCard: {
    borderRadius: theme.radii.xl,
    padding: theme.spacing.xl,
    marginBottom: theme.spacing.lg,
  },
  heroTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: 'rgba(255,255,255,0.7)',
    marginBottom: theme.spacing.md,
  },
  heroBalanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  heroBalance: {
    fontSize: 40,
    fontWeight: '800',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  heroBalanceSuffix: {
    fontSize: theme.typography.size.lg,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '500',
  },
  heroSub: {
    fontSize: theme.typography.size.sm,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 4,
    marginBottom: theme.spacing.md,
  },
  heroBar: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 3,
    marginBottom: theme.spacing.lg,
    overflow: 'hidden',
  },
  heroBarFill: {
    height: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 3,
  },
  heroStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  heroStatLabel: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.6)',
    fontWeight: '500',
  },
  heroStatValue: {
    fontSize: theme.typography.size.xl,
    fontWeight: '800',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },

  // By-type grid
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  typeCard: {
    width: '47%',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
  },
  typeCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  typeLabel: {
    fontSize: theme.typography.size.md,
    fontWeight: '600',
    color: theme.colors.text,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radii.pill,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  typeBar: {
    height: 4,
    backgroundColor: theme.colors.bgAlt,
    borderRadius: 2,
    overflow: 'hidden',
  },
  typeBarFill: {
    height: 4,
    borderRadius: 2,
  },

  // Leave request cards
  requestCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
  },
  requestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  requestIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: theme.colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestMeta: {
    flex: 1,
  },
  requestType: {
    fontSize: theme.typography.size.md,
    fontWeight: '700',
    color: theme.colors.text,
  },
  requestDates: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: theme.radii.pill,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  requestReason: {
    fontSize: theme.typography.size.base,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  requestActions: {
    flexDirection: 'row',
    gap: theme.spacing.xl,
    marginTop: theme.spacing.md,
  },
  cancelText: {
    color: theme.colors.danger,
    fontSize: theme.typography.size.sm,
    fontWeight: '600',
  },
  attachText: {
    color: theme.colors.primary,
    fontSize: theme.typography.size.sm,
    fontWeight: '600',
  },

  // FAB
  fab: {
    position: 'absolute',
    bottom: theme.spacing.xl,
    left: theme.spacing.xl,
    right: theme.spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    height: 52,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radii.lg,
    boxShadow: '0 4px 16px rgba(91,91,245,0.35)',
  },
  fabText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.size.lg,
    fontWeight: '700',
  },

  // Modal fields (kept from original)
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: theme.colors.textMuted,
    marginBottom: 6,
  },
  dateRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dateCol: { flex: 1 },
  dateBtn: {
    height: 48,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    paddingHorizontal: theme.spacing.lg,
    justifyContent: 'center',
    backgroundColor: theme.colors.surface2,
  },
  dateBtnText: {
    fontSize: 15,
    color: theme.colors.text,
  },
  halfDayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    paddingRight: 10,
    backgroundColor: theme.colors.surface2,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
  },
  halfDayMeta: { flex: 1 },
  halfDayTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.text,
  },
  halfDaySub: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  reasonHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  reasonCount: {
    fontSize: 11,
    fontWeight: '500',
    color: theme.colors.textSoft,
  },
  reasonInput: {
    minHeight: 88,
    padding: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    backgroundColor: theme.colors.surface2,
    fontSize: 15,
    color: theme.colors.text,
    textAlignVertical: 'top',
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: theme.colors.primary50,
    borderRadius: 12,
    padding: 14,
  },
  summaryBadge: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryBadgeText: {
    color: theme.colors.onPrimary,
    fontWeight: '700',
    fontSize: 16,
  },
  summaryMeta: { flex: 1 },
  summaryTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.primary700,
  },
  summarySub: {
    fontSize: 11.5,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
}));
