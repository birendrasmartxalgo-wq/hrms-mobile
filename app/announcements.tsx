import { View, Text, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { GlassContainer } from '../src/components/core/GlassContainer';
import { EmptyState, StatusBadge } from '../src/components/ui';
import {
  fetchAnnouncements,
  type Announcement,
} from '../src/services/announcementsApi';

function timeAgo(iso: string): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}

export default function AnnouncementsScreen() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { theme } = useUnistyles();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await fetchAnnouncements());
    } finally {
      setLoading(false);
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      setItems(await fetchAnnouncements());
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {loading ? (
        <ActivityIndicator color={theme.colors.primary} style={styles.spinner} />
      ) : items.length === 0 ? (
        <EmptyState title="No announcements yet." />
      ) : (
        items.map((a) => {
          return (
            <GlassContainer key={a._id} style={styles.card}>
              <View style={styles.headerRow}>
                <StatusBadge
                  label={(a.priority || 'normal').toUpperCase()}
                  variant={a.priority === 'urgent' ? 'danger' : a.priority === 'important' ? 'warn' : 'primary'}
                  uppercase={false}
                />
                <Text style={styles.time}>{timeAgo(a.createdAt)}</Text>
              </View>
              <Text style={styles.title}>{a.title}</Text>
              <Text style={styles.body}>{a.body}</Text>
              {a.createdBy?.name ? (
                <Text style={styles.author}>— {a.createdBy.name}</Text>
              ) : null}
            </GlassContainer>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  scroll: {
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  spinner: { marginTop: theme.spacing.xl },
  card: { padding: theme.spacing.lg },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  time: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textSoft,
  },
  title: {
    fontSize: theme.typography.size.xl,
    fontWeight: '700',
    color: theme.colors.text,
  },
  body: {
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xs,
    lineHeight: 20,
  },
  author: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textSoft,
    marginTop: theme.spacing.sm,
  },
}));
