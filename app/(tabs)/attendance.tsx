/**
 * Attendance — today's summary, weekly history, and punch flow entry points.
 *
 * The camera, geolocation, presigned upload, and the punch API call live in
 * `src/components/punch/PunchFlow.tsx` (the polished modal). This screen only:
 *   1. shows today's summary (total hours, break, status)
 *   2. shows weekly attendance history (Mon → today)
 *   3. exposes Punch-In / Punch-Out buttons that open the modal
 *   4. surfaces the offline queue + repunch-request banner
 */
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { api } from '../../src/api/client';
import { Icon } from '../../src/components/core/Icon';
import { Banner, SectionHeader } from '../../src/components/ui';
import { PunchFlow, type PunchMode } from '../../src/components/punch/PunchFlow';
import { drainQueue, queuedCount } from '../../src/services/offlineQueue';
import {
  readTodaySnapshot,
  writeTodaySnapshot,
} from '../../src/services/attendanceCache';
import { useAuthStore, getEmployeeId } from '../../src/store/useAuthStore';
import type { MonthlyAttendanceRecord } from '../../src/services/calendarApi';

/* ────────────────────── helpers ────────────────────── */

async function fetchToday(): Promise<any | null> {
  const { data, error } = await api.get('/attendance/today');
  if (error) return null;
  return data;
}

async function fetchRepunchStatus(): Promise<{ status: 'pending' | 'approved' | 'rejected' } | null> {
  const { data, error } = await api.get<{ data: any }>('/attendance/repunch-status');
  if (error || !data) return null;
  return (data as any)?.data || null;
}

async function fetchWeeklyRecords(): Promise<MonthlyAttendanceRecord[]> {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const { data, error } = await api.get('/attendance/monthly', {
    query: { month, year },
  });
  if (error || !data) return [];
  return ((data as any)?.records as MonthlyAttendanceRecord[]) ?? [];
}

function fmtTime(iso?: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fmtHours(minutes?: number): string {
  if (!minutes || minutes < 0) return '0h 00m';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

/** Return Mon..today rows for the current week (ISO week, Mon = start). */
function getThisWeekRecords(records: MonthlyAttendanceRecord[]): MonthlyAttendanceRecord[] {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Compute Monday of the current ISO week
  const dayOfWeek = today.getDay(); // 0=Sun ... 6=Sat
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const monday = new Date(today);
  monday.setDate(today.getDate() - diffToMonday);

  const weekRecords: MonthlyAttendanceRecord[] = [];

  for (const rec of records) {
    const d = new Date(rec.date);
    const recDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    if (recDate >= monday && recDate <= today) {
      weekRecords.push(rec);
    }
  }

  // Sort newest first (today at top)
  weekRecords.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  return weekRecords;
}

const DAY_ABBREVS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

type StatusKey = 'present' | 'absent' | 'leave' | 'late' | 'half' | 'unknown';

function resolveStatusKey(record: MonthlyAttendanceRecord): StatusKey {
  if (record.isLate) return 'late';
  switch (record.status) {
    case 'present':
    case 'work_from_home':
      return 'present';
    case 'absent':
      return 'absent';
    case 'on_leave':
    case 'holiday':
      return 'leave';
    case 'half_day':
      return 'half';
    default:
      return 'unknown';
  }
}

function statusLabel(key: StatusKey): string {
  switch (key) {
    case 'present': return 'present';
    case 'absent':  return 'absent';
    case 'leave':   return 'leave';
    case 'late':    return 'late';
    case 'half':    return 'half day';
    default:        return '—';
  }
}

/* ────────────────────── component ────────────────────── */

export default function AttendanceScreen() {
  const [today, setToday] = useState<any | null>(null);
  const [weekRecords, setWeekRecords] = useState<MonthlyAttendanceRecord[]>([]);
  const [pending, setPending] = useState(0);
  const [repunch, setRepunch] = useState<{ status: 'pending' | 'approved' | 'rejected' } | null>(
    null,
  );
  const [punchMode, setPunchMode] = useState<PunchMode | null>(null);
  const { theme } = useUnistyles();

  const user = useAuthStore((s) => s.user);
  const employeeId = getEmployeeId(user);
  const empIdStr = employeeId ? String(employeeId) : undefined;

  const refreshState = useCallback(async () => {
    const drain = await drainQueue();
    const [fresh, rp, monthly] = await Promise.all([
      fetchToday(),
      fetchRepunchStatus(),
      fetchWeeklyRecords(),
    ]);
    if (fresh) {
      setToday(fresh);
      writeTodaySnapshot(fresh);
    }
    setRepunch(rp);
    setWeekRecords(getThisWeekRecords(monthly));
    setPending(await queuedCount());
    if (drain.replayed > 0) {
      Alert.alert(
        'Synced',
        `${drain.replayed} offline punch${drain.replayed > 1 ? 'es' : ''} synced.`,
      );
    }
  }, []);

  useEffect(() => {
    (async () => {
      const cached = await readTodaySnapshot();
      if (cached) setToday(cached);
      await refreshState();
    })();
  }, [refreshState]);

  useFocusEffect(
    useCallback(() => {
      refreshState();
    }, [refreshState]),
  );

  const att = today?.attendance ?? {};
  const punchedIn = !!att.punchIn?.time;
  const punchedOut = !!att.punchOut?.time;
  const inDisabled = punchedIn && !punchedOut;
  const outDisabled = !punchedIn || punchedOut;

  // Derive today's status label for the summary card
  const todayStatus = useMemo(() => {
    if (!punchedIn) return '—';
    if (att.isLate) return 'Late';
    if (punchedOut) return 'Present';
    return 'At work';
  }, [punchedIn, punchedOut, att.isLate]);

  const todayStatusColor = useMemo(() => {
    if (!punchedIn) return theme.colors.textMuted;
    if (att.isLate) return theme.colors.status.late.fg;
    return theme.colors.status.present.fg;
  }, [punchedIn, att.isLate, theme]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      {/* ── TODAY'S SUMMARY ── */}
      <SectionHeader paddingHorizontal={false}>Today's Summary</SectionHeader>

      <View style={styles.summaryCard}>
        <View style={styles.summaryCol}>
          <View style={styles.summaryLabelRow}>
            <Icon name="clock" size={12} color={theme.colors.textMuted} stroke={2} />
            <Text style={styles.summaryLabel}>TOTAL</Text>
          </View>
          <Text style={styles.summaryValue}>{fmtHours(att.netWorkingMinutes)}</Text>
        </View>

        <View style={styles.summaryDivider} />

        <View style={styles.summaryCol}>
          <Text style={[styles.summaryLabel, { marginLeft: 0 }]}>BREAK</Text>
          <Text style={[styles.summaryValue, { color: theme.colors.success }]}>
            {fmtHours(att.breakMinutes)}
          </Text>
        </View>

        <View style={styles.summaryDivider} />

        <View style={styles.summaryCol}>
          <Text style={[styles.summaryLabel, { marginLeft: 0 }]}>STATUS</Text>
          <Text style={[styles.summaryValue, { color: todayStatusColor }]}>
            {todayStatus}
          </Text>
        </View>
      </View>

      {/* ── BANNERS ── */}
      {pending > 0 ? (
        <Banner variant="info" icon="refresh">
          {pending} action{pending > 1 ? 's' : ''} queued · will sync on reconnect
        </Banner>
      ) : null}

      {repunch?.status === 'pending' ? (
        <Banner variant="warn" icon="clock">Re-punch request pending admin approval</Banner>
      ) : null}
      {repunch?.status === 'approved' ? (
        <Banner variant="success" icon="check">Re-punch approved — you can punch in again</Banner>
      ) : null}
      {repunch?.status === 'rejected' ? (
        <Banner variant="danger" icon="x">Re-punch request rejected</Banner>
      ) : null}

      {/* ── THIS WEEK ── */}
      <SectionHeader paddingHorizontal={false}>This Week</SectionHeader>

      <View style={styles.weekCard}>
        {weekRecords.length === 0 ? (
          <Text style={styles.emptyWeek}>No attendance records this week</Text>
        ) : (
          weekRecords.map((rec, idx) => {
            const d = new Date(rec.date);
            const dayAbbr = DAY_ABBREVS[d.getDay()];
            const dateNum = d.getDate();
            const statusKey = resolveStatusKey(rec);
            const statusColors = theme.colors.status[statusKey] ?? theme.colors.status.unknown;
            const hasTime = !!rec.punchIn?.time;
            const isLeaveRow = statusKey === 'leave';
            const isLast = idx === weekRecords.length - 1;

            return (
              <View key={rec._id ?? rec.date}>
                <View style={styles.weekRow}>
                  {/* Day badge */}
                  <View style={styles.dayBadge}>
                    <Text style={styles.dayAbbr}>{dayAbbr}</Text>
                    <Text style={styles.dayNum}>{dateNum}</Text>
                  </View>

                  {/* Middle — hours + time range */}
                  <View style={styles.weekMiddle}>
                    {isLeaveRow ? (
                      <>
                        <Text style={styles.weekHours}>—</Text>
                        <Text style={styles.weekTimeRange}>On leave</Text>
                      </>
                    ) : hasTime ? (
                      <>
                        <Text style={styles.weekHours}>{fmtHours(rec.netWorkingMinutes)}</Text>
                        <Text style={styles.weekTimeRange}>
                          {fmtTime(rec.punchIn?.time)} → {fmtTime(rec.punchOut?.time)}
                        </Text>
                      </>
                    ) : (
                      <>
                        <Text style={styles.weekHours}>—</Text>
                        <Text style={styles.weekTimeRange}>No record</Text>
                      </>
                    )}
                  </View>

                  {/* Status badge */}
                  <Text style={[styles.statusBadge, { color: statusColors.fg }]}>
                    {statusLabel(statusKey)}
                  </Text>
                </View>
                {!isLast && <View style={styles.rowDivider} />}
              </View>
            );
          })
        )}
      </View>

      {/* ── PUNCH ACTIONS ── */}
      <View style={styles.actions}>
        <Pressable
          onPress={() => setPunchMode('punch-in')}
          disabled={inDisabled}
          style={({ pressed }) => [
            styles.actionBtn,
            styles.punchInBtn,
            inDisabled && styles.actionBtnDisabled,
            pressed && !inDisabled && styles.actionBtnPressed,
          ]}
        >
          <Icon name="arrowRight" size={18} color={theme.colors.onPrimary} stroke={2.2} />
          <Text style={styles.punchInText}>Punch In</Text>
        </Pressable>

        <Pressable
          onPress={() => setPunchMode('punch-out')}
          disabled={outDisabled}
          style={({ pressed }) => [
            styles.actionBtn,
            styles.punchOutBtn,
            outDisabled && styles.actionBtnDisabled,
            pressed && !outDisabled && styles.actionBtnPressed,
          ]}
        >
          <Icon name="logout" size={18} color={theme.colors.primary} stroke={2.2} />
          <Text style={styles.punchOutText}>Punch Out</Text>
        </Pressable>
      </View>

      <PunchFlow
        open={!!punchMode}
        mode={punchMode ?? 'punch-in'}
        employeeId={empIdStr}
        onClose={() => setPunchMode(null)}
        onSuccess={refreshState}
      />
    </ScrollView>
  );
}

/* ────────────────────── styles ────────────────────── */

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  scroll: {
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing['3xl'],
    gap: theme.spacing.md,
  },

  /* ── Today's Summary Card ── */
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: theme.spacing.lg,
    paddingHorizontal: theme.spacing.md,
  },
  summaryCol: {
    flex: 1,
    paddingHorizontal: theme.spacing.sm,
  },
  summaryLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: theme.colors.textMuted,
  },
  summaryValue: {
    fontSize: theme.typography.size['2xl'],
    fontWeight: '700',
    color: theme.colors.text,
    marginTop: 6,
    fontVariant: ['tabular-nums'],
  },
  summaryDivider: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: theme.colors.border,
  },

  /* ── This Week Card ── */
  weekCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: theme.spacing.sm,
  },
  emptyWeek: {
    textAlign: 'center',
    color: theme.colors.textMuted,
    fontSize: theme.typography.size.base,
    paddingVertical: theme.spacing.xl,
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
  },
  rowDivider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginHorizontal: theme.spacing.lg,
  },

  /* Day badge */
  dayBadge: {
    width: 44,
    alignItems: 'center',
  },
  dayAbbr: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: theme.colors.textMuted,
  },
  dayNum: {
    fontSize: theme.typography.size.xl,
    fontWeight: '700',
    color: theme.colors.text,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },

  /* Middle section */
  weekMiddle: {
    flex: 1,
    marginLeft: theme.spacing.md,
  },
  weekHours: {
    fontSize: theme.typography.size.lg,
    fontWeight: '700',
    color: theme.colors.text,
    fontVariant: ['tabular-nums'],
  },
  weekTimeRange: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textMuted,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },

  /* Status badge (text-only, right-aligned) */
  statusBadge: {
    fontSize: theme.typography.size.base,
    fontWeight: '600',
    textAlign: 'right',
    minWidth: 60,
  },

  /* ── Punch Actions ── */
  actions: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: theme.radii.md,
  },
  actionBtnDisabled: { opacity: theme.opacity.disabled },
  actionBtnPressed: { opacity: theme.opacity.pressed },
  punchInBtn: {
    backgroundColor: theme.colors.primary,
    ...theme.shadow.primary,
  },
  punchInText: {
    color: theme.colors.onPrimary,
    fontWeight: '700',
    fontSize: 15,
  },
  punchOutBtn: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  punchOutText: {
    color: theme.colors.primary,
    fontWeight: '700',
    fontSize: 15,
  },
}));
