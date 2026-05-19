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
  StyleSheet as RNStyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, Stack } from 'expo-router';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Avatar } from '../src/components/core/Avatar';
import { Icon } from '../src/components/core/Icon';
import { useTeamQuery, type TeamMember } from '../src/services/teamApi';

type FilterId = 'all' | 'present' | 'leave' | 'absent';

const FILTERS: { id: FilterId; label: string; tint: string }[] = [
  { id: 'all', label: 'Total', tint: '#5B5BF5' },
  { id: 'present', label: 'Present', tint: '#16A34A' },
  { id: 'leave', label: 'Leave', tint: '#F59E0B' },
  { id: 'absent', label: 'Absent', tint: '#EF4444' },
];

const STATUS_TINT: Record<NonNullable<TeamMember['attendanceStatus']>, { fg: string; bg: string; label: string }> = {
  present: { fg: '#16A34A', bg: '#D1FAE5', label: 'Present' },
  leave: { fg: '#F59E0B', bg: '#FEF3C7', label: 'On leave' },
  absent: { fg: '#EF4444', bg: '#FEE2E2', label: 'Absent' },
  unknown: { fg: '#64748B', bg: '#EEF0F4', label: '—' },
};

export default function EmployeesScreen() {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<FilterId>('all');
  const { data: employees = [], isLoading, error } = useTeamQuery();
  const { theme } = useUnistyles();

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
              style={({ pressed }) => [styles.enrollBtn, pressed && styles.pressed]}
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
            return (
              <Pressable
                key={f.id}
                onPress={() => setFilter(f.id)}
                style={[styles.statCard, active && { borderColor: f.tint, borderWidth: 2 }]}
              >
                <Text style={styles.statLabel}>{f.label}</Text>
                <Text style={[styles.statValue, { color: f.tint }]}>
                  {counts[f.id]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.searchWrap}>
          <Icon name="search" size={18} style={styles.searchIcon} />
          <TextInput
            placeholder="Search name or ID…"
            placeholderTextColor={theme.colors.textSoft}
            value={q}
            onChangeText={setQ}
            style={styles.search}
          />
        </View>

        {isLoading ? (
          <ActivityIndicator style={styles.spinner} />
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{(error as Error).message}</Text>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <Icon name="users" size={40} />
            <Text style={styles.emptyTitle}>No employees</Text>
            <Text style={styles.emptySub}>Nothing matches this filter.</Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.list}>
            <View style={styles.card}>
              {filtered.map((e, i) => {
                const tint = STATUS_TINT[e.attendanceStatus ?? 'unknown'];
                const last = i === filtered.length - 1;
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
                      !last && styles.rowDivider,
                      pressed && styles.rowPressed,
                    ]}
                  >
                    <View style={styles.avatarWrap}>
                      <Avatar name={e.name} size={42} />
                      <View
                        style={[
                          styles.statusDot,
                          { backgroundColor: tint.fg, borderColor: theme.colors.surface },
                        ]}
                      />
                    </View>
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
                    <View style={[styles.statusPill, { backgroundColor: tint.bg }]}>
                      <Text style={[styles.statusPillText, { color: tint.fg }]}>{tint.label}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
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
  pressed: { opacity: 0.85 },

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
    position: 'relative',
  },
  searchIcon: {
    position: 'absolute',
    left: theme.spacing.lg + 14,
    top: theme.spacing.md + 12,
    zIndex: 1,
  },
  search: {
    height: 44,
    paddingHorizontal: theme.spacing.lg,
    paddingLeft: 40,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    fontSize: theme.typography.size.lg,
    color: theme.colors.text,
  },

  spinner: { marginTop: theme.spacing.xl },
  errorBox: {
    margin: theme.spacing.lg,
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.danger50,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.danger100,
  },
  errorText: { fontSize: theme.typography.size.md, color: theme.colors.danger },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xl,
  },
  emptyTitle: { fontWeight: '700', marginTop: 10, color: theme.colors.text },
  emptySub: { fontSize: 13, marginTop: 2, color: theme.colors.textMuted },

  list: { padding: theme.spacing.lg, paddingTop: 0 },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    overflow: 'hidden',
    ...theme.shadow.s2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    padding: theme.spacing.md,
  },
  rowDivider: {
    borderBottomWidth: RNStyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  rowPressed: { opacity: 0.85 },
  avatarWrap: { position: 'relative' },
  statusDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  meta: { flex: 1, minWidth: 0 },
  name: { fontSize: theme.typography.size.lg, fontWeight: '600', color: theme.colors.text },
  role: { fontSize: theme.typography.size.sm, color: theme.colors.textMuted },
  sub: { fontSize: 11, color: theme.colors.textSoft, marginTop: 2 },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radii.pill,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
}));
