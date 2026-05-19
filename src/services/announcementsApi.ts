import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:6000';

async function authedFetch(path: string) {
  const token = await SecureStore.getItemAsync('hrms_token');
  return fetch(`${API_URL}/api/v1${path}`, {
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
}

export type AnnouncementPriority = 'normal' | 'important' | 'urgent';

export interface Announcement {
  _id: string;
  title: string;
  body: string;
  priority?: AnnouncementPriority;
  department?: string;
  createdAt: string;
  createdBy?: { _id: string; name: string };
}

export async function fetchAnnouncements(limit = 50): Promise<Announcement[]> {
  const res = await authedFetch(`/announcements?limit=${limit}`);
  if (!res.ok) return [];
  const json = await res.json();
  return (json.data || []) as Announcement[];
}
