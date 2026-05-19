import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  Pressable,
  Alert,
  RefreshControl,
} from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { Stack, router } from 'expo-router';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { GlassContainer } from '../src/components/core/GlassContainer';
import {
  dismissNotification,
  fetchNotifications,
  markAllRead,
  markRead,
  type AppNotification,
} from '../src/services/notificationsApi';

export default function NotificationsScreen() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { theme } = useUnistyles();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await fetchNotifications());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      setItems(await fetchNotifications());
    } finally {
      setRefreshing(false);
    }
  }, []);

  const handleTap = async (n: AppNotification) => {
    if (!n.read) {
      await markRead(n._id);
      setItems((cur) => cur.map((x) => (x._id === n._id ? { ...x, read: true } : x)));
    }
  };

  const handleDismiss = (n: AppNotification) => {
    Alert.alert('Dismiss?', n.title || n.message, [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes',
        style: 'destructive',
        onPress: async () => {
          await dismissNotification(n._id);
          setItems((cur) => cur.filter((x) => x._id !== n._id));
        },
      },
    ]);
  };

  const handleMarkAll = async () => {
    await markAllRead();
    setItems((cur) => cur.map((x) => ({ ...x, read: true })));
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Notifications',
          headerLeft: () => (
            <Pressable onPress={() => router.back()} style={styles.headerBtn}>
              <Text style={styles.headerBtnText}>Close</Text>
            </Pressable>
          ),
          headerRight: () =>
            items.some((n) => !n.read) ? (
              <Pressable onPress={handleMarkAll} style={styles.headerBtn}>
                <Text style={styles.headerBtnText}>Mark all read</Text>
              </Pressable>
            ) : null,
        }}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        style={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {loading ? (
          <ActivityIndicator color={theme.colors.primary} style={styles.spinner} />
        ) : items.length === 0 ? (
          <Text style={styles.empty}>You're all caught up.</Text>
        ) : (
          items.map((n) => (
            <Pressable
              key={n._id}
              onPress={() => handleTap(n)}
              onLongPress={() => handleDismiss(n)}
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <GlassContainer style={[styles.card, !n.read && styles.cardUnread]}>
                {!n.read && <View style={styles.unreadDot} />}
                {n.title ? <Text style={styles.title}>{n.title}</Text> : null}
                <Text style={styles.message}>{n.message}</Text>
                <Text style={styles.time}>{new Date(n.createdAt).toLocaleString()}</Text>
              </GlassContainer>
            </Pressable>
          ))
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  scroll: { padding: theme.spacing.lg, gap: theme.spacing.md },
  spinner: { marginTop: theme.spacing.xl },
  pressed: { opacity: 0.85 },
  card: { padding: theme.spacing.lg },
  cardUnread: {
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.primary,
  },
  unreadDot: {
    position: 'absolute',
    top: theme.spacing.lg,
    right: theme.spacing.lg,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.primary,
  },
  title: {
    fontSize: theme.typography.size.lg,
    fontWeight: '600',
    color: theme.colors.text,
    marginBottom: theme.spacing.xs,
    paddingRight: theme.spacing.lg,
  },
  message: {
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
  },
  time: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textSoft,
    marginTop: theme.spacing.sm,
  },
  empty: {
    textAlign: 'center',
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xl,
  },
  headerBtn: {
    marginHorizontal: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xs,
  },
  headerBtnText: {
    color: theme.colors.primary,
    fontSize: theme.typography.size.lg,
    fontWeight: '600',
  },
}));
