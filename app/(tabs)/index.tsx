import {
  FlatList,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// @ts-ignore — expo-router bundles bottom-tabs internally but doesn't re-export this hook
import { useBottomTabBarHeight } from 'expo-router/build/react-navigation/bottom-tabs';
import { LinearGradient } from 'expo-linear-gradient';
import { router, Stack, useFocusEffect } from 'expo-router';
import { memo, useCallback, useEffect, useState } from 'react';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Icon, type IconName } from '../../src/components/core/Icon';
import { SectionHeader } from '../../src/components/ui';
import { useAuthStore, getEmployeeId } from '../../src/store/useAuthStore';
import {
  fetchNotifications,
  unreadCount,
  type AppNotification,
} from '../../src/services/notificationsApi';
import { fetchLeaveBalance, type LeaveBalanceResponse } from '../../src/services/leavesApi';
import { api } from '../../src/api/client';
import { PunchFlow, type PunchMode } from '../../src/components/punch/PunchFlow';

// ─── helpers ───────────────────────────────────────────────────────────

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning,';
  if (h < 17) return 'Good afternoon,';
  return 'Good evening,';
}

function fmtClock(d: Date): string {
  return d
    .toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
    .replace(/\s/g, ' ');
}

function fmtDate(d: Date): string {
  return d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
}

function fmtTime(iso?: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function fmtHours(minutes?: number): string {
  if (!minutes || minutes < 0) return '0h 00m';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `${days}d`;
}

const LEAVE_LABELS: Record<string, string> = {
  CL: 'Casual Leave',
  SL: 'Sick Leave',
  EL: 'Earned Leave',
  CO: 'Comp Off',
  LOP: 'Loss of Pay',
  ML: 'Maternity Leave',
  PL: 'Paternity Leave',
  BL: 'Bereavement Leave',
};

type QuickTile = { icon: IconName; label: string; href: string; bg: string; fg: string };

const TILES: QuickTile[] = [
  { icon: 'coffee', label: 'Leaves', href: '/leaves', bg: '#E0E7FF', fg: '#4F46E5' },
  { icon: 'money', label: 'Payslip', href: '/payroll', bg: '#F5F3FF', fg: '#7C3AED' },
  { icon: 'check', label: 'Tasks', href: '/tasks', bg: '#E0E7FF', fg: '#4F46E5' },
  { icon: 'user', label: 'Profile', href: '/profile', bg: '#E8EAFE', fg: '#5B5BF5' },
  { icon: 'fileText', label: 'Documents', href: '/documents', bg: '#E0F2FE', fg: '#0369A1' },
  { icon: 'flag', label: 'Holidays', href: '/holidays', bg: '#FEE2E2', fg: '#DC2626' },
  { icon: 'users', label: 'Team', href: '/team', bg: '#F5F3FF', fg: '#7C3AED' },
  { icon: 'phone', label: 'Help', href: '/help', bg: '#E0F2FE', fg: '#0369A1' },
];

const HR_EXTRA: QuickTile[] = [
  { icon: 'check', label: 'Approvals', href: '/approvals', bg: '#D1FAE5', fg: '#16A34A' },
  { icon: 'briefcase', label: 'Employees', href: '/employees', bg: '#FEF3C7', fg: '#B45309' },
  { icon: 'sparkle', label: 'Announce', href: '/announcements', bg: '#FCE7F3', fg: '#BE185D' },
];

function activityIcon(type?: string): { name: IconName; bg: string; fg: string } {
  switch (type?.toLowerCase()) {
    case 'leave':
      return { name: 'check', bg: '#D1FAE5', fg: '#16A34A' };
    case 'payroll':
    case 'salary':
      return { name: 'money', bg: '#E0E7FF', fg: '#4F46E5' };
    case 'document':
      return { name: 'fileText', bg: '#E0F2FE', fg: '#0369A1' };
    case 'attendance':
      return { name: 'clock', bg: '#F5F3FF', fg: '#7C3AED' };
    default:
      return { name: 'bell', bg: '#F1F2FF', fg: '#5B5BF5' };
  }
}

// ─── sub-components ────────────────────────────────────────────────────

function BellIcon({ count }: { count: number }) {
  return (
    <Pressable
      onPress={() => router.push('/notifications')}
      style={styles.bell}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      <Icon name="bell" size={22} />
      {count > 0 && (
        <View style={styles.bellBadge}>
          <Text style={styles.bellBadgeText}>{count > 99 ? '99+' : count}</Text>
        </View>
      )}
    </Pressable>
  );
}

const RoleBadge = memo(function RoleBadge({ label, active }: { label: string; active: boolean }) {
  return (
    <View style={[styles.roleBadge, active && styles.roleBadgeActive]}>
      <Text style={[styles.roleBadgeText, active && styles.roleBadgeTextActive]}>{label}</Text>
    </View>
  );
});

const TodayStat = memo(function TodayStat({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <View style={styles.statCol}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, color ? { color } : undefined]}>{value}</Text>
    </View>
  );
});

const QuickAction = memo(function QuickAction({ tile }: { tile: QuickTile }) {
  return (
    <Pressable
      onPress={() => router.push(tile.href as any)}
      style={({ pressed }) => [styles.quickTile, pressed && styles.quickTilePressed]}
    >
      <View style={[styles.quickIcon, { backgroundColor: tile.bg }]}>
        <Icon name={tile.icon} size={22} color={tile.fg} />
      </View>
      <Text style={styles.quickLabel} numberOfLines={1}>
        {tile.label}
      </Text>
    </Pressable>
  );
});

function LeaveCard({
  code,
  taken,
  total,
  width,
}: {
  code: string;
  taken: number;
  total: number;
  width: number;
}) {
  const label = LEAVE_LABELS[code] || code;
  const year = new Date().getFullYear();
  const remaining = Math.max(0, total - taken);
  const pct = total > 0 ? Math.min(100, (remaining / total) * 100) : 0;

  return (
    <View style={[styles.leaveCard, { width }]}>
      <View style={styles.leaveCardHeader}>
        <Text style={styles.leaveCardYear}>
          {year} · {label.toUpperCase()}
        </Text>
        <Pressable
          onPress={() => router.push('/leaves')}
          style={styles.applyBtn}
        >
          <Text style={styles.applyBtnText}>+ Apply</Text>
        </Pressable>
      </View>
      <View style={styles.leaveCardBody}>
        <Text style={styles.leaveBalance}>{remaining}</Text>
        <Text style={styles.leaveSuffix}>{' '}/ {total} days</Text>
      </View>
      <View style={styles.leaveBar}>
        <View style={[styles.leaveBarFill, { width: `${pct}%` }]} />
      </View>
      <View style={styles.leaveFooter}>
        <Text style={styles.leaveFooterText}>
          <Text style={{ fontWeight: '700' }}>{total}</Text>{' accrued'}
        </Text>
        <Text style={styles.leaveFooterText}>
          <Text style={{ fontWeight: '700' }}>{taken}</Text>{' taken'}
        </Text>
        <Text style={styles.leaveFooterText}>
          <Text style={{ fontWeight: '700' }}>{remaining}</Text>{' remaining'}
        </Text>
      </View>
    </View>
  );
}

const ActivityItem = memo(function ActivityItem({ item }: { item: AppNotification }) {
  const icon = activityIcon(item.type);
  return (
    <View style={styles.activityRow}>
      <View style={[styles.activityIcon, { backgroundColor: icon.bg }]}>
        <Icon name={icon.name} size={18} color={icon.fg} />
      </View>
      <View style={styles.activityContent}>
        <Text style={styles.activityTitle} numberOfLines={1}>
          {item.title || 'Notification'}
        </Text>
        <Text style={styles.activitySub} numberOfLines={2}>
          {item.message}
        </Text>
      </View>
      <Text style={styles.activityTime}>{timeAgo(item.createdAt)}</Text>
    </View>
  );
});

// ─── main screen ───────────────────────────────────────────────────────

export default function DashboardScreen() {
  const user = useAuthStore((s) => s.user);
  const { theme } = useUnistyles();
  const { width: screenW } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();

  const [now, setNow] = useState(new Date());
  const [unread, setUnread] = useState(0);
  const [today, setToday] = useState<any>(null);
  const [balanceData, setBalanceData] = useState<LeaveBalanceResponse | null>(null);
  const [activity, setActivity] = useState<AppNotification[]>([]);
  const [punchMode, setPunchMode] = useState<PunchMode | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const employeeId = getEmployeeId(user);
  const isAdminOrHr = user?.role === 'admin' || user?.role === 'hr';

  const firstName = (user?.name || user?.email || 'Employee').split(' ')[0];
  const initials = (user?.name || 'U')
    .split(' ')
    .map((w: string) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const refresh = useCallback(async () => {
    const [u, t, b, n] = await Promise.all([
      unreadCount().catch(() => 0),
      api.get('/attendance/today').then((r) => r.data).catch(() => null),
      fetchLeaveBalance().catch(() => null),
      fetchNotifications().catch(() => []),
    ]);
    setUnread(u);
    setToday(t);
    setBalanceData(b);
    setActivity(n.slice(0, 5));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const att = today?.attendance ?? {};
  const punchedIn = !!att.punchIn?.time;
  const punchedOut = !!att.punchOut?.time;
  const totalMinutes: number | undefined = att.totalHours
    ? Math.round(att.totalHours * 60)
    : att.totalMinutes;

  const punchStatus = punchedOut
    ? 'Done for today'
    : punchedIn
      ? `Punched in at ${fmtTime(att.punchIn?.time)}`
      : 'Not punched in yet';

  const statusValue = punchedOut ? 'Done' : punchedIn ? 'Active' : '—';
  const statusColor = punchedOut
    ? theme.colors.primary
    : punchedIn
      ? theme.colors.success
      : theme.colors.textMuted;

  const tiles = isAdminOrHr ? [...HR_EXTRA, ...TILES] : TILES;
  const leaveCardW = screenW - 48 - 16;

  const leaveCards: { code: string; taken: number; total: number }[] = [];
  if (balanceData?.byType) {
    for (const [code, taken] of Object.entries(balanceData.byType)) {
      leaveCards.push({ code, taken: taken as number, total: balanceData.totalAccrued });
    }
  }
  if (leaveCards.length === 0 && balanceData) {
    leaveCards.push({
      code: 'ALL',
      taken: balanceData.totalTaken,
      total: balanceData.totalAccrued,
    });
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 16, paddingBottom: tabBarHeight + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <View>
              <Text style={styles.greeting}>{greeting()}</Text>
              <Text style={styles.name}>{firstName}.</Text>
            </View>
          </View>
          <View style={styles.headerRight}>
            <RoleBadge label="EMP" active />
            {isAdminOrHr && <RoleBadge label="HR" active />}
            <BellIcon count={unread} />
          </View>
        </View>

        {/* ── Punch Card ── */}
        <Pressable
          onPress={() => {
            if (!punchedIn) setPunchMode('punch-in');
            else if (!punchedOut) setPunchMode('punch-out');
          }}
          disabled={punchedOut}
        >
          <LinearGradient
            colors={['#5B5BF5', '#7C3AED']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.punchCard}
          >
            <View style={styles.punchStatusRow}>
              <View
                style={[
                  styles.punchDot,
                  { backgroundColor: punchedOut ? '#94A3B8' : '#4ADE80' },
                ]}
              />
              <Text style={styles.punchStatusText}>{punchStatus}</Text>
            </View>
            <Text style={styles.punchClock}>{fmtClock(now)}</Text>
            <Text style={styles.punchDate}>{fmtDate(now)}</Text>
            {!punchedOut && (
              <View style={styles.punchCta}>
                <Icon name="target" size={18} color="#5B5BF5" />
                <Text style={styles.punchCtaText}>
                  {punchedIn ? 'Punch out now' : 'Punch in now'}
                </Text>
                <Icon name="arrowRight" size={16} color="#5B5BF5" />
              </View>
            )}
          </LinearGradient>
        </Pressable>

        {/* ── Today Stats ── */}
        <View style={styles.statsCard}>
          <TodayStat label="HOURS" value={fmtHours(totalMinutes)} />
          <View style={styles.statDivider} />
          <TodayStat label="STATUS" value={statusValue} color={statusColor} />
          <View style={styles.statDivider} />
          <TodayStat label="LATE" value={String(att.lateCount ?? 0)} />
        </View>

        {/* ── Quick Actions ── */}
        <View style={styles.sectionRow}>
          <SectionHeader paddingHorizontal={false}>Quick Actions</SectionHeader>
          <Pressable onPress={() => router.push('/profile')}>
            <Text style={styles.seeAll}>See all</Text>
          </Pressable>
        </View>
        <View style={styles.tilesGrid}>
          {tiles.map((t) => (
            <QuickAction key={t.href} tile={t} />
          ))}
        </View>

        {/* ── Leave Balance ── */}
        {leaveCards.length > 0 && (
          <>
            <SectionHeader paddingHorizontal={false}>Leave Balance</SectionHeader>
            <FlatList
              horizontal
              data={leaveCards}
              keyExtractor={(item) => item.code}
              showsHorizontalScrollIndicator={false}
              snapToInterval={leaveCardW + 12}
              decelerationRate="fast"
              contentContainerStyle={{ gap: 12 }}
              renderItem={({ item }) => (
                <LeaveCard
                  code={item.code}
                  taken={item.taken}
                  total={item.total}
                  width={leaveCardW}
                />
              )}
            />
          </>
        )}

        {/* ── Recent Activity ── */}
        {activity.length > 0 && (
          <>
            <SectionHeader paddingHorizontal={false}>Recent Activity</SectionHeader>
            {activity.map((item) => (
              <ActivityItem key={item._id} item={item} />
            ))}
          </>
        )}

      </ScrollView>

      {/* ── Punch Flow Modal ── */}
      {punchMode && (
        <PunchFlow
          open
          mode={punchMode}
          employeeId={employeeId ? String(employeeId) : undefined}
          onClose={() => setPunchMode(null)}
          onSuccess={() => {
            setPunchMode(null);
            refresh();
          }}
        />
      )}
    </>
  );
}

// ─── styles ────────────────────────────────────────────────────────────

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },
  scrollContent: {
    paddingHorizontal: theme.spacing.xl,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.lg,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F97316',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: theme.typography.size.md,
    fontWeight: '700',
  },
  greeting: {
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
  },
  name: {
    fontSize: theme.typography.size.xl,
    fontWeight: '700',
    color: theme.colors.text,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  roleBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.bgAlt,
  },
  roleBadgeActive: {
    backgroundColor: theme.colors.primary,
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textMuted,
    letterSpacing: 0.5,
  },
  roleBadgeTextActive: {
    color: theme.colors.onPrimary,
  },

  // Punch card
  punchCard: {
    borderRadius: theme.radii.xl,
    padding: theme.spacing.xl,
    marginBottom: theme.spacing.lg,
    overflow: 'hidden',
  },
  punchStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  punchDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  punchStatusText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: theme.typography.size.sm,
  },
  punchClock: {
    color: '#FFFFFF',
    fontSize: 48,
    fontWeight: '700',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  punchDate: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: theme.typography.size.md,
    marginBottom: theme.spacing.lg,
  },
  punchCta: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: theme.spacing.sm,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radii.pill,
  },
  punchCtaText: {
    color: '#5B5BF5',
    fontSize: theme.typography.size.md,
    fontWeight: '600',
  },

  // Today stats
  statsCard: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: theme.spacing.lg,
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.xl,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: theme.colors.textMuted,
    letterSpacing: 0.8,
  },
  statValue: {
    fontSize: theme.typography.size.xl,
    fontWeight: '700',
    color: theme.colors.text,
    fontVariant: ['tabular-nums'],
  },
  statDivider: {
    width: 1,
    backgroundColor: theme.colors.border,
  },

  // Quick actions
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seeAll: {
    fontSize: theme.typography.size.md,
    color: theme.colors.primary,
    fontWeight: '600',
  },
  tilesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: theme.spacing.md,
  },
  quickTile: {
    width: '25%',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.md,
  },
  quickTilePressed: {
    opacity: theme.opacity.pressed,
  },
  quickIcon: {
    width: 48,
    height: 48,
    borderRadius: theme.radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
  },
  quickLabel: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.text,
    fontWeight: '500',
    textAlign: 'center',
  },

  // Leave balance cards
  leaveCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
  },
  leaveCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  leaveCardYear: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textMuted,
    fontWeight: '500',
    letterSpacing: 0.3,
  },
  applyBtn: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.pill,
  },
  applyBtnText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.size.sm,
    fontWeight: '700',
  },
  leaveCardBody: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: theme.spacing.md,
  },
  leaveBalance: {
    fontSize: theme.typography.size['3xl'],
    fontWeight: '800',
    color: theme.colors.text,
    fontVariant: ['tabular-nums'],
  },
  leaveSuffix: {
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
    fontWeight: '500',
  },
  leaveBar: {
    height: 6,
    backgroundColor: theme.colors.bgAlt,
    borderRadius: 3,
    marginBottom: theme.spacing.md,
    overflow: 'hidden',
  },
  leaveBarFill: {
    height: 6,
    backgroundColor: theme.colors.primary,
    borderRadius: 3,
  },
  leaveFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  leaveFooterText: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textMuted,
  },

  // Recent activity
  activityRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityContent: {
    flex: 1,
    gap: 2,
  },
  activityTitle: {
    fontSize: theme.typography.size.md,
    fontWeight: '600',
    color: theme.colors.text,
  },
  activitySub: {
    fontSize: theme.typography.size.base,
    color: theme.colors.textMuted,
    lineHeight: 18,
  },
  activityTime: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textSoft,
    fontVariant: ['tabular-nums'],
  },

  // Bell
  bell: {
    paddingHorizontal: 4,
    marginLeft: theme.spacing.xs,
  },
  bellBadge: {
    position: 'absolute',
    top: -2,
    right: -4,
    backgroundColor: theme.colors.danger,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bellBadgeText: {
    color: theme.colors.onPrimary,
    fontSize: 10,
    fontWeight: '700',
  },
}));
