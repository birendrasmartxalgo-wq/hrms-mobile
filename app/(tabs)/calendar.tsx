import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { AppBar } from '../../src/components/core/AppBar';
import { Icon } from '../../src/components/core/Icon';
import { mark, measure } from '../../src/perf/markers';
import {
  useMonthlyAttendanceQuery,
  type MonthlyAttendance,
  type MonthlyAttendanceRecord,
} from '../../src/services/calendarApi';
import { useHolidaysQuery, type Holiday } from '../../src/services/holidaysApi';

type DayStatus = 'present' | 'leave' | 'half' | 'absent';

const SUMMARY_KEYS = ['present', 'absent', 'leave', 'half', 'late'] as const;
type SummaryKey = (typeof SUMMARY_KEYS)[number];

function deriveDayMap(monthly: MonthlyAttendance | undefined): Record<number, DayStatus> {
  if (!monthly) return {};
  const map: Record<number, DayStatus> = {};
  for (const r of monthly.records) {
    const d = new Date(r.date).getDate();
    if (r.status === 'present') map[d] = 'present';
    else if (r.status === 'half_day') map[d] = 'half';
    else if (r.status === 'absent') map[d] = 'absent';
    else if (r.status === 'on_leave') map[d] = 'leave';
  }
  for (const lv of monthly.leaveDays) {
    const d = new Date(lv.date).getDate();
    if (!map[d]) map[d] = lv.halfDay ? 'half' : 'leave';
  }
  return map;
}

function deriveRecordMap(
  monthly: MonthlyAttendance | undefined,
): Record<number, MonthlyAttendanceRecord> {
  if (!monthly) return {};
  const map: Record<number, MonthlyAttendanceRecord> = {};
  for (const r of monthly.records) {
    map[new Date(r.date).getDate()] = r;
  }
  return map;
}

function deriveSummary(monthly: MonthlyAttendance | undefined): Record<SummaryKey, number> {
  if (!monthly) return { present: 0, absent: 0, leave: 0, half: 0, late: 0 };
  return {
    present: monthly.summary.present,
    absent: monthly.summary.absent,
    leave: monthly.summary.onLeave,
    half: monthly.summary.halfDay,
    late: monthly.summary.late,
  };
}

const WEEK_HEADERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function dayOfWeek(year: number, month: number, day: number): number {
  return new Date(year, month, day).getDay();
}

function fmtTime(iso?: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function fmtMinutes(mins?: number): string {
  if (!mins || mins < 0) return '0h 00m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export default function CalendarScreen() {
  const { theme } = useUnistyles();
  const today = new Date();
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selected, setSelected] = useState<number>(today.getDate());

  const { data: monthly, isLoading, isFetching, error } = useMonthlyAttendanceQuery({
    year: cursor.year,
    month: cursor.month + 1,
  });

  const dayMap = useMemo(() => deriveDayMap(monthly), [monthly]);
  const recordMap = useMemo(() => deriveRecordMap(monthly), [monthly]);
  const summary = useMemo(() => deriveSummary(monthly), [monthly]);
  const { data: holidays = [] } = useHolidaysQuery({
    year: cursor.year,
    month: cursor.month,
  });

  useEffect(() => { mark('calendar:mount'); }, []);

  useEffect(() => {
    if (monthly) {
      mark('calendar:dataReady');
      const ms = measure('calendar:mount→data', 'calendar:mount', 'calendar:dataReady');
      if (ms !== null) console.log(`[perf] calendar mount → first data: ${ms}ms`);
    }
  }, [monthly]);

  const { dayCount, startOffset } = useMemo(
    () => ({
      dayCount: daysInMonth(cursor.year, cursor.month),
      startOffset: dayOfWeek(cursor.year, cursor.month, 1),
    }),
    [cursor],
  );

  const isCurrentMonth = cursor.year === today.getFullYear() && cursor.month === today.getMonth();
  const todayDate = today.getDate();

  const goPrev = () => {
    setCursor((c) => {
      const m = c.month === 0 ? 11 : c.month - 1;
      const y = c.month === 0 ? c.year - 1 : c.year;
      return { year: y, month: m };
    });
    setSelected(1);
  };
  const goNext = () => {
    setCursor((c) => {
      const m = c.month === 11 ? 0 : c.month + 1;
      const y = c.month === 11 ? c.year + 1 : c.year;
      return { year: y, month: m };
    });
    setSelected(1);
  };

  const selectedRecord = recordMap[selected];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AppBar
        title="Calendar"
        subtitle={`${MONTH_NAMES[cursor.month]} ${cursor.year}`}
        trailing={
          <View style={styles.navRow}>
            <Pressable onPress={goPrev} hitSlop={8} style={styles.navBtn}>
              <Icon name="chevronL" size={16} />
            </Pressable>
            <Pressable onPress={goNext} hitSlop={8} style={styles.navBtn}>
              <Icon name="chevronR" size={16} />
            </Pressable>
          </View>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{(error as Error).message}</Text>
          </View>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {SUMMARY_KEYS.map((k) => (
            <SummaryChip key={k} accent={k} label={capitalize(k)} value={summary[k]} />
          ))}
        </ScrollView>

        <View style={styles.gridCardWrap}>
          <View style={styles.gridCard}>
            {isLoading || isFetching ? (
              <View style={styles.loadingOverlay}>
                <ActivityIndicator size="small" />
              </View>
            ) : null}
            <View style={styles.gridRow}>
              {WEEK_HEADERS.map((d, i) => (
                <View key={i} style={styles.gridCell}>
                  <Text style={styles.weekHead}>{d}</Text>
                </View>
              ))}
            </View>
            <View style={styles.gridGrid}>
              {Array.from({ length: startOffset }).map((_, i) => (
                <View key={`b${i}`} style={styles.dayCell} />
              ))}
              {Array.from({ length: dayCount }, (_, i) => i + 1).map((d) => {
                const status = dayMap[d];
                const isSelected = selected === d;
                const isToday = isCurrentMonth && d === todayDate;
                return (
                  <DayButton
                    key={d}
                    day={d}
                    status={status}
                    isSelected={isSelected}
                    isToday={isToday}
                    onPress={() => setSelected(d)}
                  />
                );
              })}
            </View>
          </View>
        </View>

        <View style={styles.legendRow}>
          {(
            [
              [theme.colors.success, 'Present'],
              [theme.colors.primary600, 'Leave'],
              [theme.colors.warn, 'Half'],
              [theme.colors.danger, 'Absent'],
            ] as const
          ).map(([c, l]) => (
            <View key={l} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: c }]} />
              <Text style={styles.legendText}>{l}</Text>
            </View>
          ))}
        </View>

        <SectionLabel>
          Selected · {MONTH_SHORT[cursor.month]} {selected}
        </SectionLabel>
        <View style={styles.sectionPad}>
          <SelectedDayCard
            year={cursor.year}
            month={cursor.month}
            day={selected}
            isToday={isCurrentMonth && selected === todayDate}
            record={selectedRecord}
            status={dayMap[selected]}
          />
        </View>

        <SectionLabel>Holidays this month</SectionLabel>
        <View style={styles.sectionPad}>
          <HolidaysCard month={cursor.month} holidays={holidays} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function SummaryChip({
  accent,
  label,
  value,
}: {
  accent: SummaryKey;
  label: string;
  value: number;
}) {
  chipStyles.useVariants({ accent });
  return (
    <View style={chipStyles.chip}>
      <View style={chipStyles.dot} />
      <Text style={chipStyles.label}>{label}</Text>
      <Text style={chipStyles.value}>{value}</Text>
    </View>
  );
}

function DayButton({
  day,
  status,
  isSelected,
  isToday,
  onPress,
}: {
  day: number;
  status?: DayStatus;
  isSelected: boolean;
  isToday: boolean;
  onPress: () => void;
}) {
  dayStyles.useVariants({
    status: status ?? 'none',
    selected: isSelected,
    today: isToday && !isSelected,
  });
  return (
    <Pressable onPress={onPress} style={dayStyles.cell}>
      <View style={dayStyles.bubble}>
        <Text style={dayStyles.label}>{day}</Text>
      </View>
    </Pressable>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.sectionLabelWrap}>
      <Text style={styles.sectionLabel}>{children}</Text>
    </View>
  );
}

const STATUS_LABELS: Record<string, string> = {
  present: 'Present',
  half_day: 'Half Day',
  absent: 'Absent',
  on_leave: 'On Leave',
  work_from_home: 'WFH',
  holiday: 'Holiday',
  weekend: 'Weekend',
};

function SelectedDayCard({
  year,
  month,
  day,
  isToday,
  record,
  status,
}: {
  year: number;
  month: number;
  day: number;
  isToday: boolean;
  record?: MonthlyAttendanceRecord;
  status?: DayStatus;
}) {
  const { theme } = useUnistyles();
  const weekday = new Date(year, month, day).toLocaleDateString('en-IN', { weekday: 'short' });
  const fullWeekday = new Date(year, month, day).toLocaleDateString('en-IN', { weekday: 'long' });

  const punchIn = fmtTime(record?.punchIn?.time);
  const punchOut = fmtTime(record?.punchOut?.time);
  const totalHrs = fmtMinutes(record?.netWorkingMinutes);
  const statusLabel = record ? (STATUS_LABELS[record.status] || record.status) : undefined;

  const statusColors: Record<string, { fg: string; bg: string }> = {
    present: { fg: theme.colors.success, bg: theme.colors.success50 },
    half: { fg: theme.colors.warn, bg: theme.colors.warn50 },
    leave: { fg: theme.colors.primary600, bg: theme.colors.primary50 },
    absent: { fg: theme.colors.danger, bg: theme.colors.danger50 },
  };
  const sc = status ? statusColors[status] : undefined;

  return (
    <View style={styles.dayCard}>
      <View style={styles.dayCardHeader}>
        <View style={styles.dayBadge}>
          <Text style={styles.dayBadgeWeek}>{weekday.toUpperCase()}</Text>
          <Text style={styles.dayBadgeNum}>{day}</Text>
        </View>
        <View style={styles.dayCardMeta}>
          <Text style={styles.dayCardTitle}>{isToday ? 'Today' : fullWeekday}</Text>
          {statusLabel ? (
            <View style={[styles.statusPill, sc ? { backgroundColor: sc.bg } : undefined]}>
              <Text style={[styles.statusPillText, sc ? { color: sc.fg } : undefined]}>
                {statusLabel}
              </Text>
            </View>
          ) : null}
        </View>
        {isToday ? (
          <View style={styles.todayPill}>
            <Text style={styles.todayPillText}>Today</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.dayCardDivider} />
      <InfoRow label="Punch-in" value={punchIn} />
      <InfoRow label="Punch-out" value={punchOut} />
      <InfoRow label="Total hours" value={totalHrs} bold />
      {record?.isLate ? (
        <View style={styles.latePill}>
          <Text style={styles.latePillText}>Late arrival</Text>
        </View>
      ) : null}
    </View>
  );
}

function InfoRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoKey}>{label}</Text>
      <Text style={[styles.infoValue, bold && styles.infoValueBold]}>{value}</Text>
    </View>
  );
}

function HolidaysCard({ month, holidays }: { month: number; holidays: Holiday[] }) {
  if (holidays.length === 0) {
    return (
      <View style={styles.dayCard}>
        <Text style={styles.empty}>No holidays this month.</Text>
      </View>
    );
  }
  return (
    <View style={styles.holidaysCard}>
      {holidays.map((h, i) => (
        <Pressable
          key={h.day}
          onPress={() => router.push('/holidays')}
          style={({ pressed }) => [
            styles.holidayRow,
            i < holidays.length - 1 && styles.holidayRowDivider,
            pressed && styles.holidayRowPressed,
          ]}
        >
          <View style={styles.holidayBadge}>
            <Text style={styles.holidayBadgeM}>{MONTH_SHORT[month].toUpperCase()}</Text>
            <Text style={styles.holidayBadgeD}>{h.day}</Text>
          </View>
          <View style={styles.holidayMeta}>
            <Text style={styles.holidayName}>{h.name}</Text>
            <Text style={styles.holidaySub}>{h.weekday} · Public holiday</Text>
          </View>
          <Icon name="chevronR" size={18} />
        </Pressable>
      ))}
    </View>
  );
}

// ─── styles ────────────────────────────────────────────────────────────

const styles = StyleSheet.create((theme) => ({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },
  scroll: {
    paddingBottom: 40,
  },
  navRow: {
    flexDirection: 'row',
    gap: 6,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },

  chipsRow: {
    paddingHorizontal: 16,
    paddingBottom: 4,
    gap: 8,
    flexDirection: 'row',
  },

  gridCardWrap: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  gridCard: {
    padding: 12,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 1,
  },
  errorBanner: {
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 12,
    backgroundColor: theme.colors.danger50,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.danger100,
  },
  errorText: {
    fontSize: 13,
    color: theme.colors.danger,
  },
  gridRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  gridGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridCell: {
    flex: 1,
    alignItems: 'center',
  },
  dayCell: {
    width: '14.2857%',
    aspectRatio: 1,
    padding: 2,
  },
  weekHead: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.textSoft,
  },

  legendRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    gap: 14,
    flexWrap: 'wrap',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 12,
    color: theme.colors.textMuted,
  },

  sectionLabelWrap: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: theme.colors.textMuted,
  },
  sectionPad: {
    paddingHorizontal: 16,
  },

  dayCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  dayCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dayBadge: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: theme.colors.primary100,
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
  },
  dayBadgeWeek: {
    fontSize: 9,
    fontWeight: '700',
    color: theme.colors.primary700,
    letterSpacing: 0.5,
  },
  dayBadgeNum: {
    fontSize: 20,
    fontWeight: '700',
    color: theme.colors.primary700,
  },
  dayCardMeta: {
    flex: 1,
    gap: 4,
  },
  dayCardTitle: {
    fontWeight: '700',
    fontSize: 15,
    color: theme.colors.text,
  },
  statusPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.bgAlt,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  todayPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radii.pill,
    borderWidth: 1,
    borderColor: theme.colors.primary100,
    backgroundColor: theme.colors.primary50,
  },
  todayPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.primary700,
  },
  dayCardDivider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginVertical: 14,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  infoKey: {
    fontSize: 13,
    color: theme.colors.textMuted,
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '500',
    color: theme.colors.text,
    fontVariant: ['tabular-nums'],
  },
  infoValueBold: {
    fontWeight: '700',
  },
  latePill: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.warn50,
    borderWidth: 1,
    borderColor: theme.colors.warn100,
  },
  latePillText: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.warnText,
  },

  holidaysCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  holidayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  holidayRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  holidayRowPressed: {
    opacity: 0.85,
  },
  holidayBadge: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: theme.colors.pink100,
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
  },
  holidayBadgeM: {
    fontSize: 9,
    fontWeight: '700',
    color: theme.colors.pink700,
  },
  holidayBadgeD: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.pink700,
  },
  holidayMeta: {
    flex: 1,
  },
  holidayName: {
    fontWeight: '600',
    fontSize: 14,
    color: theme.colors.text,
  },
  holidaySub: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  empty: {
    fontSize: 13,
    color: theme.colors.textMuted,
    textAlign: 'center',
    paddingVertical: 8,
  },
}));

const chipStyles = StyleSheet.create((theme) => ({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    flexShrink: 0,
    variants: {
      accent: {
        present: {},
        absent: {},
        leave: {},
        half: {},
        late: {},
      },
    },
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    variants: {
      accent: {
        present: { backgroundColor: theme.colors.success },
        absent: { backgroundColor: theme.colors.danger600 },
        leave: { backgroundColor: theme.colors.infoText },
        half: { backgroundColor: theme.colors.warnText },
        late: { backgroundColor: theme.colors.violet },
      },
    },
  },
  label: {
    fontSize: 12,
    color: theme.colors.textMuted,
    variants: { accent: { present: {}, absent: {}, leave: {}, half: {}, late: {} } },
  },
  value: {
    fontWeight: '700',
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    variants: {
      accent: {
        present: { color: theme.colors.success },
        absent: { color: theme.colors.danger600 },
        leave: { color: theme.colors.infoText },
        half: { color: theme.colors.warnText },
        late: { color: theme.colors.violet },
      },
    },
  },
}));

const dayStyles = StyleSheet.create((theme) => ({
  cell: {
    width: '14.2857%',
    aspectRatio: 1,
    padding: 2,
  },
  bubble: {
    flex: 1,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    variants: {
      status: {
        none: { backgroundColor: 'transparent' },
        present: { backgroundColor: theme.colors.success100 },
        leave: { backgroundColor: theme.colors.indigo100 },
        half: { backgroundColor: theme.colors.warn100 },
        absent: { backgroundColor: theme.colors.danger100 },
      },
      selected: {
        true: { backgroundColor: theme.colors.primary },
        false: {},
      },
      today: {
        true: {
          borderWidth: 1.5,
          borderColor: theme.colors.primary,
        },
        false: {},
      },
    },
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: theme.colors.text,
    variants: {
      status: {
        none: {},
        present: { color: theme.colors.success },
        leave: { color: theme.colors.primary600 },
        half: { color: theme.colors.warnText },
        absent: { color: theme.colors.danger600 },
      },
      selected: {
        true: { color: theme.colors.onPrimary, fontWeight: '700' },
        false: {},
      },
      today: {
        true: { color: theme.colors.primary, fontWeight: '700' },
        false: {},
      },
    },
  },
}));
