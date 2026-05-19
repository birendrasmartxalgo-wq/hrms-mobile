/**
 * Calendar / monthly attendance hooks.
 *
 * Wraps Eden Treaty calls in TanStack Query hooks. Each feature owns one file
 * exporting query/mutation hooks — this is the "single reusable API directory"
 * pattern (see CLAUDE.md → Mobile app conventions).
 *
 * Endpoints:
 *   GET /api/v1/attendance/monthly?month=&year=
 *     → { records, leaveDays, summary }
 *
 * Holidays endpoint is not yet exposed by apps/api (only consumed internally
 * by attendance/payroll services). Stub the holiday list in the Calendar
 * screen until apps/api/src/modules/config/controller.ts adds GET /holidays.
 */
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

export type MonthlyAttendanceRecord = {
  _id: string;
  date: string;
  status: 'absent' | 'present' | 'half_day' | 'work_from_home' | 'on_leave' | 'holiday' | 'weekend';
  isLate?: boolean;
  punchIn?: { time?: string };
  punchOut?: { time?: string };
  netWorkingMinutes?: number;
};

export type MonthlyLeaveDay = {
  date: string;
  leaveType: string;
  halfDay?: boolean;
  halfDayPeriod?: 'morning' | 'afternoon';
};

export type MonthlySummary = {
  present: number;
  halfDay: number;
  absent: number;
  late: number;
  onLeave: number;
  totalNetMinutes: number;
  totalNetHours: number;
};

export type MonthlyAttendance = {
  records: MonthlyAttendanceRecord[];
  leaveDays: MonthlyLeaveDay[];
  summary: MonthlySummary;
};

export function monthlyAttendanceKey(year: number, month: number) {
  return ['attendance', 'monthly', year, month] as const;
}

export function useMonthlyAttendanceQuery({ year, month }: { year: number; month: number }) {
  return useQuery({
    queryKey: monthlyAttendanceKey(year, month),
    queryFn: async (): Promise<MonthlyAttendance> => {
      const { data, error } = await api.api.v1.attendance.monthly.get({
        query: { month: String(month), year: String(year) },
      });
      if (error) {
        throw new Error((error.value as any)?.message ?? 'Failed to load monthly attendance');
      }
      // Eden's inferred type uses ObjectId/Date; the wire format serializes
      // them to strings. Cast once at the boundary.
      return data as unknown as MonthlyAttendance;
    },
    // Monthly data changes when the user punches in/out today only.
    // Stale-time keeps tab-switches from refetching the same month.
    staleTime: 60_000,
  });
}
