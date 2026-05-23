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
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { NativeButton } from '../src/components/core/NativeButton';
import { GlassContainer } from '../src/components/core/GlassContainer';
import { ModalSheet, ChipGroup, Chip, ActionFooter, EmptyState } from '../src/components/ui';
import { statusColor } from '../src/theme/helpers';
import {
  applyLeave,
  cancelLeave,
  fetchMyBalance,
  fetchMyLeaves,
  uploadLeaveAttachment,
  withdrawLeave,
  type ApplyLeavePayload,
  type Leave,
  type LeaveType,
} from '../src/services/leavesApi';

const LEAVE_TYPES: LeaveType[] = ['CL', 'SL', 'EL', 'CO', 'LOP', 'ML', 'PL', 'BL'];
const LEAVE_TYPE_LABEL: Record<LeaveType, string> = {
  CL: 'Casual',
  SL: 'Sick',
  EL: 'Earned',
  CO: 'Comp-Off',
  LOP: 'Loss of Pay',
  ML: 'Maternity',
  PL: 'Paternity',
  BL: 'Bereavement',
};

export default function LeavesScreen() {
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [balance, setBalance] = useState<Record<string, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [showApply, setShowApply] = useState(false);
  const { theme } = useUnistyles();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, bal] = await Promise.all([fetchMyLeaves(), fetchMyBalance()]);
      setLeaves(list);
      setBalance(bal);
    } finally {
      setLoading(false);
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

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {balance && (
          <GlassContainer style={styles.card}>
            <Text style={styles.sectionTitle}>Balance</Text>
            <View style={styles.balanceRow}>
              {Object.entries(balance)
                .filter(
                  ([k, v]) => typeof v === 'number' && LEAVE_TYPES.includes(k as LeaveType),
                )
                .map(([k, v]) => (
                  <View key={k} style={styles.balancePill}>
                    <Text style={styles.balanceType}>{k}</Text>
                    <Text style={styles.balanceValue}>{String(v)}</Text>
                  </View>
                ))}
            </View>
          </GlassContainer>
        )}

        <Text style={styles.sectionHeader}>My Leaves</Text>

        {loading ? (
          <ActivityIndicator color={theme.colors.primary} />
        ) : leaves.length === 0 ? (
          <EmptyState title="No leaves yet." />
        ) : (
          leaves.map((lv) => (
            <GlassContainer key={lv._id} style={styles.card}>
              <View style={styles.leaveRow}>
                <Text style={styles.leaveType}>
                  {LEAVE_TYPE_LABEL[lv.leaveType] || lv.leaveType}
                  {lv.halfDay ? ` (½ ${lv.halfDayPeriod})` : ''}
                </Text>
                <Text style={[styles.leaveStatus, { color: statusColor(lv.status, theme).fg }]}>
                  {lv.status.toUpperCase()}
                </Text>
              </View>
              <Text style={styles.leaveDate}>
                {lv.startDate.slice(0, 10)} → {lv.endDate.slice(0, 10)}
              </Text>
              <Text style={styles.leaveReason} numberOfLines={3}>
                {lv.reason}
              </Text>
              <View style={styles.actionRow}>
                {(lv.status === 'pending' || lv.status === 'approved') && (
                  <Pressable onPress={() => handleCancel(lv)} style={styles.actionLink}>
                    <Text style={styles.cancelLinkText}>
                      {lv.status === 'pending' ? 'Cancel request' : 'Withdraw'}
                    </Text>
                  </Pressable>
                )}
                {lv.status !== 'cancelled' && lv.status !== 'rejected' && (
                  <Pressable onPress={() => handleAttach(lv)} style={styles.actionLink}>
                    <Text style={styles.attachLinkText}>Attach document</Text>
                  </Pressable>
                )}
              </View>
            </GlassContainer>
          ))
        )}
      </ScrollView>

      <View style={styles.fab}>
        <NativeButton title="Apply for Leave" onPress={() => setShowApply(true)} />
      </View>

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

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  scroll: {
    padding: theme.spacing.lg,
    paddingBottom: 120,
    gap: theme.spacing.md,
  },
  card: { padding: theme.spacing.lg },
  sectionTitle: {
    fontSize: theme.typography.size.lg,
    fontWeight: '600',
    color: theme.colors.primary,
    marginBottom: theme.spacing.sm,
  },
  sectionHeader: {
    fontSize: theme.typography.size.xl,
    fontWeight: '600',
    color: theme.colors.text,
    marginTop: theme.spacing.md,
  },
  balanceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  balancePill: {
    backgroundColor: theme.colors.primary50,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.pill,
    alignItems: 'center',
  },
  balanceType: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.primary,
    fontWeight: '600',
  },
  balanceValue: {
    fontSize: theme.typography.size.lg,
    color: theme.colors.text,
    fontWeight: '700',
  },
  leaveRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  leaveType: {
    fontSize: theme.typography.size.lg,
    fontWeight: '600',
    color: theme.colors.text,
  },
  leaveStatus: {
    fontSize: theme.typography.size.sm,
    fontWeight: '700',
  },
  leaveDate: {
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xs,
  },
  leaveReason: {
    fontSize: theme.typography.size.md,
    color: theme.colors.text,
    marginTop: theme.spacing.xs,
  },
  actionRow: {
    flexDirection: 'row',
    gap: theme.spacing.lg,
    marginTop: theme.spacing.sm,
  },
  actionLink: {
    alignSelf: 'flex-start',
  },
  cancelLinkText: {
    color: theme.colors.danger,
    fontSize: theme.typography.size.md,
    fontWeight: '600',
  },
  attachLinkText: {
    color: theme.colors.primary,
    fontSize: theme.typography.size.md,
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    bottom: theme.spacing.lg,
    left: theme.spacing.lg,
    right: theme.spacing.lg,
    height: 48,
  },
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
  dateCol: {
    flex: 1,
  },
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
