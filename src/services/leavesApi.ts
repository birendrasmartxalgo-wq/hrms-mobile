import { api } from '../api/client';

export type { LeaveType, LeaveStatus, Leave, ApplyLeavePayload } from '../types/leaves';
import type { Leave, ApplyLeavePayload } from '../types/leaves';

export async function fetchMyLeaves(): Promise<Leave[]> {
  const { data, error } = await api.get<{ data: Leave[] }>('/leaves/my');
  if (error || !data) return [];
  return (data as { data: Leave[] }).data ?? [];
}

export interface LeaveBalanceResponse {
  balance: number;
  totalTaken: number;
  totalAccrued: number;
  byType: Record<string, number>;
  year: number;
}

export async function fetchMyBalance(): Promise<Record<string, number> | null> {
  const { data, error } = await api.get<LeaveBalanceResponse>('/leaves/balance');
  if (error || !data) return null;
  const payload = data as LeaveBalanceResponse;
  if (payload.byType && typeof payload.byType === 'object') {
    return payload.byType;
  }
  if (typeof payload.balance === 'object' && payload.balance !== null && !Array.isArray(payload.balance)) {
    return payload.balance as unknown as Record<string, number>;
  }
  return null;
}

export async function fetchLeaveBalance(): Promise<LeaveBalanceResponse | null> {
  const { data, error } = await api.get<LeaveBalanceResponse>('/leaves/balance');
  if (error || !data) return null;
  return data as LeaveBalanceResponse;
}

export async function applyLeave(payload: ApplyLeavePayload): Promise<{ ok: boolean; status: number; body: any }> {
  const { data, error } = await api.post('/leaves/', payload);
  if (error) return { ok: false, status: error.status, body: error.value };
  return { ok: true, status: 200, body: data };
}

export async function cancelLeave(id: string): Promise<{ ok: boolean }> {
  const { error } = await api.patch(`/leaves/${id}/cancel`);
  return { ok: !error };
}

export async function withdrawLeave(id: string): Promise<{ ok: boolean }> {
  const { error } = await api.patch(`/leaves/${id}/withdraw`);
  return { ok: !error };
}

export async function uploadLeaveAttachment(
  leaveId: string,
  uri: string,
  filename = 'attachment.jpg',
  mimeType = 'image/jpeg',
): Promise<{ ok: boolean; body: any }> {
  const form = new FormData();
  form.append('file', { uri, name: filename, type: mimeType } as any);
  const { data, error } = await api.post(`/leaves/${leaveId}/attachment`, form);
  if (error) return { ok: false, body: error.value };
  return { ok: true, body: data };
}
