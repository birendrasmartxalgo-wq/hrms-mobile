import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Avatar } from '../../src/components/core/Avatar';
import { useAuthStore } from '../../src/store/useAuthStore';
import { fetchConversations, type Conversation } from '../../src/services/chatApi';

function conversationTitle(c: Conversation, myEmpId: string | undefined): string {
  if (c.type === 'group') return c.name || 'Group';
  const other = c.participants.find((p) => p._id !== myEmpId);
  return other?.name || 'Direct chat';
}

function timeShort(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const days = Math.floor((today.getTime() - d.getTime()) / 86_400_000);
  if (days < 7) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString();
}

export default function ChatScreen() {
  const user = useAuthStore((s) => s.user);
  const myEmpId =
    typeof user?.employee === 'object' ? user?.employee?._id : (user?.employee as any);
  const { theme } = useUnistyles();
  const [items, setItems] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await fetchConversations());
    } finally {
      setLoading(false);
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      setItems(await fetchConversations());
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
      style={styles.container}
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {loading ? (
        <ActivityIndicator color={theme.colors.primary} style={styles.spinner} />
      ) : items.length === 0 ? (
        <Text style={styles.empty}>No conversations yet.</Text>
      ) : (
        items.map((c) => {
          const title = conversationTitle(c, myEmpId);
          return (
            <Pressable
              key={c._id}
              onPress={() =>
                router.push({
                  pathname: '/chat/[id]',
                  params: { id: c._id, title },
                })
              }
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <Avatar name={title} size={44} />
              <View style={styles.middle}>
                <View style={styles.titleRow}>
                  <Text style={styles.title} numberOfLines={1}>
                    {title}
                  </Text>
                  <Text style={styles.time}>{timeShort(c.lastMessage?.timestamp)}</Text>
                </View>
                <View style={styles.subtitleRow}>
                  <Text style={styles.preview} numberOfLines={1}>
                    {c.lastMessage?.sender?.name ? `${c.lastMessage.sender.name}: ` : ''}
                    {c.lastMessage?.text || '(no messages)'}
                  </Text>
                  {c.unreadCount > 0 ? (
                    <View style={styles.unread}>
                      <Text style={styles.unreadText}>{c.unreadCount}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </Pressable>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  scroll: { padding: theme.spacing.lg, gap: theme.spacing.sm },
  spinner: { marginTop: theme.spacing.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.lg,
    padding: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    ...theme.shadow.s1,
  },
  rowPressed: { opacity: 0.85 },
  middle: { flex: 1 },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    flex: 1,
    fontSize: theme.typography.size.lg,
    fontWeight: '600',
    color: theme.colors.text,
  },
  time: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textSoft,
    marginLeft: theme.spacing.sm,
  },
  subtitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  preview: {
    flex: 1,
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
  },
  unread: {
    backgroundColor: theme.colors.primary,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: theme.spacing.sm,
  },
  unreadText: {
    color: theme.colors.onPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  empty: {
    textAlign: 'center',
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xl,
  },
}));
