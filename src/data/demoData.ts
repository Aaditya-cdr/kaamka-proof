import type { AppSettings, PaymentRecord, WorkEntry } from '../types'
import { toLocalDateISO } from '../utils/workParser'

export const DEFAULT_SETTINGS: AppSettings = {
  workerName: 'Ramesh Kumar',
  overtimeMultiplier: 2,
  speechReadAloud: true,
}

function getDemoDates(now = new Date()): string[] {
  const year = now.getFullYear()
  const month = now.getMonth()
  const todayDay = now.getDate()

  if (todayDay >= 8) {
    return [7, 6, 5, 4, 2, 1].map((offset) =>
      toLocalDateISO(new Date(year, month, todayDay - offset)),
    )
  }

  // Early in the month: keep all 6 dates inside the current month (or same day slots)
  return [1, 2, 3, 4, 5, 6].map((d) =>
    toLocalDateISO(new Date(year, month, Math.min(d, Math.max(1, todayDay)))),
  )
}

export function createDemoData(now = new Date()): {
  entries: WorkEntry[]
  payments: PaymentRecord[]
  settings: AppSettings
} {
  const dates = getDemoDates(now)

  // 6 sample workdays across 2 contractors (Raj Builders, Sharma Interiors), including 1 disputed entry
  const entries: WorkEntry[] = [
    {
      id: 'demo-entry-1',
      status: 'Confirmed',
      workerSubmission: {
        workDate: dates[0],
        contractorName: 'Raj Builders',
        worksite: 'Sector 62 Site',
        dailyWage: 600,
        regularHours: 8,
        overtimeHours: 0,
        breakMinutes: 30,
        paymentAmount: 0,
        rawTranscript:
          'Raj Builders ki Sector 62 site par 8 ghante kaam kiya, 30 min break tha. Meri daily wage 600 rupaye hai.',
        inputMethod: 'demo',
        submittedAt: `${dates[0]}T18:10:00.000Z`,
      },
      contractorReview: {
        status: 'Confirmed',
        contractorName: 'Raj Builders',
        confirmedRegularHours: 8,
        confirmedOvertimeHours: 0,
        confirmedDailyWage: 600,
        reviewedAt: `${dates[0]}T20:00:00.000Z`,
      },
    },
    {
      id: 'demo-entry-2',
      status: 'Confirmed',
      workerSubmission: {
        workDate: dates[1],
        contractorName: 'Raj Builders',
        worksite: 'Sector 62 Site',
        dailyWage: 600,
        regularHours: 8,
        overtimeHours: 2,
        breakMinutes: 30,
        paymentAmount: 0,
        rawTranscript:
          'Raj Builders ki Sector 62 site par 8 ghante kaam aur 2 ghante overtime kiya. Daily wage 600 rupaye.',
        inputMethod: 'demo',
        submittedAt: `${dates[1]}T20:15:00.000Z`,
      },
      contractorReview: {
        status: 'Confirmed',
        contractorName: 'Raj Builders',
        confirmedRegularHours: 8,
        confirmedOvertimeHours: 2,
        confirmedDailyWage: 600,
        reviewedAt: `${dates[1]}T21:30:00.000Z`,
      },
    },
    {
      id: 'demo-entry-3',
      status: 'Disputed',
      workerSubmission: {
        workDate: dates[2],
        contractorName: 'Sharma Interiors',
        worksite: 'DLF Phase 3 Flat 402',
        dailyWage: 700,
        regularHours: 8,
        overtimeHours: 1.5,
        breakMinutes: 30,
        paymentAmount: 0,
        rawTranscript:
          'Sharma Interiors ki DLF Phase 3 site par 8 ghante kaam aur 1.5 ghante overtime kiya. Meri dihadi 700 rupaye hai.',
        inputMethod: 'demo',
        submittedAt: `${dates[2]}T19:45:00.000Z`,
      },
      contractorReview: {
        status: 'Disputed',
        contractorName: 'Sharma Interiors',
        confirmedRegularHours: 8,
        confirmedOvertimeHours: 0.5,
        confirmedDailyWage: 700,
        disputeReason: 'Site supervisor noted 30 min overtime only after 6:30 PM material wrap-up.',
        reviewedAt: `${dates[2]}T22:00:00.000Z`,
      },
    },
    {
      id: 'demo-entry-4',
      status: 'Confirmed',
      workerSubmission: {
        workDate: dates[3],
        contractorName: 'Sharma Interiors',
        worksite: 'DLF Phase 3 Flat 402',
        dailyWage: 700,
        regularHours: 8,
        overtimeHours: 0,
        breakMinutes: 45,
        paymentAmount: 500,
        rawTranscript:
          'Sharma Interiors ki DLF Phase 3 site par 8 ghante painting kaam kiya, 45 min lunch break. Daily wage 700 rupaye, 500 rupaye advance mila.',
        inputMethod: 'demo',
        submittedAt: `${dates[3]}T18:30:00.000Z`,
      },
      contractorReview: {
        status: 'Confirmed',
        contractorName: 'Sharma Interiors',
        confirmedRegularHours: 8,
        confirmedOvertimeHours: 0,
        confirmedDailyWage: 700,
        reviewedAt: `${dates[3]}T20:10:00.000Z`,
      },
    },
    {
      id: 'demo-entry-5',
      status: 'Pending',
      workerSubmission: {
        workDate: dates[4],
        contractorName: 'Raj Builders',
        worksite: 'Sector 62 Site',
        dailyWage: 600,
        regularHours: 8,
        overtimeHours: 1,
        breakMinutes: 30,
        paymentAmount: 0,
        rawTranscript:
          'Raj Builders ki Sector 62 site par 8 ghante kaam aur 1 ghanta overtime kiya. Daily wage 600 rupaye.',
        inputMethod: 'demo',
        submittedAt: `${dates[4]}T19:05:00.000Z`,
      },
    },
    {
      id: 'demo-entry-6',
      status: 'Pending',
      workerSubmission: {
        workDate: dates[5],
        contractorName: 'Sharma Interiors',
        worksite: 'Golf Course Road Office',
        dailyWage: 700,
        regularHours: 6,
        overtimeHours: 0,
        breakMinutes: 30,
        paymentAmount: 0,
        rawTranscript:
          'Kal Sharma Interiors ki Golf Course Road Office site par 6 ghante kaam kiya. Daily wage 700 rupaye hai.',
        inputMethod: 'demo',
        submittedAt: `${dates[5]}T17:20:00.000Z`,
      },
    },
  ]

  // 2 payment records across the 2 contractors
  const payments: PaymentRecord[] = [
    {
      id: 'demo-pay-1',
      date: dates[1],
      contractorName: 'Raj Builders',
      amount: 1000,
      mode: 'UPI',
      recordedBy: 'Contractor',
      note: 'Weekly part payment via UPI',
      createdAt: `${dates[1]}T21:40:00.000Z`,
    },
    {
      id: 'demo-pay-2',
      date: dates[3],
      contractorName: 'Sharma Interiors',
      amount: 500,
      mode: 'Cash',
      recordedBy: 'Worker',
      note: 'Cash advance at DLF Phase 3 site',
      linkedEntryId: 'demo-entry-4',
      createdAt: `${dates[3]}T18:30:00.000Z`,
    },
  ]

  return {
    entries,
    payments,
    settings: { ...DEFAULT_SETTINGS },
  }
}
