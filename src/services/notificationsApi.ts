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
  const res = await authedFetch('/notifications/');
  if (!res.ok) return [];
  const json = await res.json();
  return (json.data || []) as AppNotification[];
}

export async function markRead(id: string): Promise<void> {
  await authedFetch(`/notifications/${id}/read`, { method: 'PATCH' });
}

export async function markAllRead(): Promise<void> {
  await authedFetch('/notifications/read-all', { method: 'PATCH' });
}

export async function dismissNotification(id: string): Promise<void> {
  await authedFetch(`/notifications/${id}`, { method: 'DELETE' });
}

export async function unreadCount(): Promise<number> {
  const list = await fetchNotifications();
  return list.filter((n) => !n.read).length;
}
