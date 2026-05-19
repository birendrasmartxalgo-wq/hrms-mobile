/**
 * Team — directory of teammates with search.
 * Ported from design_screen/screens-e.jsx:197-260.
 */
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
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

type AnyTheme = ReturnType<typeof useUnistyles>['theme'];

function statusColor(s: TeamMember['attendanceStatus'], theme: AnyTheme): string {
  switch (s) {
    case 'present':
      return theme.colors.success;
    case 'leave':
      return theme.colors.primary;
    case 'absent':
      return theme.colors.danger;
    default:
      return theme.colors.textSoft;
  }
}

export default function TeamScreen() {
  const [q, setQ] = useState('');
  const { data: team = [], isLoading, error } = useTeamQuery();
  const { theme } = useUnistyles();

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return team;
    return team.filter(
      (m) =>
        m.name.toLowerCase().includes(needle) ||
        (m.designation ?? '').toLowerCase().includes(needle),
    );
  }, [team, q]);

  const presentCount = filtered.filter((m) => m.attendanceStatus === 'present').length;

  return (
    <>
      <Stack.Screen options={{ title: 'My Team', headerBackTitle: 'Back' }} />
      <View style={styles.container}>
        {team.length > 0 ? (
          <Text style={styles.subtitle}>
            {presentCount}/{team.length} present today
          </Text>
        ) : null}

        <View style={styles.searchWrap}>
          <Icon name="search" size={18} style={styles.searchIcon} />
          <TextInput
            placeholder="Search teammates…"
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
          <Text style={styles.empty}>
            {q ? `No matches for "${q}".` : 'No teammates yet.'}
          </Text>
        ) : (
          <ScrollView contentContainerStyle={styles.list}>
            <View style={styles.card}>
              {filtered.map((m, i) => (
                <TeammateRow
                  key={m._id}
                  m={m}
                  isLast={i === filtered.length - 1}
                  theme={theme}
                />
              ))}
            </View>
          </ScrollView>
        )}
      </View>
    </>
  );
}

function TeammateRow({
  m,
  isLast,
  theme,
}: {
  m: TeamMember;
  isLast: boolean;
  theme: AnyTheme;
}) {
  const dot = statusColor(m.attendanceStatus, theme);
  const openChat = () => router.push('/(tabs)/chat');
  const callPhone = () => {
    if (!m.phone) return;
    Linking.openURL(`tel:${m.phone}`).catch(() => undefined);
  };
  return (
    <View style={[styles.row, !isLast && styles.rowDivider]}>
      <View style={styles.avatarWrap}>
        <Avatar name={m.name} size={44} />
        <View
          style={[
            styles.statusDot,
            { backgroundColor: dot, borderColor: theme.colors.surface },
          ]}
        />
      </View>
      <View style={styles.meta}>
        <Text style={styles.name} numberOfLines={1}>
          {m.name}
        </Text>
        {m.designation ? (
          <Text style={styles.role} numberOfLines={1}>
            {m.designation}
          </Text>
        ) : null}
      </View>
      <View style={styles.actions}>
        <Pressable
          onPress={openChat}
          style={({ pressed }) => [
            styles.iconBtn,
            { backgroundColor: theme.colors.primary50 },
            pressed && styles.iconBtnPressed,
          ]}
        >
          <Icon name="chat" size={16} color={theme.colors.primary} />
        </Pressable>
        {m.phone ? (
          <Pressable
            onPress={callPhone}
            style={({ pressed }) => [
              styles.iconBtn,
              { backgroundColor: theme.colors.success50 },
              pressed && styles.iconBtnPressed,
            ]}
          >
            <Icon name="phone" size={16} color={theme.colors.success} />
          </Pressable>
        ) : null}
      </View>
    </View>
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
  empty: {
    textAlign: 'center',
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xl,
    paddingHorizontal: theme.spacing.lg,
  },
  errorBox: {
    margin: theme.spacing.lg,
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.danger50,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.danger100,
  },
  errorText: {
    fontSize: theme.typography.size.md,
    color: theme.colors.danger,
  },
  list: {
    padding: theme.spacing.lg,
    paddingTop: 0,
  },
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
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 12,
  },
  rowDivider: {
    borderBottomWidth: RNStyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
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
  name: {
    fontSize: theme.typography.size.lg,
    fontWeight: '600',
    color: theme.colors.text,
  },
  role: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textMuted,
  },
  actions: {
    flexDirection: 'row',
    gap: 6,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnPressed: { opacity: 0.7 },
}));
