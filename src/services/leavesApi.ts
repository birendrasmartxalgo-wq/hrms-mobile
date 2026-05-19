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

export type LeaveType = 'CL' | 'SL' | 'EL' | 'CO' | 'LOP' | 'ML' | 'PL' | 'BL';
export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'withdrawn';

export interface Leave {
  _id: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
  status: LeaveStatus;
  halfDay?: boolean;
  halfDayPeriod?: 'morning' | 'afternoon';
  daysRequested?: number;
}

export async function fetchMyLeaves(): Promise<Leave[]> {
  const res = await authedFetch('/leaves/my');
  if (!res.ok) return [];
  const json = await res.json();
  return (json.data || []) as Leave[];
}

export async function fetchMyBalance(): Promise<Record<string, number> | null> {
  const res = await authedFetch('/leaves/balance');
  if (!res.ok) return null;
  return res.json();
}

export interface ApplyLeavePayload {
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
  halfDay?: boolean;
  halfDayPeriod?: 'morning' | 'afternoon';
}

export async function applyLeave(payload: ApplyLeavePayload): Promise<{ ok: boolean; status: number; body: any }> {
  const res = await authedFetch('/leaves/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, body };
}

export async function cancelLeave(id: string): Promise<{ ok: boolean }> {
  const res = await authedFetch(`/leaves/${id}/cancel`, { method: 'PATCH' });
  return { ok: res.ok };
}

export async function withdrawLeave(id: string): Promise<{ ok: boolean }> {
  const res = await authedFetch(`/leaves/${id}/withdraw`, { method: 'PATCH' });
  return { ok: res.ok };
}

export async function uploadLeaveAttachment(
  leaveId: string,
  uri: string,
  filename = 'attachment.jpg',
  mimeType = 'image/jpeg',
): Promise<{ ok: boolean; body: any }> {
  const token = await SecureStore.getItemAsync('hrms_token');
  const form = new FormData();
  form.append('file', { uri, name: filename, type: mimeType } as any);
  const res = await fetch(`${API_URL}/api/v1/leaves/${leaveId}/attachment`, {
    method: 'POST',
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: form as any,
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, body };
}
