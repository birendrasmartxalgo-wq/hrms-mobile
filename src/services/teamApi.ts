/**
 * Team / employee directory hooks.
 *
 * Endpoints (apps/api/src/modules/employees/controller.ts):
 *   GET /api/v1/employees?search=&department=&status=&page=&limit=
 *     → { items, total, page, limit }  (shape varies — using any-typed access)
 */
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

export type TeamMember = {
  _id: string;
  empId?: string;
  name: string;
  designation?: string;
  department?: { _id: string; name: string } | string | null;
  phone?: string;
  email?: string;
  avatar?: string;
  // Derived status — server may or may not provide today's attendance status.
  attendanceStatus?: 'present' | 'absent' | 'leave' | 'unknown';
};

export type TeamQueryParams = {
  search?: string;
  department?: string;
};

export function teamKey(params: TeamQueryParams) {
  return ['team', params.search ?? '', params.department ?? ''] as const;
}

export function useTeamQuery(params: TeamQueryParams = {}) {
  return useQuery({
    queryKey: teamKey(params),
    queryFn: async (): Promise<TeamMember[]> => {
      const { data, error } = await api.api.v1.employees.get({
        query: {
          search: params.search,
          department: params.department,
        } as any,
      });
      if (error) {
        throw new Error((error.value as any)?.message ?? 'Failed to load team');
      }
      const items: any[] = (data as any)?.employees ?? [];
      return items.map(
        (e): TeamMember => ({
          _id: String(e._id),
          empId: e.empId,
          name: e.name ?? 'Unknown',
          designation: e.designation,
          department: e.department,
          phone: e.phone,
          email: e.email,
          avatar: e.avatar ?? e.avatarUrl,
          attendanceStatus: e.attendanceStatus ?? 'unknown',
        }),
      );
    },
    staleTime: 5 * 60_000,
  });
}
