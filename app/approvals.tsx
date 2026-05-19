/**
 * Approvals — HR/admin queue for pending leave / onboarding / repunch requests.
 * Ported from design_screen/screens-d.jsx:747.
 *
 * Per CLAUDE.md domain rules: only `admin` can approve/reject onboarding.
 * HR can do leaves and repunch. We render onboarding rows for everyone and
 * let the server reject HR's onboarding decisions — surface the message.
 */
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet as RNStyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack } from 'expo-router';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Icon, type IconName } from '../src/components/core/Icon';
import {
  useApprovedDecisionsQuery,
  useApproveMutation,
  usePendingApprovalsQuery,
  useRejectedDecisionsQuery,
  useRejectMutation,
  type PendingItem,
  type PendingKind,
} from '../src/services/approvalsApi';

type Tab = 'pending' | 'approved' | 'rejected';

const KIND_META: Record<PendingKind, { icon: IconName; label: string; bg: string; fg: string }> = {
  leave: { icon: 'briefcase', label: 'Leave', bg: '#E8EAFE', fg: '#4338CA' },
  onboarding: { icon: 'file', label: 'Onboarding', bg: '#FEF3C7', fg: '#B45309' },
  repunch: { icon: 'clock', label: 'Re-punch', bg: '#E0F2FE', fg: '#0369A1' },
};

export default function ApprovalsScreen() {
  const pending = usePendingApprovalsQuery();
  const approvedQ = useApprovedDecisionsQuery();
  const rejectedQ = useRejectedDecisionsQuery();
  const approve = useApproveMutation();
  const reject = useRejectMutation();
  const [rejectTarget, setRejectTarget] = useState<PendingItem | null>(null);
  const [tab, setTab] = useState<Tab>('pending');

  const { theme } = useUnistyles();

  const items = pending.data ?? [];
  const approvedItems = approvedQ.data ?? [];
  const rejectedItems = rejectedQ.data ?? [];

  const activeQuery =
    tab === 'pending' ? pending : tab === 'approved' ? approvedQ : rejectedQ;
  const activeItems =
    tab === 'pending' ? items : tab === 'approved' ? approvedItems : rejectedItems;

  const onApprove = (it: PendingItem) => {
    approve.mutate(
      { item: it },
      {
        onError: (err: any) => Alert.alert('Approve failed', err?.message ?? 'Please try again.'),
      },
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Approvals', headerBackTitle: 'Back' }} />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={activeQuery.isFetching}
            onRefresh={() => activeQuery.refetch()}
          />
        }
      >
        <View style={styles.statsRow}>
          <Pressable onPress={() => setTab('pending')} style={statStyles.touchable}>
            <StatCard label="Pending" value={items.length} tint="warn" active={tab === 'pending'} />
          </Pressable>
          <Pressable onPress={() => setTab('approved')} style={statStyles.touchable}>
            <StatCard
              label="Approved"
              value={approvedItems.length}
              tint="success"
              active={tab === 'approved'}
            />
          </Pressable>
          <Pressable onPress={() => setTab('rejected')} style={statStyles.touchable}>
            <StatCard
              label="Rejected"
              value={rejectedItems.length}
              tint="danger"
              active={tab === 'rejected'}
            />
          </Pressable>
        </View>

        <SectionLabel>
          {tab === 'pending'
            ? 'Awaiting your action'
            : tab === 'approved'
              ? 'Recently approved'
              : 'Recently rejected'}
        </SectionLabel>

        {activeQuery.isLoading ? (
          <ActivityIndicator style={styles.spinner} />
        ) : activeItems.length === 0 ? (
          <View style={styles.sectionPad}>
            <View style={styles.emptyCard}>
              <View
                style={[
                  styles.emptyIcon,
                  {
                    backgroundColor:
                      tab === 'pending' ? theme.colors.success100 : theme.colors.bgAlt,
                  },
                ]}
              >
                <Icon
                  name={tab === 'pending' ? 'check' : 'fileText'}
                  size={32}
                  stroke={3}
                  color={tab === 'pending' ? theme.colors.success : theme.colors.textMuted}
                />
              </View>
              <Text style={styles.emptyTitle}>
                {tab === 'pending'
                  ? 'All clear!'
                  : tab === 'approved'
                    ? 'No approved items'
                    : 'No rejected items'}
              </Text>
              <Text style={styles.emptySub}>
                {tab === 'pending'
                  ? 'No pending approvals.'
                  : 'Decisions you make will appear here.'}
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.sectionPad}>
            {activeItems.map((it) =>
              tab === 'pending' ? (
                <ApprovalCard
                  key={it.id}
                  item={it}
                  disabled={approve.isPending || reject.isPending}
                  onApprove={() => onApprove(it)}
                  onReject={() => setRejectTarget(it)}
                />
              ) : (
                <DecisionCard key={it.id} item={it} resolution={tab} />
              ),
            )}
          </View>
        )}
      </ScrollView>

      <RejectModal
        item={rejectTarget}
        submitting={reject.isPending}
        onClose={() => setRejectTarget(null)}
        onConfirm={(reason) => {
          if (!rejectTarget) return;
          const target = rejectTarget;
          reject.mutate(
            { item: target, reason },
            {
              onSuccess: () => setRejectTarget(null),
              onError: (err: any) =>
                Alert.alert('Reject failed', err?.message ?? 'Please try again.'),
            },
          );
        }}
      />
    </>
  );
}

function DecisionCard({
  item,
  resolution,
}: {
  item: PendingItem;
  resolution: 'approved' | 'rejected';
}) {
  const meta = KIND_META[item.kind];
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={[styles.kindBadge, { backgroundColor: meta.bg }]}>
          <Icon name={meta.icon} size={20} color={meta.fg} stroke={2} />
        </View>
        <View style={styles.cardMeta}>
          <View style={styles.nameRow}>
            <Text style={styles.who}>{item.who}</Text>
            {item.empId ? <Text style={styles.empId}>· {item.empId}</Text> : null}
          </View>
          <Text style={styles.detail}>{item.detail}</Text>
          {item.reason ? (
            <View style={styles.reasonBox}>
              <Text style={styles.reasonText}>"{item.reason}"</Text>
            </View>
          ) : null}
          {item.when ? <Text style={styles.when}>{timeAgo(item.when)}</Text> : null}
        </View>
        <View
          style={[
            styles.resolutionPill,
            {
              backgroundColor: resolution === 'approved' ? '#D1FAE5' : '#FEE2E2',
            },
          ]}
        >
          <Text
            style={[
              styles.resolutionPillText,
              { color: resolution === 'approved' ? '#16A34A' : '#EF4444' },
            ]}
          >
            {resolution}
          </Text>
        </View>
      </View>
    </View>
  );
}

function StatCard({
  label,
  value,
  tint,
  active,
}: {
  label: string;
  value: number | string;
  tint: 'warn' | 'success' | 'danger';
  active?: boolean;
}) {
  statStyles.useVariants({ tint, active: !!active });
  return (
    <View style={statStyles.card}>
      <Text style={statStyles.label}>{label}</Text>
      <Text style={statStyles.value}>{value}</Text>
    </View>
  );
}

function ApprovalCard({
  item,
  disabled,
  onApprove,
  onReject,
}: {
  item: PendingItem;
  disabled: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  const meta = KIND_META[item.kind];
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={[styles.kindBadge, { backgroundColor: meta.bg }]}>
          <Icon name={meta.icon} size={20} color={meta.fg} stroke={2} />
        </View>
        <View style={styles.cardMeta}>
          <View style={styles.nameRow}>
            <Text style={styles.who}>{item.who}</Text>
            {item.empId ? <Text style={styles.empId}>· {item.empId}</Text> : null}
          </View>
          <Text style={styles.detail}>{item.detail}</Text>
          {item.reason ? (
            <View style={styles.reasonBox}>
              <Text style={styles.reasonText}>"{item.reason}"</Text>
            </View>
          ) : null}
          {item.when ? <Text style={styles.when}>{timeAgo(item.when)}</Text> : null}
        </View>
      </View>
      <View style={styles.actions}>
        <Pressable
          onPress={onReject}
          disabled={disabled}
          style={({ pressed }) => [
            styles.rejectBtn,
            pressed && styles.btnPressed,
            disabled && styles.btnDisabled,
          ]}
        >
          <Icon name="x" size={16} color="#EF4444" />
          <Text style={styles.rejectText}>Reject</Text>
        </Pressable>
        <Pressable
          onPress={onApprove}
          disabled={disabled}
          style={({ pressed }) => [
            styles.approveBtn,
            pressed && styles.btnPressed,
            disabled && styles.btnDisabled,
          ]}
        >
          <Icon name="check" size={16} color="#FFFFFF" stroke={2.5} />
          <Text style={styles.approveText}>Approve</Text>
        </Pressable>
      </View>
    </View>
  );
}

function RejectModal({
  item,
  submitting,
  onClose,
  onConfirm,
}: {
  item: PendingItem | null;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  const { theme } = useUnistyles();

  if (!item) return null;
  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <View style={modalStyles.root}>
        <Pressable style={modalStyles.backdrop} onPress={onClose} />
        <View style={modalStyles.sheet}>
          <View style={modalStyles.grabber} />
          <View style={modalStyles.header}>
            <Text style={modalStyles.title}>Reject request</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <Icon name="x" size={20} />
            </Pressable>
          </View>
          <Text style={modalStyles.sub}>
            Tell {item.who} why. They'll see this in their notifications.
          </Text>
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="Reason (required)"
            placeholderTextColor={theme.colors.textSoft}
            multiline
            style={modalStyles.input}
          />
          <View style={modalStyles.actions}>
            <Pressable
              onPress={onClose}
              disabled={submitting}
              style={({ pressed }) => [modalStyles.ghostBtn, pressed && styles.btnPressed]}
            >
              <Text style={modalStyles.ghostBtnText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => onConfirm(reason.trim())}
              disabled={submitting || !reason.trim()}
              style={({ pressed }) => [
                modalStyles.dangerBtn,
                pressed && styles.btnPressed,
                (submitting || !reason.trim()) && styles.btnDisabled,
              ]}
            >
              <Text style={modalStyles.dangerBtnText}>
                {submitting ? 'Rejecting…' : 'Reject'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.sectionLabelWrap}>
      <Text style={styles.sectionLabel}>{children}</Text>
    </View>
  );
}

function timeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 60_000) return 'just now';
  if (ms < 3_600_000) return `${Math.floor(ms / 60_000)}m ago`;
  if (ms < 86_400_000) return `${Math.floor(ms / 3_600_000)}h ago`;
  return `${Math.floor(ms / 86_400_000)}d ago`;
}

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  scroll: { paddingBottom: theme.spacing.xl },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
  },
  spinner: { marginTop: theme.spacing.xl },

  sectionLabelWrap: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.sm,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: theme.colors.textMuted,
  },
  sectionPad: { paddingHorizontal: theme.spacing.lg, gap: 10 },

  emptyCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    padding: 32,
    alignItems: 'center',
    ...theme.shadow.s2,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontWeight: '700',
    fontSize: 16,
    marginTop: 12,
    color: theme.colors.text,
  },
  emptySub: {
    fontSize: 13,
    color: theme.colors.textMuted,
    marginTop: 4,
  },

  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    padding: 14,
    ...theme.shadow.s1,
  },
  cardHead: { flexDirection: 'row', gap: 12 },
  kindBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardMeta: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' },
  who: { fontWeight: '600', fontSize: 14, color: theme.colors.text },
  empId: { fontSize: 11, color: theme.colors.textSoft },
  detail: {
    fontSize: 13,
    color: theme.colors.text,
    marginTop: 4,
  },
  reasonBox: {
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: theme.colors.bgAlt,
    borderRadius: 8,
  },
  reasonText: {
    fontSize: 12,
    color: theme.colors.textMuted,
    fontStyle: 'italic',
  },
  when: {
    fontSize: 11,
    color: theme.colors.textSoft,
    marginTop: 6,
  },

  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: theme.colors.danger50,
  },
  rejectText: { color: '#EF4444', fontWeight: '600', fontSize: 13 },
  approveBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: theme.colors.success,
    ...theme.shadow.s1,
  },
  approveText: { color: '#FFFFFF', fontWeight: '600', fontSize: 13 },
  btnPressed: { opacity: 0.85 },
  btnDisabled: { opacity: 0.5 },
  resolutionPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radii.pill,
    alignSelf: 'flex-start',
  },
  resolutionPillText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
}));

const statStyles = StyleSheet.create((theme) => ({
  touchable: { flex: 1 },
  card: {
    flex: 1,
    padding: 12,
    borderRadius: 14,
    variants: {
      tint: {
        warn: { backgroundColor: '#F59E0B' },
        success: { backgroundColor: '#16A34A' },
        danger: { backgroundColor: '#EF4444' },
      },
      active: {
        true: { ...theme.shadow.s2, transform: [{ translateY: -2 }] },
        false: { opacity: 0.85 },
      },
    },
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFFE6',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  value: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
  },
}));

const modalStyles = StyleSheet.create((theme) => ({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    ...RNStyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15,23,42,0.55)',
  },
  sheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 24,
    ...theme.shadow.s3,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 4,
    backgroundColor: theme.colors.borderStrong,
    marginTop: 10,
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: theme.colors.text,
  },
  sub: {
    paddingHorizontal: 20,
    paddingTop: 6,
    fontSize: 13,
    color: theme.colors.textMuted,
  },
  input: {
    margin: 20,
    minHeight: 96,
    padding: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    backgroundColor: theme.colors.surface2,
    fontSize: 15,
    color: theme.colors.text,
    textAlignVertical: 'top',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
  },
  ghostBtn: {
    flex: 1,
    backgroundColor: theme.colors.bgAlt,
    borderRadius: 12,
    alignItems: 'center',
    paddingVertical: 14,
  },
  ghostBtnText: { fontWeight: '600', color: theme.colors.textMuted },
  dangerBtn: {
    flex: 2,
    backgroundColor: theme.colors.danger,
    borderRadius: 12,
    alignItems: 'center',
    paddingVertical: 14,
  },
  dangerBtnText: { fontWeight: '700', color: '#FFFFFF' },
}));
