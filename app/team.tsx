/**
 * Team — directory of teammates with search.
 * Ported from design_screen/screens-e.jsx:197-260.
 */
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router, Stack } from 'expo-router';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Icon } from '../src/components/core/Icon';
import {
  ActionButton,
  AvatarWithStatus,
  Banner,
  EmptyState,
  ListCard,
  SearchBar,
} from '../src/components/ui';
import { statusColor } from '../src/theme/helpers';
import { useTeamQuery, type TeamMember } from '../src/services/teamApi';

type AnyTheme = ReturnType<typeof useUnistyles>['theme'];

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

        <SearchBar
          placeholder="Search teammates…"
          value={q}
          onChangeText={setQ}
          style={styles.searchPad}
        />

        {isLoading ? (
          <ActivityIndicator style={styles.spinner} />
        ) : error ? (
          <Banner variant="danger" style={styles.bannerMargin}>
            {(error as Error).message}
          </Banner>
        ) : filtered.length === 0 ? (
          <EmptyState title={q ? `No matches for "${q}".` : 'No teammates yet.'} />
        ) : (
          <ScrollView contentContainerStyle={styles.list}>
            <ListCard>
              {filtered.map((m) => (
                <TeammateRow
                  key={m._id}
                  m={m}
                  theme={theme}
                />
              ))}
            </ListCard>
          </ScrollView>
        )}
      </View>
    </>
  );
}

function TeammateRow({
  m,
  theme,
}: {
  m: TeamMember;
  theme: AnyTheme;
}) {
  const openChat = () => router.push('/(tabs)/chat');
  const callPhone = () => {
    if (!m.phone) return;
    Linking.openURL(`tel:${m.phone}`).catch(() => undefined);
  };
  return (
    <View style={styles.row}>
      <AvatarWithStatus name={m.name} size={44} status={m.attendanceStatus} />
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
        <ActionButton icon="chat" tint="primary" onPress={openChat} />
        {m.phone ? (
          <ActionButton icon="phone" tint="success" onPress={callPhone} />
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
  searchPad: {
    marginHorizontal: theme.spacing.lg,
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  spinner: { marginTop: theme.spacing.xl },
  bannerMargin: {
    margin: theme.spacing.lg,
  },
  list: {
    padding: theme.spacing.lg,
    paddingTop: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 12,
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
}));
