import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:6000';

async function authedFetch(path: string) {
  const token = await SecureStore.getItemAsync('hrms_token');
  return fetch(`${API_URL}/api/v1${path}`, {
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
}

export interface SalarySlip {
  _id: string;
  month: number;
  year: number;
  status: 'draft' | 'finalized';
  netPay?: number;
  grossPay?: number;
  basicPay?: number;
  totalDeductions?: number;
  workingDays?: number;
  paidDays?: number;
  paymentDate?: string;
}

export async function fetchMySlips(): Promise<SalarySlip[]> {
  const res = await authedFetch('/payroll/my');
  if (!res.ok) return [];
  return (await res.json()) as SalarySlip[];
}

export function getPdfUrl(slipId: string): string {
  return `${API_URL}/api/v1/payroll/${slipId}/pdf`;
}

export async function pdfAuthHeaders(): Promise<Record<string, string>> {
  const token = await SecureStore.getItemAsync('hrms_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}
