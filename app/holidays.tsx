/**
 * Holidays — yearly list, hero card for the next upcoming day.
 * Ported from design_screen/screens-e.jsx:105-192.
 */
import { useMemo } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { Stack } from 'expo-router';
import { StyleSheet } from 'react-native-unistyles';
import { daysUntil, useHolidaysQuery, type Holiday } from '../src/services/holidaysApi';
import { SectionHeader, ListCard } from '../src/components/ui';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function HolidaysScreen() {
  const { data: holidays = [], isLoading } = useHolidaysQuery();

  const { upcoming, past, hero } = useMemo(() => {
    const annotated = holidays
      .map((h) => ({ ...h, _days: daysUntil(h) }))
      .sort((a, b) => a._days - b._days);
    return {
      upcoming: annotated.filter((h) => h._days >= 0),
      past: annotated.filter((h) => h._days < 0).reverse(),
      hero: annotated.find((h) => h._days >= 0),
    };
  }, [holidays]);

  return (
    <>
      <Stack.Screen options={{ title: 'Holidays', headerBackTitle: 'Back' }} />
      <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
        <Text style={styles.subtitle}>
          {upcoming.length} upcoming · {new Date().getFullYear()}
        </Text>

        {isLoading ? (
          <ActivityIndicator style={styles.spinner} />
        ) : (
          <>
            {hero ? <HeroCard h={hero} /> : null}

            {upcoming.length > 0 ? (
              <>
                <SectionHeader>Upcoming {new Date().getFullYear()}</SectionHeader>
                <View style={styles.sectionPad}>
                  <ListCard>
                    {upcoming.map((h) => (
                      <HolidayRow
                        key={`${h.day}-${h.month}`}
                        h={h}
                      />
                    ))}
                  </ListCard>
                </View>
              </>
            ) : null}

            {past.length > 0 ? (
              <>
                <SectionHeader>Past holidays</SectionHeader>
                <View style={styles.sectionPad}>
                  <ListCard dimmed>
                    {past.map((h) => (
                      <HolidayRow
                        key={`${h.day}-${h.month}`}
                        h={h}
                        past
                      />
                    ))}
                  </ListCard>
                </View>
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </>
  );
}

function HeroCard({ h }: { h: Holiday & { _days: number } }) {
  return (
    <View style={styles.heroWrap}>
      <View style={styles.hero}>
        <View style={styles.heroBlob} />
        <Text style={styles.heroLabel}>Next holiday</Text>
        <View style={styles.heroRow}>
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeMonth}>{MONTH_SHORT[h.month].toUpperCase()}</Text>
            <Text style={styles.heroBadgeDay}>{h.day}</Text>
          </View>
          <View style={styles.heroMeta}>
            <Text style={styles.heroName}>{h.name}</Text>
            <Text style={styles.heroSub}>
              {h.weekday} · in {h._days} day{h._days === 1 ? '' : 's'}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function HolidayRow({
  h,
  past,
}: {
  h: Holiday & { _days: number };
  past?: boolean;
}) {
  return (
    <View style={styles.row}>
      <View style={[styles.dateBadge, past && styles.dateBadgePast]}>
        <Text style={[styles.dateBadgeMonth, past && styles.dateBadgeTextPast]}>
          {MONTH_SHORT[h.month].toUpperCase()}
        </Text>
        <Text style={[styles.dateBadgeDay, past && styles.dateBadgeTextPast]}>{h.day}</Text>
      </View>
      <View style={styles.rowMeta}>
        <Text style={styles.rowName}>{h.name}</Text>
        <Text style={styles.rowSub}>
          {h.weekday} · {h.type}
        </Text>
      </View>
      {!past ? (
        <View style={styles.countPill}>
          <Text style={styles.countPillText}>in {h._days}d</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  scroll: { paddingBottom: theme.spacing.xl },
  subtitle: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.lg,
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
  },
  spinner: { marginTop: theme.spacing.xl },

  heroWrap: { paddingHorizontal: theme.spacing.lg },
  hero: {
    backgroundColor: theme.colors.pink,
    borderRadius: 20,
    padding: 18,
    overflow: 'hidden',
    ...theme.shadow.s3,
    shadowColor: theme.colors.pink,
  },
  heroBlob: {
    position: 'absolute',
    right: -20,
    top: -20,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFFE6',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 8,
  },
  heroBadge: {
    width: 64,
    height: 64,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBadgeMonth: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.onPrimary,
  },
  heroBadgeDay: {
    fontSize: 26,
    fontWeight: '800',
    color: theme.colors.onPrimary,
    letterSpacing: -1,
  },
  heroMeta: { flex: 1 },
  heroName: {
    fontSize: 22,
    fontWeight: '700',
    color: theme.colors.onPrimary,
    letterSpacing: -0.3,
  },
  heroSub: {
    fontSize: 13,
    color: '#FFFFFFE6',
  },

  sectionPad: { paddingHorizontal: theme.spacing.lg },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 14,
  },
  dateBadge: {
    width: 48,
    height: 50,
    borderRadius: 10,
    backgroundColor: theme.colors.pink100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateBadgePast: {
    backgroundColor: theme.colors.bgAlt,
  },
  dateBadgeMonth: {
    fontSize: 9,
    fontWeight: '700',
    color: theme.colors.pink700,
  },
  dateBadgeDay: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.colors.pink700,
  },
  dateBadgeTextPast: {
    color: theme.colors.textMuted,
  },
  rowMeta: { flex: 1, minWidth: 0 },
  rowName: {
    fontSize: theme.typography.size.lg,
    fontWeight: '600',
    color: theme.colors.text,
  },
  rowSub: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  countPill: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.bgAlt,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
}));
