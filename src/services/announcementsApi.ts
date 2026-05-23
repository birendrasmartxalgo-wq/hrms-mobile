import { api } from '../api/client';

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
  const { data, error } = await api.get<{ data: Announcement[] }>('/announcements', {
    query: { limit },
  });
  if (error || !data) return [];
  return (data as { data: Announcement[] }).data ?? [];
}
