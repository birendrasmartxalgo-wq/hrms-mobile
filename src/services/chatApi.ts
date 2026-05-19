import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:6000';

async function authedFetch(path: string, init?: RequestInit) {
  const token = await SecureStore.getItemAsync('hrms_token');
  return fetch(`${API_URL}/api/v1${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

export interface ChatParticipant {
  _id: string;
  name: string;
  empId?: string;
  avatar?: string;
}

export interface Conversation {
  _id: string;
  type: 'direct' | 'group';
  name?: string;
  participants: ChatParticipant[];
  lastMessage?: {
    text?: string;
    timestamp?: string;
    sender?: { _id: string; name: string };
  };
  unreadCount: number;
}

export async function fetchConversations(): Promise<Conversation[]> {
  const res = await authedFetch('/chat/');
  if (!res.ok) return [];
  return (await res.json()) as Conversation[];
}

export interface ChatMessage {
  _id: string;
  conversation: string;
  sender: string | { _id: string; name: string; avatar?: string };
  text?: string;
  type?: 'text' | 'image' | 'file';
  file?: { fileName?: string; fileUrl?: string; mimeType?: string };
  createdAt: string;
  updatedAt?: string;
  readBy?: any[];
  replyTo?: any;
}

export async function fetchMessages(
  conversationId: string,
  page = 1,
  limit = 50,
): Promise<{ messages: ChatMessage[]; pagination: { page: number; pages: number; total: number } }> {
  const res = await authedFetch(`/chat/${conversationId}/messages?page=${page}&limit=${limit}`);
  if (!res.ok) return { messages: [], pagination: { page: 1, pages: 0, total: 0 } };
  return (await res.json()) as any;
}

export async function uploadChatImage(
  conversationId: string,
  uri: string,
  filename = 'image.jpg',
): Promise<{ ok: boolean; body: any }> {
  const token = await SecureStore.getItemAsync('hrms_token');
  const form = new FormData();
  form.append('file', { uri, name: filename, type: 'image/jpeg' } as any);
  const res = await fetch(`${API_URL}/api/v1/chat/${conversationId}/upload`, {
    method: 'POST',
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: form as any,
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, body };
}

export async function editChatMessage(
  messageId: string,
  text: string,
): Promise<{ ok: boolean }> {
  const res = await authedFetch(`/chat/messages/${messageId}`, {
    method: 'PUT',
    body: JSON.stringify({ text }),
  });
  return { ok: res.ok };
}

export async function deleteChatMessage(messageId: string): Promise<{ ok: boolean }> {
  const res = await authedFetch(`/chat/messages/${messageId}`, { method: 'DELETE' });
  return { ok: res.ok };
}

