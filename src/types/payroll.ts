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
