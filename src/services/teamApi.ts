import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

export type AttendanceStatus = 'present' | 'absent' | 'leave' | 'unknown';

export type TeamMember = {
  _id: string;
  empId?: string;
  name: string;
  designation?: string;
  department?: { _id: string; name: string } | string | null;
  phone?: string;
  email?: string;
  avatar?: string;
  attendanceStatus: AttendanceStatus;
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
      const { data, error } = await api.get('/employees', {
        query: {
          search: params.search,
          department: params.department,
        },
      });
      if (error) {
        throw new Error(error.value?.message ?? 'Failed to load team');
      }
      type EmployeesResponse = { employees: any[]; total: number };
      const payload = data as unknown as EmployeesResponse;
      const items = payload?.employees ?? [];
      return items.map(
        (e): TeamMember => ({
          _id: String(e._id),
          empId: e.empId,
          name: e.name ?? 'Unknown',
          designation: e.designation,
          department: e.department,
          phone: e.phone,
          email: e.email ?? e.user?.email,
          avatar: e.avatar ?? e.avatarUrl,
          attendanceStatus: e.attendanceStatus ?? 'unknown',
        }),
      );
    },
    staleTime: 5 * 60_000,
  });
}
