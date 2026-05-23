import * as SecureStore from 'expo-secure-store';
import { api, API_URL } from '../api/client';

export type { SalarySlip } from '../types/payroll';
import type { SalarySlip } from '../types/payroll';

export async function fetchMySlips(): Promise<SalarySlip[]> {
  const { data, error } = await api.get<SalarySlip[]>('/payroll/my');
  if (error || !data) return [];
  return data as SalarySlip[];
}

export function getPdfUrl(slipId: string): string {
  return `${API_URL}/api/v1/payroll/${slipId}/pdf`;
}

export async function pdfAuthHeaders(): Promise<Record<string, string>> {
  const token = await SecureStore.getItemAsync('hrms_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}
