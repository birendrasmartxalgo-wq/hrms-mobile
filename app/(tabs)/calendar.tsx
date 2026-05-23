/**
 * Calendar — ported from design_screen/screens-b.jsx:436-591.
 * Phase B: UI only, static stub data. Phase C wires holidays + leaves via TanStack hooks.
 */
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { AppBar } from '../../src/components/core/AppBar';
import { Icon } from '../../src/components/core/Icon';
import { mark, measure } from '../../src/perf/markers';
import {
  useMonthlyAttendanceQuery,
  type MonthlyAttendance,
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

export default function CalendarScreen() {
  const { theme } = useUnistyles();
  const today = new Date();
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selected, setSelected] = useState<number>(today.getDate());

  // API expects 1-indexed month.
  const { data: monthly, isLoading, isFetching, error } = useMonthlyAttendanceQuery({
    year: cursor.year,
    month: cursor.month + 1,
  });

  const dayMap = useMemo(() => deriveDayMap(monthly), [monthly]);
  const summary = useMemo(() => deriveSummary(monthly), [monthly]);
  const { data: holidays = [] } = useHolidaysQuery({
    year: cursor.year,
    month: cursor.month,
  });

  useEffect(() => {
    mark('calendar:mount');
  }, []);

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

  const isCurrentMonth =
    cursor.year === today.getFullYear() && cursor.month === today.getMonth();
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

function SelectedDayCard({
  year,
  month,
  day,
  isToday,
}: {
  year: number;
  month: number;
  day: number;
  isToday: boolean;
}) {
  const weekday = new Date(year, month, day).toLocaleDateString('en-IN', { weekday: 'short' });
  return (
    <View style={styles.dayCard}>
      <View style={styles.dayCardHeader}>
        <View style={styles.dayBadge}>
          <Text style={styles.dayBadgeWeek}>{weekday}</Text>
          <Text style={styles.dayBadgeNum}>{day}</Text>
        </View>
        <View style={styles.dayCardMeta}>
          <Text style={styles.dayCardTitle}>{isToday ? 'Today' : weekday}</Text>
          <Text style={styles.dayCardSub}>Bhubaneswar Office · Engineering</Text>
        </View>
        {isToday ? (
          <View style={styles.todayPill}>
            <Text style={styles.todayPillText}>Today</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.dayCardDivider} />
      <DataRow k="Punch-in" v="—" />
      <DataRow k="Punch-out" v="—" />
      <DataRow k="Total hours" v="0h 00m" />
    </View>
  );
}

function DataRow({ k, v }: { k: string; v: string }) {
  return (
    <View style={styles.dataRow}>
      <Text style={styles.dataKey}>{k}</Text>
      <Text style={styles.dataValue}>{v}</Text>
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
        <View key={h.day} style={[styles.holidayRow, i < holidays.length - 1 && styles.holidayRowDivider]}>
          <View style={styles.holidayBadge}>
            <Text style={styles.holidayBadgeM}>{MONTH_SHORT[month].toUpperCase()}</Text>
            <Text style={styles.holidayBadgeD}>{h.day}</Text>
          </View>
          <View style={styles.holidayMeta}>
            <Text style={styles.holidayName}>{h.name}</Text>
            <Text style={styles.holidaySub}>{h.weekday} · Public holiday</Text>
          </View>
          <Icon name="chevronR" size={18} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },
  scroll: {
    paddingBottom: 32,
  },
  navRow: {
    flexDirection: 'row',
    gap: 6,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadow.s1,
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
    ...theme.shadow.s2,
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
    paddingTop: 16,
    paddingBottom: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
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
    ...theme.shadow.s2,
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
  },
  dayBadgeWeek: {
    fontSize: 9,
    fontWeight: '700',
    color: theme.colors.primary700,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dayBadgeNum: {
    fontSize: 20,
    fontWeight: '700',
    color: theme.colors.primary700,
  },
  dayCardMeta: {
    flex: 1,
  },
  dayCardTitle: {
    fontWeight: '700',
    fontSize: 15,
    color: theme.colors.text,
  },
  dayCardSub: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  todayPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primary100,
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
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  dataKey: {
    fontSize: 13,
    color: theme.colors.textMuted,
  },
  dataValue: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.text,
  },

  holidaysCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    overflow: 'hidden',
    ...theme.shadow.s2,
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
  holidayBadge: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: theme.colors.pink100,
    alignItems: 'center',
    justifyContent: 'center',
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
  },
  empty: {
    fontSize: 13,
    color: theme.colors.textMuted,
    textAlign: 'center',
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
    ...theme.shadow.s1,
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
    compoundVariants: [
      // Selected overrides status background — handled by ordering above.
    ],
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
