export type WorkEntryStatus = 'Pending' | 'Confirmed' | 'Disputed';

export type AppTab = 'mera-kaam' | 'hisaab' | 'thekedar';

export interface WorkerSubmission {
  workDate: string; // YYYY-MM-DD
  contractorName: string;
  worksite: string;
  dailyWage: number;
  regularHours: number;
  overtimeHours: number;
  breakMinutes: number;
  paymentAmount: number;
  rawTranscript: string;
  inputMethod: 'wispr-flow' | 'keyboard' | 'browser-fallback' | 'demo';
  submittedAt: string;
}

export interface ContractorReview {
  status: 'Confirmed' | 'Disputed';
  contractorName: string;
  confirmedRegularHours: number;
  confirmedOvertimeHours: number;
  confirmedDailyWage: number;
  disputeReason?: string;
  reviewedAt: string;
}

export interface WorkEntry {
  id: string;
  status: WorkEntryStatus;
  /** Immutable original worker submission — never overwritten by contractor actions */
  workerSubmission: WorkerSubmission;
  /** Separate contractor review record */
  contractorReview?: ContractorReview;
}

export interface PaymentRecord {
  id: string;
  date: string; // YYYY-MM-DD
  contractorName: string;
  amount: number;
  mode: 'Cash' | 'UPI' | 'Bank Transfer';
  recordedBy: 'Worker' | 'Contractor';
  note: string;
  linkedEntryId?: string;
  createdAt: string;
}

export interface AppSettings {
  workerName: string;
  overtimeMultiplier: number;
  speechReadAloud: boolean;
}

export interface ParsedWorkInput {
  workDate: string;
  contractorName: string;
  worksite: string;
  dailyWage: number;
  regularHours: number;
  overtimeHours: number;
  breakMinutes: number;
  paymentAmount: number;
  rawTranscript: string;
  confidenceNotes: string[];
}

export interface WageBreakdown {
  regularEarnings: number;
  overtimeEarnings: number;
  totalEarnings: number;
  hourlyRate: number;
  overtimeMultiplier: number;
}

export interface DashboardSummary {
  totalEarnings: number;
  paymentReceived: number;
  pendingPayment: number;
  totalWorkingDays: number;
  totalRegularHours: number;
  totalOvertimeHours: number;
  confirmedCount: number;
  pendingCount: number;
  disputedCount: number;
}

export interface LedgerRow {
  entry: WorkEntry;
  earnings: WageBreakdown;
  effectiveRegularHours: number;
  effectiveOvertimeHours: number;
  effectiveDailyWage: number;
  entryPaid: number;
  runningEarned: number;
  runningPaid: number;
  runningPending: number;
}
