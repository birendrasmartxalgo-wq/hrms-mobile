import { api } from '../api/client';

export type { ChatParticipant, Conversation, ChatMessage } from '../types/chat';
import type { Conversation, ChatMessage } from '../types/chat';

export async function fetchConversations(): Promise<Conversation[]> {
  const { data, error } = await api.get<Conversation[]>('/chat/list');
  if (error || !data) return [];
  if (Array.isArray(data)) return data;
  return (data as { data: Conversation[] }).data ?? [];
}

export async function fetchMessages(
  conversationId: string,
  page = 1,
  limit = 50,
): Promise<{ messages: ChatMessage[]; pagination: { page: number; pages: number; total: number } }> {
  const { data, error } = await api.get<{ messages: ChatMessage[]; pagination: { page: number; pages: number; total: number } }>(
    `/chat/${conversationId}/messages`,
    { query: { page, limit } },
  );
  if (error || !data) return { messages: [], pagination: { page: 1, pages: 0, total: 0 } };
  return data;
}

export async function uploadChatImage(
  conversationId: string,
  uri: string,
  filename = 'image.jpg',
): Promise<{ ok: boolean; body: any }> {
  const form = new FormData();
  form.append('file', { uri, name: filename, type: 'image/jpeg' } as any);
  const { data, error } = await api.post(`/chat/${conversationId}/upload`, form);
  if (error) return { ok: false, body: error.value };
  return { ok: true, body: data };
}

export async function editChatMessage(
  messageId: string,
  text: string,
): Promise<{ ok: boolean }> {
  const { error } = await api.put(`/chat/messages/${messageId}`, { text });
  return { ok: !error };
}

export async function deleteChatMessage(messageId: string): Promise<{ ok: boolean }> {
  const { error } = await api.delete(`/chat/messages/${messageId}`);
  return { ok: !error };
}
