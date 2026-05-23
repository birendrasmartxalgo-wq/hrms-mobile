export type LeaveType = 'CL' | 'SL' | 'EL' | 'CO' | 'LOP' | 'ML' | 'PL' | 'BL';
export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'withdrawn';

export interface Leave {
  _id: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
  status: LeaveStatus;
  halfDay?: boolean;
  halfDayPeriod?: 'morning' | 'afternoon';
  daysRequested?: number;
}

export interface ApplyLeavePayload {
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
  halfDay?: boolean;
  halfDayPeriod?: 'morning' | 'afternoon';
}
