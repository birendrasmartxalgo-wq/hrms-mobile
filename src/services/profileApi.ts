import { api } from '../api/client';

export interface UpdateProfilePayload {
  name?: string;
  phone?: string;
  emergencyContact?: string;
  address?: string;
  dateOfBirth?: string;
  bloodGroup?: string;
  personalEmail?: string;
  linkedIn?: string;
  bio?: string;
}

export async function updateProfile(
  payload: UpdateProfilePayload,
): Promise<{ ok: boolean; body: any }> {
  const { data, error } = await api.put('/profile/me', payload);
  if (error) return { ok: false, body: error.value };
  return { ok: true, body: data };
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: boolean; body: any }> {
  const { data, error } = await api.put('/profile/change-password', { currentPassword, newPassword });
  if (error) return { ok: false, body: error.value };
  return { ok: true, body: data };
}

export async function uploadAvatar(uri: string): Promise<{ ok: boolean; body: any }> {
  const form = new FormData();
  form.append('file', { uri, name: 'avatar.jpg', type: 'image/jpeg' } as any);
  const { data, error } = await api.post('/profile/avatar', form);
  if (error) return { ok: false, body: error.value };
  return { ok: true, body: data };
}
