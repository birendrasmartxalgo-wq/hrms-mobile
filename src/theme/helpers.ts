import type { AppTheme } from './tokens';

export type StatusKey = keyof AppTheme['colors']['status'];

export function statusColor(key: string, theme: AppTheme): { fg: string; bg: string } {
  const map = theme.colors.status;
  return (map as Record<string, { fg: string; bg: string }>)[key] ?? map.unknown;
}
