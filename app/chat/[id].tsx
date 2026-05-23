import {
  View,
  Text,
  StyleSheet as RNStyleSheet,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  FlatList,
  ActivityIndicator,
  Image,
  Alert,
  Linking,
} from 'react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Icon } from '../../src/components/core/Icon';
import { Avatar } from '../../src/components/core/Avatar';
import { useAuthStore, getEmployeeId } from '../../src/store/useAuthStore';
import {
  deleteChatMessage,
  editChatMessage,
  fetchMessages,
  uploadChatImage,
  fetchConversations,
  type ChatMessage,
  type Conversation,
} from '../../src/services/chatApi';
import { useChatSocket } from '../../src/services/chatSocket';
import { signDownload } from '../../src/services/presignedUpload';

async function presignGetUrl(key: string): Promise<string | null> {
  return signDownload(key);
}

interface DisplayMessage {
  _id: string;
  text: string;
  senderId: string;
  senderName?: string;
  createdAt: string;
  type?: 'text' | 'image' | 'file';
  fileKey?: string;
  fileName?: string;
  fileSize?: number;
  pending?: boolean;
  failed?: boolean;
  edited?: boolean;
  deleted?: boolean;
}

function senderId(m: ChatMessage): string {
  return typeof m.sender === 'string' ? m.sender : m.sender?._id;
}
function senderName(m: ChatMessage): string | undefined {
  return typeof m.sender === 'object' ? m.sender?.name : undefined;
}

function shape(m: ChatMessage): DisplayMessage {
  return {
    _id: m._id,
    text: m.text || '',
    senderId: senderId(m),
    senderName: senderName(m),
    createdAt: m.createdAt,
    type: m.type as DisplayMessage['type'],
    fileKey: m.file?.fileUrl,
    fileName: m.file?.fileName,
    edited: (m as any).isEdited,
    deleted: (m as any).isDeleted,
  };
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

/** Format a date as "May 5, 2026" */
function formatDateLabel(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

/** Format time as "9:15 AM" */
function formatTime(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

/** Deterministic sender-name color (so each user gets a consistent color) */
const SENDER_COLORS = [
  '#5B5BF5',
  '#14B8A6',
  '#F59E0B',
  '#EF4444',
  '#8B5CF6',
  '#0EA5E9',
  '#16A34A',
  '#EC4899',
  '#F97316',
  '#6366F1',
];

function senderColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return SENDER_COLORS[Math.abs(hash) % SENDER_COLORS.length];
}

/** Rough URL regex for detecting links in message text */
const URL_REGEX = /https?:\/\/[^\s]+/gi;

/** Check if a string contains a URL */
function containsUrl(text: string): boolean {
  return URL_REGEX.test(text);
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function ImageBubble({ fileKey }: { fileKey: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const { theme } = useUnistyles();
  useEffect(() => {
    let cancelled = false;
    presignGetUrl(fileKey).then((u) => {
      if (!cancelled) setUrl(u);
    });
    return () => {
      cancelled = true;
    };
  }, [fileKey]);
  if (!url) return <ActivityIndicator color={theme.colors.primary} />;
  return <Image source={{ uri: url }} style={imageStyles.image} resizeMode="cover" />;
}

const imageStyles = StyleSheet.create(() => ({
  image: {
    width: 200,
    height: 200,
    borderRadius: 12,
  },
}));

/** Renders text with tappable links */
function LinkedText({
  text,
  style,
  linkColor,
}: {
  text: string;
  style: any;
  linkColor: string;
}) {
  const parts = text.split(URL_REGEX);
  const urls = text.match(URL_REGEX) || [];

  if (urls.length === 0) {
    return <Text style={style}>{text}</Text>;
  }

  const elements: React.ReactNode[] = [];
  for (let i = 0; i < parts.length; i++) {
    if (parts[i]) {
      elements.push(
        <Text key={`t-${i}`} style={style}>
          {parts[i]}
        </Text>,
      );
    }
    if (i < urls.length) {
      const url = urls[i];
      elements.push(
        <Text
          key={`u-${i}`}
          style={[style, { color: linkColor, textDecorationLine: 'underline' }]}
          onPress={() => Linking.openURL(url)}
        >
          {url}
        </Text>,
      );
    }
  }

  return <Text>{elements}</Text>;
}

/** File attachment card */
function FileCard({
  fileName,
  fileKey,
  mine,
}: {
  fileName: string;
  fileKey?: string;
  mine: boolean;
}) {
  const { theme } = useUnistyles();

  const handleDownload = async () => {
    if (!fileKey) return;
    const url = await presignGetUrl(fileKey);
    if (url) Linking.openURL(url);
  };

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: mine
          ? 'rgba(255,255,255,0.15)'
          : theme.colors.bg,
        borderRadius: 12,
        padding: 12,
        gap: 10,
        minWidth: 200,
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 10,
          backgroundColor: mine
            ? 'rgba(255,255,255,0.2)'
            : theme.colors.primary50,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon
          name="file"
          size={20}
          color={mine ? theme.colors.onPrimary : theme.colors.primary}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontSize: theme.typography.size.md,
            fontWeight: '500',
            color: mine ? theme.colors.onPrimary : theme.colors.text,
          }}
          numberOfLines={1}
        >
          {fileName}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
          <Text
            style={{
              fontSize: theme.typography.size.xs,
              color: mine
                ? 'rgba(255,255,255,0.7)'
                : theme.colors.textSoft,
            }}
          >
            {/* file size unknown from API, omit or show placeholder */}
          </Text>
          {fileKey && (
            <Text
              onPress={handleDownload}
              style={{
                fontSize: theme.typography.size.sm,
                fontWeight: '600',
                color: mine ? theme.colors.onPrimary : theme.colors.primary,
              }}
            >
              Download
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}

/** Date separator shown between messages of different days */
function DateSeparator({ dateStr }: { dateStr: string }) {
  const { theme } = useUnistyles();
  return (
    <View style={separatorStyles.container}>
      <Text style={separatorStyles.label}>{formatDateLabel(new Date(dateStr))}</Text>
    </View>
  );
}

const separatorStyles = StyleSheet.create((theme) => ({
  container: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  label: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.primary,
    fontWeight: '500',
  },
}));

/* ------------------------------------------------------------------ */
/*  Tag badge for header (EMP / HR etc.)                               */
/* ------------------------------------------------------------------ */
function TagBadge({ label }: { label: string }) {
  const { theme } = useUnistyles();
  return (
    <View
      style={{
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
      }}
    >
      <Text
        style={{
          color: theme.colors.onPrimary,
          fontSize: 10,
          fontWeight: '700',
          letterSpacing: 0.5,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

function genTempId(): string {
  return `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/* ------------------------------------------------------------------ */
/*  Main screen                                                        */
/* ------------------------------------------------------------------ */

export default function ChatThreadScreen() {
  const params = useLocalSearchParams<{ id: string; title?: string }>();
  const conversationId = params.id as string;
  const title = (params.title as string) || 'Chat';

  const user = useAuthStore((s) => s.user);
  const myEmpId = getEmployeeId(user);
  const myEmpIdStr = myEmpId ? String(myEmpId) : '';
  const { theme } = useUnistyles();

  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState('');
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const typingTimerRef = useRef<any>(null);
  const listRef = useRef<FlatList<DisplayMessage>>(null);
  const wasReadyRef = useRef(false);

  /* Fetch conversation metadata for member count */
  useEffect(() => {
    fetchConversations().then((list) => {
      const found = list.find((c) => c._id === conversationId);
      if (found) setConversation(found);
    });
  }, [conversationId]);

  const memberCount = conversation?.participants?.length;
  const isGroup = conversation?.type === 'group';

  const mergeMessages = useCallback((fresh: DisplayMessage[]) => {
    setMessages((cur) => {
      const byId = new Map<string, DisplayMessage>();
      for (const m of cur) byId.set(m._id, m);
      for (const m of fresh) byId.set(m._id, byId.has(m._id) ? { ...byId.get(m._id)!, ...m } : m);
      return Array.from(byId.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    });
  }, []);

  const socket = useChatSocket({
    on: useMemo(
      () => ({
        'message:new': (data: any) => {
          if (!data?.message || data.message.conversation !== conversationId) return;
          setMessages((cur) => {
            if (cur.some((m) => m._id === data.message._id)) return cur;
            return [shape(data.message), ...cur];
          });
        },
        'message:sent': (data: any) => {
          if (!data?.message) return;
          setMessages((cur) => {
            const tempIdx = data.tempId ? cur.findIndex((m) => m._id === data.tempId) : -1;
            if (tempIdx >= 0) {
              const copy = cur.slice();
              copy[tempIdx] = shape(data.message);
              return copy;
            }
            if (cur.some((m) => m._id === data.message._id)) return cur;
            return [shape(data.message), ...cur];
          });
        },
        'message:error': (data: any) => {
          if (!data?.tempId) return;
          setMessages((cur) =>
            cur.map((m) => (m._id === data.tempId ? { ...m, failed: true, pending: false } : m)),
          );
        },
        'typing:start': (data: any) => {
          if (data?.conversationId !== conversationId) return;
          const who = data?.employeeId || data?.employee?.name;
          if (!who || who === myEmpIdStr) return;
          setTypingUsers((cur) => (cur.includes(who) ? cur : [...cur, who]));
        },
        'typing:stop': (data: any) => {
          const who = data?.employeeId || data?.employee?.name;
          if (!who) return;
          setTypingUsers((cur) => cur.filter((u) => u !== who));
        },
      }),
      [conversationId, myEmpIdStr],
    ),
  });

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const res = await fetchMessages(conversationId);
      if (active) {
        setMessages(res.messages.map(shape));
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [conversationId]);

  useEffect(() => {
    if (!socket.ready) {
      wasReadyRef.current = false;
      return;
    }
    socket.joinConversation(conversationId);
    if (!wasReadyRef.current) {
      wasReadyRef.current = true;
      fetchMessages(conversationId).then((res) => {
        mergeMessages(res.messages.map(shape));
      });
    }
    return () => {
      socket.leaveConversation(conversationId);
    };
  }, [socket.ready, conversationId, mergeMessages]);

  const onChangeInput = (text: string) => {
    setInput(text);
    if (!socket.ready) return;
    socket.typingStart(conversationId);
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socket.typingStop(conversationId);
    }, 2000);
  };

  const handleAttachImage = useCallback(async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Photo access is required.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });
    if (result.canceled || !result.assets?.[0]?.uri) return;
    const filename = result.assets[0].fileName || 'image.jpg';
    const { ok, body } = await uploadChatImage(conversationId, result.assets[0].uri, filename);
    if (!ok) {
      Alert.alert('Upload failed', body?.message || 'Could not send image.');
      return;
    }
    if (body?._id) mergeMessages([shape(body)]);
  }, [conversationId, mergeMessages]);

  const handleLongPress = useCallback(
    (m: DisplayMessage) => {
      if (m.senderId !== myEmpIdStr) return;
      if (m.type && m.type !== 'text') return;
      Alert.alert('Message', undefined, [
        {
          text: 'Edit',
          onPress: () => {
            Alert.prompt(
              'Edit message',
              undefined,
              async (newText) => {
                if (!newText || newText.trim() === m.text) return;
                const { ok } = await editChatMessage(m._id, newText.trim());
                if (ok) {
                  setMessages((cur) =>
                    cur.map((x) =>
                      x._id === m._id ? { ...x, text: newText.trim(), edited: true } : x,
                    ),
                  );
                } else {
                  Alert.alert('Edit failed');
                }
              },
              'plain-text',
              m.text,
            );
          },
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const { ok } = await deleteChatMessage(m._id);
            if (ok) {
              setMessages((cur) =>
                cur.map((x) =>
                  x._id === m._id ? { ...x, deleted: true, text: '(deleted)' } : x,
                ),
              );
            } else {
              Alert.alert('Delete failed');
            }
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]);
    },
    [myEmpIdStr],
  );

  const handleSend = useCallback(() => {
    const text = input.trim();
    if (!text) return;
    const tempId = genTempId();
    const optimistic: DisplayMessage = {
      _id: tempId,
      text,
      senderId: myEmpIdStr,
      createdAt: new Date().toISOString(),
      pending: true,
    };
    setMessages((cur) => [optimistic, ...cur]);
    setInput('');
    socket.typingStop(conversationId);
    const sent = socket.sendMessage({ tempId, conversationId, text });
    if (!sent) {
      setMessages((cur) =>
        cur.map((m) => (m._id === tempId ? { ...m, pending: false, failed: true } : m)),
      );
    }
  }, [input, conversationId, myEmpIdStr, socket]);

  /* ---------------------------------------------------------------- */
  /*  Determine which messages need a date separator above them        */
  /* ---------------------------------------------------------------- */
  const dateSeparatorSet = useMemo(() => {
    const set = new Set<string>();
    // messages are sorted newest-first (inverted FlatList), so index 0 is the newest.
    // We walk from oldest to newest. When a new day starts, mark that message id.
    const sorted = [...messages].reverse();
    let lastDate = '';
    for (const m of sorted) {
      const d = new Date(m.createdAt).toDateString();
      if (d !== lastDate) {
        set.add(m._id);
        lastDate = d;
      }
    }
    return set;
  }, [messages]);

  /* ---------------------------------------------------------------- */
  /*  Custom header                                                    */
  /* ---------------------------------------------------------------- */
  const headerLeft = useCallback(
    () => (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Icon name="chevronL" size={24} color={theme.colors.text} />
        </Pressable>
        <Avatar name={title} size={36} />
        <Pressable
          onPress={() =>
            router.push({ pathname: '/chat/group-info', params: { id: conversationId } })
          }
        >
          <Text
            style={{
              fontSize: theme.typography.size.lg,
              fontWeight: '600',
              color: theme.colors.text,
            }}
            numberOfLines={1}
          >
            {title}
          </Text>
          {isGroup && memberCount ? (
            <Text
              style={{
                fontSize: theme.typography.size.xs,
                color: theme.colors.textSoft,
                marginTop: 1,
              }}
            >
              {memberCount} members{' · '}tap for info
            </Text>
          ) : null}
        </Pressable>
      </View>
    ),
    [title, conversationId, isGroup, memberCount, theme],
  );

  const headerRight = useCallback(
    () => (
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {isGroup && (
          <>
            <TagBadge label="EMP" />
            <TagBadge label="HR" />
          </>
        )}
      </View>
    ),
    [isGroup],
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}
    >
      <Stack.Screen
        options={{
          title: '',
          headerBackVisible: false,
          headerLeft,
          headerRight,
          headerShadowVisible: false,
          headerStyle: { backgroundColor: theme.colors.bg },
        }}
      />

      {loading ? (
        <ActivityIndicator color={theme.colors.primary} style={styles.spinner} />
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          inverted
          keyExtractor={(m) => m._id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const mine = item.senderId === myEmpIdStr;
            const showDateSep = dateSeparatorSet.has(item._id);

            return (
              <View>
                {/* Date separator (rendered AFTER the bubble because list is inverted) */}
                {showDateSep && <DateSeparator dateStr={item.createdAt} />}

                <Pressable
                  onLongPress={() => handleLongPress(item)}
                  style={[
                    styles.row,
                    mine ? styles.rowMine : styles.rowTheirs,
                  ]}
                >
                  <View
                    style={[
                      styles.bubble,
                      mine ? styles.bubbleMine : styles.bubbleTheirs,
                    ]}
                  >
                    {/* Sender name for incoming messages in groups */}
                    {!mine && item.senderName ? (
                      <Text
                        style={[
                          styles.sender,
                          { color: senderColor(item.senderName) },
                        ]}
                      >
                        {item.senderName}
                      </Text>
                    ) : null}

                    {/* Message content */}
                    {item.type === 'image' && item.fileKey && !item.deleted ? (
                      <ImageBubble fileKey={item.fileKey} />
                    ) : item.type === 'file' && !item.deleted ? (
                      <FileCard
                        fileName={item.fileName || 'Attachment'}
                        fileKey={item.fileKey}
                        mine={mine}
                      />
                    ) : (
                      <LinkedText
                        text={item.text}
                        style={[
                          styles.bubbleText,
                          mine && styles.bubbleTextMine,
                          item.deleted && styles.bubbleDeleted,
                        ]}
                        linkColor={mine ? '#d4d4ff' : theme.colors.primary}
                      />
                    )}

                    {/* Timestamp + status */}
                    <View style={styles.timeRow}>
                      <Text
                        style={[styles.bubbleTime, mine && styles.bubbleTimeMine]}
                      >
                        {formatTime(item.createdAt)}
                        {item.edited ? ' · edited' : ''}
                        {item.pending ? ' · sending…' : ''}
                        {item.failed ? ' · failed' : ''}
                      </Text>
                      {/* Double check mark for sent outgoing messages */}
                      {mine && !item.pending && !item.failed && (
                        <View style={styles.checkMarks}>
                          <Icon
                            name="check"
                            size={12}
                            color="rgba(255,255,255,0.7)"
                            stroke={2.5}
                          />
                          <Icon
                            name="check"
                            size={12}
                            color="rgba(255,255,255,0.7)"
                            stroke={2.5}
                            style={{ marginLeft: -6 }}
                          />
                        </View>
                      )}
                    </View>
                  </View>
                </Pressable>
              </View>
            );
          }}
        />
      )}

      {/* Typing indicator */}
      {typingUsers.length > 0 && (
        <Text style={styles.typing}>
          {typingUsers.length === 1 ? 'typing…' : 'multiple typing…'}
        </Text>
      )}

      {/* Input bar */}
      <View style={styles.composer}>
        <Pressable
          onPress={handleAttachImage}
          style={styles.attachBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Icon name="paperclip" size={22} color={theme.colors.textSoft} />
        </Pressable>
        <TextInput
          value={input}
          onChangeText={onChangeInput}
          placeholder={socket.ready ? 'Message...' : 'Connecting…'}
          placeholderTextColor={theme.colors.textSoft}
          style={styles.composerInput}
          editable={socket.ready}
          multiline
          onSubmitEditing={handleSend}
          blurOnSubmit={false}
        />
        <Pressable
          style={[
            styles.sendBtn,
            (!input.trim() || !socket.ready) && styles.sendBtnDisabled,
          ]}
          onPress={handleSend}
          disabled={!input.trim() || !socket.ready}
        >
          <Icon name="send" size={18} color={theme.colors.onPrimary} stroke={2} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

/* ------------------------------------------------------------------ */
/*  Styles                                                             */
/* ------------------------------------------------------------------ */

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },
  spinner: {
    marginTop: theme.spacing.xl,
  },
  list: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
  },

  /* Message row alignment */
  row: {
    marginVertical: 3,
  },
  rowMine: {
    alignItems: 'flex-end',
  },
  rowTheirs: {
    alignItems: 'flex-start',
  },

  /* Bubble */
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
    borderRadius: 18,
  },
  bubbleMine: {
    backgroundColor: theme.colors.primary,
    borderBottomRightRadius: 4,
  },
  bubbleTheirs: {
    backgroundColor: theme.colors.surface,
    borderWidth: RNStyleSheet.hairlineWidth,
    borderColor: theme.colors.border,
    borderBottomLeftRadius: 4,
  },

  /* Sender name */
  sender: {
    fontSize: theme.typography.size.sm,
    fontWeight: '600',
    marginBottom: 3,
  },

  /* Text */
  bubbleText: {
    color: theme.colors.text,
    fontSize: theme.typography.size.lg,
    lineHeight: 22,
  },
  bubbleTextMine: {
    color: theme.colors.onPrimary,
  },
  bubbleDeleted: {
    fontStyle: 'italic',
    opacity: 0.5,
  },

  /* Timestamp row */
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
    gap: 4,
  },
  bubbleTime: {
    fontSize: 11,
    color: theme.colors.textSoft,
  },
  bubbleTimeMine: {
    color: 'rgba(255,255,255,0.7)',
  },
  checkMarks: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  /* Typing indicator */
  typing: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xs,
    fontSize: theme.typography.size.sm,
    color: theme.colors.textSoft,
    fontStyle: 'italic',
  },

  /* Composer / input bar */
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.bg,
  },
  attachBtn: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.pill,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: Platform.OS === 'ios' ? 10 : 8,
    fontSize: theme.typography.size.lg,
    color: theme.colors.text,
    backgroundColor: theme.colors.surface,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.5,
  },
}));
