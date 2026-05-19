/**
 * Holidays hooks. Wraps Eden Treaty calls in TanStack Query.
 *
 * Endpoint: GET /api/v1/config/holidays?year=&month=
 * (added in apps/api/src/modules/config/controller.ts as part of G1)
 *
 * Server pre-extracts day/month/year/weekday so RN doesn't reparse the Date.
 */
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

export type Holiday = {
  _id?: string;
  day: number; // 1-31
  month: number; // 0-11
  year: number;
  name: string;
  weekday: string;
  type: string;
};

function todayYear() {
  return new Date().getFullYear();
}

export function holidaysKey(year: number, month?: number) {
  return month !== undefined
    ? (['holidays', year, month] as const)
    : (['holidays', year] as const);
}

export function useHolidaysQuery({ year, month }: { year?: number; month?: number } = {}) {
  const y = year ?? todayYear();
  return useQuery({
    queryKey: holidaysKey(y, month),
    queryFn: async (): Promise<Holiday[]> => {
      const { data, error } = await api.api.v1.config.holidays.get({
        query: {
          year: String(y),
          ...(month !== undefined ? { month: String(month + 1) } : {}),
        } as any,
      });
      if (error) {
        throw new Error((error.value as any)?.message ?? 'Failed to load holidays');
      }
      return (data ?? []) as unknown as Holiday[];
    },
    staleTime: 24 * 60 * 60_000, // 24h — holidays don't change intraday
  });
}

export function daysUntil(h: Holiday): number {
  const target = new Date(h.year, h.month, h.day);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const ms = target.getTime() - now.getTime();
  return Math.round(ms / 86_400_000);
}
