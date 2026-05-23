import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Avatar } from '../../src/components/core/Avatar';
import { Icon } from '../../src/components/core/Icon';
import { SearchBar } from '../../src/components/ui';
import { useAuthStore, getEmployeeId } from '../../src/store/useAuthStore';
import { fetchConversations, type Conversation } from '../../src/services/chatApi';

type ChatFilter = 'all' | 'direct' | 'groups' | 'starred';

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
  if (days === 1) return 'Yest';
  if (days < 7) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}

const FILTERS: { key: ChatFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'direct', label: 'Direct' },
  { key: 'groups', label: 'Groups' },
  { key: 'starred', label: '★ Starred' },
];

export default function ChatScreen() {
  const user = useAuthStore((s) => s.user);
  const myEmpId = getEmployeeId(user);
  const { theme } = useUnistyles();
  const [items, setItems] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ChatFilter>('all');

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

  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const totalUnread = useMemo(() => items.reduce((s, c) => s + (c.unreadCount || 0), 0), [items]);

  const filtered = useMemo(() => {
    let list = items;
    if (filter === 'direct') list = list.filter((c) => c.type !== 'group');
    else if (filter === 'groups') list = list.filter((c) => c.type === 'group');
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter((c) => conversationTitle(c, myEmpId ? String(myEmpId) : undefined).toLowerCase().includes(q));
    }
    return list;
  }, [items, filter, query, myEmpId]);

  return (
    <View style={styles.container}>
      {/* ── Header Info ── */}
      <View style={styles.headerInfo}>
        <View>
          <Text style={styles.headerTitle}>Chat</Text>
          {totalUnread > 0 && (
            <Text style={styles.headerSub}>{totalUnread} unread message{totalUnread > 1 ? 's' : ''}</Text>
          )}
        </View>
      </View>

      {/* ── Search ── */}
      <View style={styles.searchWrap}>
        <SearchBar placeholder="Search conversations..." value={query} onChangeText={setQuery} />
      </View>

      {/* ── Filter Chips ── */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {FILTERS.map((f) => (
          <Pressable
            key={f.key}
            onPress={() => setFilter(f.key)}
            style={[styles.chip, filter === f.key && styles.chipActive]}
          >
            <Text style={[styles.chipText, filter === f.key && styles.chipTextActive]}>
              {f.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* ── Conversation List ── */}
      <ScrollView
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <ActivityIndicator color={theme.colors.primary} style={styles.spinner} />
        ) : filtered.length === 0 ? (
          <Text style={styles.empty}>
            {query ? 'No conversations match your search.' : 'No conversations yet.'}
          </Text>
        ) : (
          filtered.map((c, i) => {
            const title = conversationTitle(c, myEmpId ? String(myEmpId) : undefined);
            const memberCount = c.type === 'group' ? c.participants.length : undefined;
            return (
              <Pressable
                key={c._id}
                onPress={() =>
                  router.push({
                    pathname: '/chat/[id]',
                    params: { id: c._id, title },
                  })
                }
                style={({ pressed }) => [
                  styles.row,
                  pressed && styles.rowPressed,
                  i < filtered.length - 1 && styles.rowBorder,
                ]}
              >
                <View style={styles.avatarWrap}>
                  <Avatar name={title} size={48} />
                  <View style={styles.onlineDot} />
                </View>
                <View style={styles.middle}>
                  <View style={styles.titleRow}>
                    <Text style={styles.title} numberOfLines={1}>
                      {title}
                    </Text>
                    {memberCount ? (
                      <Text style={styles.memberCount}> · {memberCount}</Text>
                    ) : null}
                  </View>
                  <Text style={styles.preview} numberOfLines={1}>
                    {c.lastMessage?.text || '(no messages)'}
                  </Text>
                </View>
                <View style={styles.rightCol}>
                  <Text style={styles.time}>{timeShort(c.lastMessage?.timestamp)}</Text>
                  {c.unreadCount > 0 ? (
                    <View style={styles.unread}>
                      <Text style={styles.unreadText}>{c.unreadCount}</Text>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },

  headerInfo: {
    paddingHorizontal: theme.spacing.xl,
    paddingTop: theme.spacing.sm,
  },
  headerTitle: {
    fontSize: theme.typography.size['2xl'],
    fontWeight: '700',
    color: theme.colors.text,
  },
  headerSub: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textMuted,
    marginTop: 2,
  },

  searchWrap: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
  },

  chipsRow: {
    paddingHorizontal: theme.spacing.lg,
    gap: theme.spacing.sm,
    paddingBottom: theme.spacing.sm,
  },
  chip: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  chipText: {
    fontSize: theme.typography.size.md,
    fontWeight: '600',
    color: theme.colors.text,
  },
  chipTextActive: {
    color: theme.colors.onPrimary,
  },

  list: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
  },
  spinner: { marginTop: theme.spacing.xl },
  empty: {
    textAlign: 'center',
    color: theme.colors.textMuted,
    marginTop: theme.spacing['3xl'],
    fontSize: theme.typography.size.md,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  rowPressed: { opacity: 0.85 },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },

  avatarWrap: {
    position: 'relative',
  },
  onlineDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: theme.colors.success,
    borderWidth: 2,
    borderColor: theme.colors.bg,
  },

  middle: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  title: {
    fontSize: theme.typography.size.lg,
    fontWeight: '600',
    color: theme.colors.text,
    flexShrink: 1,
  },
  memberCount: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textSoft,
  },
  preview: {
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
  },

  rightCol: {
    alignItems: 'flex-end',
    gap: 6,
  },
  time: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textSoft,
  },
  unread: {
    backgroundColor: theme.colors.primary,
    borderRadius: 10,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: {
    color: theme.colors.onPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
}));
