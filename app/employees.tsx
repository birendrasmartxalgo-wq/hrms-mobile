/**
 * Employees — HR/admin directory with filters + enrollment shortcut.
 * Ported from design_screen/screens-d.jsx:445.
 *
 * Reuses the same /api/v1/employees endpoint as the Team screen but with
 * employment-status filtering and an Enroll trigger in the header.
 */
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router, Stack } from 'expo-router';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Icon } from '../src/components/core/Icon';
import {
  SearchBar,
  AvatarWithStatus,
  StatusBadge,
  EmptyState,
  Banner,
  ListCard,
} from '../src/components/ui';
import type { BadgeVariant } from '../src/components/ui';
import { statusColor } from '../src/theme/helpers';
import type { AppTheme } from '../src/theme/tokens';
import { useTeamQuery, type TeamMember } from '../src/services/teamApi';

type FilterId = 'all' | 'present' | 'leave' | 'absent';

const FILTERS: { id: FilterId; label: string }[] = [
  { id: 'all', label: 'Total' },
  { id: 'present', label: 'Present' },
  { id: 'leave', label: 'Leave' },
  { id: 'absent', label: 'Absent' },
];

const STATUS_LABEL: Record<string, string> = {
  present: 'Present',
  leave: 'On leave',
  absent: 'Absent',
  unknown: '—',
};

const STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  present: 'success',
  leave: 'warn',
  absent: 'danger',
  unknown: 'muted',
};

export default function EmployeesScreen() {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<FilterId>('all');
  const { data: employees = [], isLoading, error } = useTeamQuery();
  const { theme } = useUnistyles();

  const t = theme as AppTheme;
  const filterTints: Record<FilterId, string> = useMemo(
    () => ({
      all: t.colors.primary,
      present: statusColor('present', t).fg,
      leave: statusColor('leave', t).fg,
      absent: statusColor('absent', t).fg,
    }),
    [t],
  );

  const counts = useMemo(() => {
    const c = { all: employees.length, present: 0, leave: 0, absent: 0 };
    for (const e of employees) {
      if (e.attendanceStatus === 'present') c.present++;
      else if (e.attendanceStatus === 'leave') c.leave++;
      else if (e.attendanceStatus === 'absent') c.absent++;
    }
    return c;
  }, [employees]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return employees.filter((e) => {
      if (filter !== 'all' && e.attendanceStatus !== filter) return false;
      if (needle) {
        return (
          e.name.toLowerCase().includes(needle) ||
          (e.empId ?? '').toLowerCase().includes(needle)
        );
      }
      return true;
    });
  }, [employees, q, filter]);

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Employees',
          headerBackTitle: 'Back',
          headerRight: () => (
            <Pressable
              onPress={() => router.push('/enroll')}
              hitSlop={6}
              style={({ pressed }) => [
                styles.enrollBtn,
                pressed && { opacity: theme.opacity.pressed },
              ]}
            >
              <Icon name="plus" size={16} color={theme.colors.onPrimary} stroke={2.2} />
              <Text style={styles.enrollText}>Enroll</Text>
            </Pressable>
          ),
        }}
      />
      <View style={styles.container}>
        <Text style={styles.subtitle}>{counts.all} total</Text>

        <View style={styles.statRow}>
          {FILTERS.map((f) => {
            const active = filter === f.id;
            const tint = filterTints[f.id];
            return (
              <Pressable
                key={f.id}
                onPress={() => setFilter(f.id)}
                style={[styles.statCard, active && { borderColor: tint, borderWidth: 2 }]}
              >
                <Text style={styles.statLabel}>{f.label}</Text>
                <Text style={[styles.statValue, { color: tint }]}>
                  {counts[f.id]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.searchWrap}>
          <SearchBar placeholder="Search name or ID…" value={q} onChangeText={setQ} />
        </View>

        {isLoading ? (
          <ActivityIndicator style={styles.spinner} />
        ) : error ? (
          <Banner variant="danger" style={styles.bannerMargin}>
            {(error as Error).message}
          </Banner>
        ) : filtered.length === 0 ? (
          <EmptyState icon="users" title="No employees" subtitle="Nothing matches this filter." />
        ) : (
          <ScrollView contentContainerStyle={styles.list}>
            <ListCard>
              {filtered.map((e) => {
                const statusKey = e.attendanceStatus ?? 'unknown';
                return (
                  <Pressable
                    key={e._id}
                    onPress={() =>
                      e.empId
                        ? router.push({
                            pathname: '/salary-config',
                            params: { empId: e.empId, name: e.name },
                          })
                        : undefined
                    }
                    style={({ pressed }) => [
                      styles.row,
                      pressed && { opacity: theme.opacity.pressed },
                    ]}
                  >
                    <AvatarWithStatus name={e.name} size={42} status={statusKey} />
                    <View style={styles.meta}>
                      <Text style={styles.name} numberOfLines={1}>
                        {e.name}
                      </Text>
                      {e.designation ? (
                        <Text style={styles.role} numberOfLines={1}>
                          {e.designation}
                        </Text>
                      ) : null}
                      <Text style={styles.sub}>
                        {e.empId ?? '—'}
                        {typeof e.department === 'object' && e.department?.name
                          ? ` · ${e.department.name}`
                          : ''}
                      </Text>
                    </View>
                    <StatusBadge
                      label={STATUS_LABEL[statusKey] ?? '—'}
                      variant={STATUS_BADGE_VARIANT[statusKey] ?? 'muted'}
                      uppercase={false}
                    />
                  </Pressable>
                );
              })}
            </ListCard>
          </ScrollView>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  subtitle: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.sm,
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
  },
  enrollBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: theme.spacing.sm,
    backgroundColor: theme.colors.primary,
    borderRadius: 12,
    ...theme.shadow.primary,
  },
  enrollText: { color: theme.colors.onPrimary, fontWeight: '600', fontSize: 13 },

  statRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: 10,
    borderWidth: 0,
    borderColor: 'transparent',
    ...theme.shadow.s1,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textMuted,
    textTransform: 'uppercase',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 2,
  },

  searchWrap: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
  },

  spinner: { marginTop: theme.spacing.xl },
  bannerMargin: { margin: theme.spacing.lg },

  list: { padding: theme.spacing.lg, paddingTop: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    padding: theme.spacing.md,
  },
  meta: { flex: 1, minWidth: 0 },
  name: { fontSize: theme.typography.size.lg, fontWeight: '600', color: theme.colors.text },
  role: { fontSize: theme.typography.size.sm, color: theme.colors.textMuted },
  sub: { fontSize: 11, color: theme.colors.textSoft, marginTop: 2 },
}));
