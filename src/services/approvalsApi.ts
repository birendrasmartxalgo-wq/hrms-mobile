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
import { api, type ApiResult } from '../api/client';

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

const empty: ApiResult<any> = { data: null, error: null };

async function fetchByStatus(status: 'approved' | 'rejected'): Promise<PendingItem[]> {
  const [leavesRes, empsRes, repunchRes] = await Promise.all([
    api.get<any>(`/leaves/all`, { query: { status } }).catch(() => empty),
    api.get<any>('/employees', { query: { onboardingStatus: status, tab: 'all', limit: 50 } }).catch(() => empty),
    api.get<any>('/attendance/repunch-requests', { query: { status, limit: 50 } }).catch(() => empty),
  ]);
  return mergeApprovalSources(leavesRes, empsRes, repunchRes);
}

async function fetchPending(): Promise<PendingItem[]> {
  const [leavesRes, empsRes, repunchRes] = await Promise.all([
    api.get<any>('/leaves/pending').catch(() => empty),
    api.get<any>('/employees/pending-approvals').catch(() => empty),
    api.get<any>('/attendance/repunch-requests').catch(() => empty),
  ]);
  return mergeApprovalSources(leavesRes, empsRes, repunchRes);
}

function mergeApprovalSources(
  leavesRes: ApiResult<any>,
  empsRes: ApiResult<any>,
  repunchRes: ApiResult<any>,
): PendingItem[] {
  const out: PendingItem[] = [];

  if (!leavesRes.error && leavesRes.data) {
    const j = leavesRes.data;
    const items: any[] = j?.data ?? j?.items ?? (Array.isArray(j) ? j : []);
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

  if (!empsRes.error && empsRes.data) {
    const j = empsRes.data;
    const items: any[] = j?.data ?? j?.items ?? j?.employees ?? (Array.isArray(j) ? j : []);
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

  if (!repunchRes.error && repunchRes.data) {
    const j = repunchRes.data;
    const items: any[] = j?.data ?? j?.items ?? (Array.isArray(j) ? j : []);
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
  let result: ApiResult<any>;
  if (item.kind === 'leave') {
    result = await api.patch(`/leaves/${realId}/approve`);
  } else if (item.kind === 'onboarding') {
    result = await api.put(`/employees/${realId}/approve`);
  } else {
    result = await api.patch(`/attendance/repunch-requests/${realId}/approve`);
  }
  if (!result.error) return { ok: true };
  return { ok: false, message: (result.error.value as any)?.message ?? `HTTP ${result.error.status}` };
}

async function reject({ item, reason }: DecisionInput): Promise<{ ok: boolean; message?: string }> {
  const realId = item.id.split(':')[1];
  const body = { reason: reason ?? '' };
  let result: ApiResult<any>;
  if (item.kind === 'leave') {
    result = await api.patch(`/leaves/${realId}/reject`, body);
  } else if (item.kind === 'onboarding') {
    result = await api.put(`/employees/${realId}/reject`, body);
  } else {
    result = await api.patch(`/attendance/repunch-requests/${realId}/reject`, body);
  }
  if (!result.error) return { ok: true };
  return { ok: false, message: (result.error.value as any)?.message ?? `HTTP ${result.error.status}` };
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
