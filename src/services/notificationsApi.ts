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
  const { data, error } = await api.get<{ data: AppNotification[] }>('/notifications/');
  if (error || !data) return [];
  return ((data as any).data ?? []) as AppNotification[];
}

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
