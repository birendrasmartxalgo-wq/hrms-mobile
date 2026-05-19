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
  const res = await authedFetch('/profile/me', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, body };
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: boolean; body: any }> {
  const res = await authedFetch('/profile/change-password', {
    method: 'PUT',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, body };
}

export async function uploadAvatar(uri: string): Promise<{ ok: boolean; body: any }> {
  const token = await SecureStore.getItemAsync('hrms_token');
  const form = new FormData();
  form.append('file', {
    uri,
    name: 'avatar.jpg',
    type: 'image/jpeg',
  } as any);
  const res = await fetch(`${API_URL}/api/v1/profile/avatar`, {
    method: 'POST',
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: form as any,
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, body };
}
