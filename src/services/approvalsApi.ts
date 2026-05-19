/**
 * Approvals — combined view over three pending queues, each with its own
 * approve / reject endpoint. CLAUDE.md domain rule: only `admin` can
 * approve/reject onboarding (employees). Leaves + repunch are approvable by
 * both admin and hr.
 *
 * Endpoints (apps/api):
 *   GET    /api/v1/leaves/pending
 *   PATCH  /api/v1/leaves/:id/approve
 *   PATCH  /api/v1/leaves/:id/reject               body: { reason }
 *   GET    /api/v1/employees/pending-approvals
 *   PUT    /api/v1/employees/:id/approve           (admin only)
 *   PUT    /api/v1/employees/:id/reject            body: { reason }   (admin only)
 *   GET    /api/v1/attendance/repunch-requests
 *   PATCH  /api/v1/attendance/repunch-requests/:id/approve
 *   PATCH  /api/v1/attendance/repunch-requests/:id/reject  body: { reason }
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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

export type PendingKind = 'leave' | 'onboarding' | 'repunch';

export type PendingItem = {
  id: string;
  kind: PendingKind;
  who: string;
  empId?: string;
  detail: string;
  reason?: string;
  when?: string;
  raw: any;
};

export function pendingKey() {
  return ['approvals', 'pending'] as const;
}

export function decisionsKey(status: 'approved' | 'rejected') {
  return ['approvals', status] as const;
}

async function fetchByStatus(status: 'approved' | 'rejected'): Promise<PendingItem[]> {
  const [leavesRes, empsRes, repunchRes] = await Promise.all([
    authedFetch(`/leaves/all?status=${status}`).catch(() => null),
    authedFetch(`/employees?onboardingStatus=${status}&tab=all&limit=50`).catch(() => null),
    authedFetch(`/attendance/repunch-requests?status=${status}&limit=50`).catch(() => null),
  ]);
  return mergeApprovalSources(leavesRes, empsRes, repunchRes);
}

async function fetchPending(): Promise<PendingItem[]> {
  const [leavesRes, empsRes, repunchRes] = await Promise.all([
    authedFetch('/leaves/pending').catch(() => null),
    authedFetch('/employees/pending-approvals').catch(() => null),
    authedFetch('/attendance/repunch-requests').catch(() => null),
  ]);
  return mergeApprovalSources(leavesRes, empsRes, repunchRes);
}

async function mergeApprovalSources(
  leavesRes: Response | null,
  empsRes: Response | null,
  repunchRes: Response | null,
): Promise<PendingItem[]> {

  const out: PendingItem[] = [];

  if (leavesRes?.ok) {
    const j = await leavesRes.json().catch(() => ({}));
    const items: any[] = j?.data ?? j?.items ?? j ?? [];
    for (const lv of items) {
      const startDate = (lv.startDate || '').slice(0, 10);
      const endDate = (lv.endDate || '').slice(0, 10);
      const empName = lv.employee?.name ?? 'Employee';
      const empId = lv.employee?.empId;
      out.push({
        id: `leave:${lv._id}`,
        kind: 'leave',
        who: empName,
        empId,
        detail:
          startDate && endDate
            ? `${lv.leaveType ?? 'Leave'} · ${startDate}${endDate !== startDate ? ` → ${endDate}` : ''}`
            : (lv.leaveType ?? 'Leave'),
        reason: lv.reason,
        when: lv.createdAt,
        raw: lv,
      });
    }
  }

  if (empsRes?.ok) {
    const j = await empsRes.json().catch(() => ({}));
    const items: any[] = j?.data ?? j?.items ?? j?.employees ?? j ?? [];
    for (const e of items) {
      out.push({
        id: `onboarding:${e._id}`,
        kind: 'onboarding',
        who: e.name ?? 'Employee',
        empId: e.empId,
        detail: 'Onboarding documents ready for review',
        when: e.updatedAt ?? e.createdAt,
        raw: e,
      });
    }
  }

  if (repunchRes?.ok) {
    const j = await repunchRes.json().catch(() => ({}));
    const items: any[] = j?.data ?? j?.items ?? j ?? [];
    for (const r of items) {
      const empName = r.employee?.name ?? 'Employee';
      const empId = r.employee?.empId;
      const date = (r.date || '').slice(0, 10);
      out.push({
        id: `repunch:${r._id}`,
        kind: 'repunch',
        who: empName,
        empId,
        detail: date ? `Re-punch request · ${date}` : 'Re-punch request',
        reason: r.reason,
        when: r.createdAt ?? r.requestedAt,
        raw: r,
      });
    }
  }

  // Newest first.
  out.sort((a, b) => new Date(b.when ?? 0).getTime() - new Date(a.when ?? 0).getTime());
  return out;
}

export function usePendingApprovalsQuery() {
  return useQuery({
    queryKey: pendingKey(),
    queryFn: fetchPending,
    staleTime: 15_000,
  });
}

export function useApprovedDecisionsQuery() {
  return useQuery({
    queryKey: decisionsKey('approved'),
    queryFn: () => fetchByStatus('approved'),
    staleTime: 60_000,
  });
}

export function useRejectedDecisionsQuery() {
  return useQuery({
    queryKey: decisionsKey('rejected'),
    queryFn: () => fetchByStatus('rejected'),
    staleTime: 60_000,
  });
}

export type DecisionInput = { item: PendingItem; reason?: string };

async function approve({ item }: DecisionInput): Promise<{ ok: boolean; message?: string }> {
  const realId = item.id.split(':')[1];
  let res: Response;
  if (item.kind === 'leave') {
    res = await authedFetch(`/leaves/${realId}/approve`, { method: 'PATCH' });
  } else if (item.kind === 'onboarding') {
    res = await authedFetch(`/employees/${realId}/approve`, { method: 'PUT' });
  } else {
    res = await authedFetch(`/attendance/repunch-requests/${realId}/approve`, { method: 'PATCH' });
  }
  if (res.ok) return { ok: true };
  const j = await res.json().catch(() => ({}));
  return { ok: false, message: j?.message ?? `HTTP ${res.status}` };
}

async function reject({ item, reason }: DecisionInput): Promise<{ ok: boolean; message?: string }> {
  const realId = item.id.split(':')[1];
  const body = JSON.stringify({ reason: reason ?? '' });
  let res: Response;
  if (item.kind === 'leave') {
    res = await authedFetch(`/leaves/${realId}/reject`, { method: 'PATCH', body });
  } else if (item.kind === 'onboarding') {
    res = await authedFetch(`/employees/${realId}/reject`, { method: 'PUT', body });
  } else {
    res = await authedFetch(`/attendance/repunch-requests/${realId}/reject`, {
      method: 'PATCH',
      body,
    });
  }
  if (res.ok) return { ok: true };
  const j = await res.json().catch(() => ({}));
  return { ok: false, message: j?.message ?? `HTTP ${res.status}` };
}

export function useApproveMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: approve,
    onMutate: async ({ item }) => {
      await qc.cancelQueries({ queryKey: pendingKey() });
      const prev = qc.getQueryData<PendingItem[]>(pendingKey());
      if (prev) qc.setQueryData(pendingKey(), prev.filter((p) => p.id !== item.id));
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(pendingKey(), ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: pendingKey() });
    },
  });
}

export function useRejectMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: reject,
    onMutate: async ({ item }) => {
      await qc.cancelQueries({ queryKey: pendingKey() });
      const prev = qc.getQueryData<PendingItem[]>(pendingKey());
      if (prev) qc.setQueryData(pendingKey(), prev.filter((p) => p.id !== item.id));
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(pendingKey(), ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: pendingKey() });
    },
  });
}
