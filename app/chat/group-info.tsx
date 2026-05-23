/**
 * GroupInfo — read-only conversation info screen.
 * Ported from design_screen/screens-e.jsx:351.
 *
 * Members are pulled from the conversation list (no dedicated REST endpoint
 * for a single conversation yet). Action row + shared-content tabs are
 * scaffolded but stubbed — wire them as the backend exposes:
 *   - GET /chat/:id/media (already exists, just not wired here)
 *   - PUT /chat/groups/:id (rename/avatar updates)
 *   - DELETE /chat/groups/:id/members/:empId (leave/remove)
 */
import { useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet as RNStyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Avatar } from '../../src/components/core/Avatar';
import { Icon, type IconName } from '../../src/components/core/Icon';
import { fetchConversations, type Conversation } from '../../src/services/chatApi';
import { useAuthStore, getEmployeeId } from '../../src/store/useAuthStore';

function useConversationQuery(id: string | undefined) {
  return useQuery({
    enabled: !!id,
    queryKey: ['chat', 'conversations'],
    queryFn: fetchConversations,
    select: useCallback(
      (rows: Conversation[]) => rows.find((c) => c._id === id) ?? null,
      [id],
    ),
    staleTime: 30_000,
  });
}

const QUICK_ACTIONS: { icon: IconName; label: string }[] = [
  { icon: 'chat', label: 'Message' },
  { icon: 'phone', label: 'Call' },
  { icon: 'bell', label: 'Mute' },
  { icon: 'search', label: 'Search' },
];

export default function GroupInfoScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = params.id as string | undefined;
  const { data: conversation, isLoading } = useConversationQuery(id);
  const user = useAuthStore((s) => s.user);
  const myEmpId = getEmployeeId(user);
  const { theme } = useUnistyles();

  const title = conversation?.name ?? 'Group';
  const isGroup = conversation?.type === 'group';
  const members = conversation?.participants ?? [];

  const sortedMembers = useMemo(() => {
    return [...members].sort((a, b) => {
      if (a._id === myEmpId) return -1;
      if (b._id === myEmpId) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [members, myEmpId]);

  return (
    <>
      <Stack.Screen options={{ title: 'Group info', headerBackTitle: 'Back' }} />
      <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
        {isLoading ? (
          <ActivityIndicator style={styles.spinner} />
        ) : !conversation ? (
          <Text style={styles.empty}>Conversation not found.</Text>
        ) : (
          <>
            <View style={styles.hero}>
              <Avatar name={title} size={88} />
              <Text style={styles.heroTitle}>{title}</Text>
              <Text style={styles.heroSub}>
                {isGroup
                  ? `Group · ${members.length} member${members.length === 1 ? '' : 's'}`
                  : 'Direct message'}
              </Text>
            </View>

            <View style={styles.actionRow}>
              {QUICK_ACTIONS.map((a) => (
                <Pressable
                  key={a.label}
                  style={({ pressed }) => [
                    styles.actionTile,
                    pressed && styles.actionTilePressed,
                  ]}
                >
                  <Icon name={a.icon} size={20} color={theme.colors.primary} />
                  <Text style={styles.actionLabel}>{a.label}</Text>
                </Pressable>
              ))}
            </View>

            <SectionLabel>
              {sortedMembers.length} member{sortedMembers.length === 1 ? '' : 's'}
            </SectionLabel>
            <View style={styles.sectionPad}>
              <View style={styles.card}>
                {sortedMembers.map((m, i) => {
                  const isMe = m._id === myEmpId;
                  const last = i === sortedMembers.length - 1;
                  return (
                    <View key={m._id} style={[styles.row, !last && styles.rowDivider]}>
                      <Avatar name={m.name} size={40} />
                      <View style={styles.rowMeta}>
                        <Text style={styles.rowName}>{isMe ? 'You' : m.name}</Text>
                        {m.empId ? (
                          <Text style={styles.rowSub}>{m.empId}</Text>
                        ) : null}
                      </View>
                      {isMe ? (
                        <View style={styles.youPill}>
                          <Text style={styles.youPillText}>You</Text>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </View>

            {isGroup ? (
              <View style={styles.dangerWrap}>
                <Pressable
                  style={({ pressed }) => [styles.dangerBtn, pressed && styles.dangerBtnPressed]}
                >
                  <Icon name="logout" size={18} color={theme.colors.warnText} stroke={2.2} />
                  <Text style={styles.dangerText}>Leave group</Text>
                </Pressable>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.sectionLabelWrap}>
      <Text style={styles.sectionLabel}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  scroll: { paddingBottom: theme.spacing.xl },
  spinner: { marginTop: theme.spacing.xl },
  empty: {
    textAlign: 'center',
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xl,
  },

  hero: {
    alignItems: 'center',
    paddingTop: theme.spacing.xl,
    paddingBottom: theme.spacing.lg,
    paddingHorizontal: theme.spacing.lg,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: theme.colors.text,
    marginTop: 12,
  },
  heroSub: {
    fontSize: 13,
    color: theme.colors.textMuted,
    marginTop: 2,
  },

  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
  },
  actionTile: {
    flex: 1,
    paddingVertical: 12,
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  actionTilePressed: { opacity: 0.7 },
  actionLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },

  sectionLabelWrap: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.sm,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: theme.colors.textMuted,
  },
  sectionPad: { paddingHorizontal: theme.spacing.lg },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
  },
  rowDivider: {
    borderBottomWidth: RNStyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  rowMeta: { flex: 1, minWidth: 0 },
  rowName: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.text,
  },
  rowSub: {
    fontSize: 11,
    color: theme.colors.textMuted,
    marginTop: 1,
  },
  youPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primary100,
  },
  youPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.primary700,
  },

  dangerWrap: { padding: theme.spacing.lg },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: theme.colors.warn50,
    borderWidth: 1,
    borderColor: theme.colors.warn100,
  },
  dangerBtnPressed: { opacity: 0.7 },
  dangerText: {
    fontWeight: '600',
    color: theme.colors.warnText,
  },
}));
