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
} from 'react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as SecureStore from 'expo-secure-store';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Icon } from '../../src/components/core/Icon';
import { useAuthStore } from '../../src/store/useAuthStore';
import {
  deleteChatMessage,
  editChatMessage,
  fetchMessages,
  uploadChatImage,
  type ChatMessage,
} from '../../src/services/chatApi';
import { useChatSocket } from '../../src/services/chatSocket';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:6000';

async function presignGetUrl(key: string): Promise<string | null> {
  const token = await SecureStore.getItemAsync('hrms_token');
  try {
    const res = await fetch(`${API_URL}/api/v1/uploads/sign-get`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ key, expiresIn: 900 }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.url || null;
  } catch {
    return null;
  }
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
    borderRadius: 8,
  },
}));

function genTempId(): string {
  return `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function ChatThreadScreen() {
  const params = useLocalSearchParams<{ id: string; title?: string }>();
  const conversationId = params.id as string;
  const title = (params.title as string) || 'Chat';

  const user = useAuthStore((s) => s.user);
  const myEmpId =
    typeof user?.employee === 'object' ? user?.employee?._id : (user?.employee as any);
  const myEmpIdStr = myEmpId ? String(myEmpId) : '';
  const { theme } = useUnistyles();

  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState('');
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const typingTimerRef = useRef<any>(null);
  const listRef = useRef<FlatList<DisplayMessage>>(null);
  const wasReadyRef = useRef(false);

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

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}
    >
      <Stack.Screen
        options={{
          title,
          headerBackTitle: 'Back',
          headerRight: () => (
            <Pressable
              onPress={() =>
                router.push({ pathname: '/chat/group-info', params: { id: conversationId } })
              }
              hitSlop={8}
              style={styles.headerBtn}
            >
              <Icon name="moreV" size={20} />
            </Pressable>
          ),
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
            return (
              <Pressable
                onLongPress={() => handleLongPress(item)}
                style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}
              >
                {!mine && item.senderName ? (
                  <Text style={styles.sender}>{item.senderName}</Text>
                ) : null}
                {item.type === 'image' && item.fileKey && !item.deleted ? (
                  <ImageBubble fileKey={item.fileKey} />
                ) : item.type === 'file' && !item.deleted ? (
                  <View style={styles.fileRow}>
                    <Icon
                      name="paperclip"
                      size={16}
                      color={mine ? theme.colors.onPrimary : theme.colors.text}
                    />
                    <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>
                      {item.fileName || 'Attachment'}
                    </Text>
                  </View>
                ) : (
                  <Text
                    style={[
                      styles.bubbleText,
                      mine && styles.bubbleTextMine,
                      item.deleted && styles.bubbleDeleted,
                    ]}
                  >
                    {item.text}
                  </Text>
                )}
                <Text style={[styles.bubbleTime, mine && styles.bubbleTimeMine]}>
                  {new Date(item.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                  {item.edited ? ' • edited' : ''}
                  {item.pending ? ' • sending…' : ''}
                  {item.failed ? ' • failed' : ''}
                </Text>
              </Pressable>
            );
          }}
        />
      )}

      {typingUsers.length > 0 && (
        <Text style={styles.typing}>
          {typingUsers.length === 1 ? 'typing…' : 'multiple typing…'}
        </Text>
      )}

      <View style={styles.composer}>
        <Pressable
          onPress={handleAttachImage}
          style={styles.attachBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Icon name="paperclip" size={22} />
        </Pressable>
        <TextInput
          value={input}
          onChangeText={onChangeInput}
          placeholder={socket.ready ? 'Message' : 'Connecting…'}
          placeholderTextColor={theme.colors.textSoft}
          style={styles.composerInput}
          editable={socket.ready}
          multiline
          onSubmitEditing={handleSend}
          blurOnSubmit={false}
        />
        <Pressable
          style={[styles.sendBtn, (!input.trim() || !socket.ready) && styles.sendBtnDisabled]}
          onPress={handleSend}
          disabled={!input.trim() || !socket.ready}
        >
          <Icon name="send" size={18} color={theme.colors.onPrimary} stroke={2} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  spinner: { marginTop: theme.spacing.xl },
  headerBtn: {
    paddingHorizontal: theme.spacing.sm,
  },
  list: {
    padding: theme.spacing.lg,
    gap: theme.spacing.xs,
  },
  bubble: {
    maxWidth: '80%',
    padding: theme.spacing.md,
    borderRadius: theme.radii.lg,
    marginVertical: 2,
  },
  bubbleMine: {
    alignSelf: 'flex-end',
    backgroundColor: theme.colors.primary,
  },
  bubbleTheirs: {
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.surface,
    borderWidth: RNStyleSheet.hairlineWidth,
    borderColor: theme.colors.border,
  },
  sender: {
    fontSize: theme.typography.size.sm,
    fontWeight: '600',
    color: theme.colors.primary,
    marginBottom: 2,
  },
  bubbleText: {
    color: theme.colors.text,
    fontSize: theme.typography.size.lg,
  },
  bubbleTextMine: {
    color: theme.colors.onPrimary,
  },
  bubbleTime: {
    fontSize: 10,
    color: theme.colors.textSoft,
    marginTop: 4,
  },
  bubbleTimeMine: {
    color: theme.colors.onPrimary,
    opacity: 0.7,
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  typing: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xs,
    fontSize: theme.typography.size.sm,
    color: theme.colors.textSoft,
    fontStyle: 'italic',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: theme.spacing.sm,
    gap: theme.spacing.sm,
    borderTopWidth: RNStyleSheet.hairlineWidth,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.bg,
  },
  attachBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleDeleted: {
    fontStyle: 'italic',
    opacity: 0.5,
  },
  composerInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    fontSize: theme.typography.size.lg,
    color: theme.colors.text,
    backgroundColor: theme.colors.surface,
  },
  sendBtn: {
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.primary,
    height: 40,
    minWidth: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.5,
  },
}));
