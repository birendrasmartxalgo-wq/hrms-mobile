import { api } from '../api/client';

export interface AppNotification {
  _id: string;
  title?: string;
  message: string;
  type?: string;
  read?: boolean;
  createdAt: string;
  link?: string;
}

export async function fetchNotifications(): Promise<AppNotification[]> {
  const { data, error } = await api.get<{ data: RawNotification[] }>('/notifications/');
  if (error || !data) return [];
  const items: RawNotification[] = (data as { data: RawNotification[] }).data ?? [];
  return items.map((n) => ({
    ...n,
    message: n.message ?? n.body ?? '',
  }));
}

type RawNotification = AppNotification & { body?: string };

export async function markRead(id: string): Promise<void> {
  await api.patch(`/notifications/${id}/read`);
}

export async function markAllRead(): Promise<void> {
  await api.patch('/notifications/read-all');
}

export async function dismissNotification(id: string): Promise<void> {
  await api.delete(`/notifications/${id}`);
}

export async function unreadCount(): Promise<number> {
  const list = await fetchNotifications();
  return list.filter((n) => !n.read).length;
}
