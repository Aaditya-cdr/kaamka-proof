import type {
  DashboardSummary,
  LedgerRow,
  PaymentRecord,
  WageBreakdown,
  WorkEntry,
} from '../types'

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

/**
 * Computes regular earnings, overtime earnings, and total earnings.
 *
 * Formulas:
 * - Regular earnings = min(hours, 8) / 8 * daily wage
 * - Overtime earnings = overtime hours * (daily wage / 8) * overtime multiplier
 * - Total earnings = regular earnings + overtime earnings
 */
export function calculateWageBreakdown(
  regularHours: number,
  overtimeHours: number,
  dailyWage: number,
  overtimeMultiplier = 2,
): WageBreakdown {
  const safeHours = Math.max(0, Number.isFinite(regularHours) ? regularHours : 0)
  const safeOvertime = Math.max(0, Number.isFinite(overtimeHours) ? overtimeHours : 0)
  const safeWage = Math.max(0, Number.isFinite(dailyWage) ? dailyWage : 0)
  const safeMultiplier = Math.max(1, Number.isFinite(overtimeMultiplier) ? overtimeMultiplier : 2)

  const hourlyRate = safeWage / 8
  const cappedRegularHours = Math.min(safeHours, 8)
  const regularEarnings = roundMoney((cappedRegularHours / 8) * safeWage)
  const overtimeEarnings = roundMoney(safeOvertime * hourlyRate * safeMultiplier)
  const totalEarnings = roundMoney(regularEarnings + overtimeEarnings)

  return {
    regularEarnings,
    overtimeEarnings,
    totalEarnings,
    hourlyRate: roundMoney(hourlyRate),
    overtimeMultiplier: safeMultiplier,
  }
}

export function getEntryEffectiveValues(entry: WorkEntry): {
  regularHours: number
  overtimeHours: number
  dailyWage: number
} {
  if (entry.status === 'Confirmed' && entry.contractorReview) {
    return {
      regularHours: entry.contractorReview.confirmedRegularHours,
      overtimeHours: entry.contractorReview.confirmedOvertimeHours,
      dailyWage: entry.contractorReview.confirmedDailyWage,
    }
  }
  return {
    regularHours: entry.workerSubmission.regularHours,
    overtimeHours: entry.workerSubmission.overtimeHours,
    dailyWage: entry.workerSubmission.dailyWage,
  }
}

export function calculateEntryEarnings(entry: WorkEntry, overtimeMultiplier = 2): WageBreakdown {
  const effective = getEntryEffectiveValues(entry)
  return calculateWageBreakdown(
    effective.regularHours,
    effective.overtimeHours,
    effective.dailyWage,
    overtimeMultiplier,
  )
}

export function calculateWorkerClaimedEarnings(entry: WorkEntry, overtimeMultiplier = 2): WageBreakdown {
  return calculateWageBreakdown(
    entry.workerSubmission.regularHours,
    entry.workerSubmission.overtimeHours,
    entry.workerSubmission.dailyWage,
    overtimeMultiplier,
  )
}

export function calculateDashboardSummary(
  entries: WorkEntry[],
  payments: PaymentRecord[],
  overtimeMultiplier = 2,
): DashboardSummary {
  let totalEarnings = 0
  let totalRegularHours = 0
  let totalOvertimeHours = 0
  let confirmedCount = 0
  let pendingCount = 0
  let disputedCount = 0

  for (const entry of entries) {
    const effective = getEntryEffectiveValues(entry)
    const breakdown = calculateEntryEarnings(entry, overtimeMultiplier)
    totalEarnings += breakdown.totalEarnings
    totalRegularHours += effective.regularHours
    totalOvertimeHours += effective.overtimeHours

    if (entry.status === 'Confirmed') confirmedCount += 1
    else if (entry.status === 'Disputed') disputedCount += 1
    else pendingCount += 1
  }

  const paymentReceived = roundMoney(
    payments.reduce((sum, payment) => sum + Math.max(0, payment.amount), 0),
  )

  totalEarnings = roundMoney(totalEarnings)
  const pendingPayment = roundMoney(totalEarnings - paymentReceived)

  return {
    totalEarnings,
    paymentReceived,
    pendingPayment,
    totalWorkingDays: entries.length,
    totalRegularHours: roundMoney(totalRegularHours),
    totalOvertimeHours: roundMoney(totalOvertimeHours),
    confirmedCount,
    pendingCount,
    disputedCount,
  }
}

export function buildLedgerRows(
  entries: WorkEntry[],
  payments: PaymentRecord[],
  overtimeMultiplier = 2,
): LedgerRow[] {
  const sortedEntries = [...entries].sort((a, b) =>
    a.workerSubmission.workDate.localeCompare(b.workerSubmission.workDate) ||
    a.workerSubmission.submittedAt.localeCompare(b.workerSubmission.submittedAt),
  )

  const paymentsByEntry = new Map<string, number>()
  const unlinkedPaymentsByContractor = new Map<string, PaymentRecord[]>()

  for (const payment of payments) {
    if (payment.linkedEntryId) {
      paymentsByEntry.set(
        payment.linkedEntryId,
        (paymentsByEntry.get(payment.linkedEntryId) ?? 0) + payment.amount,
      )
    } else {
      const key = payment.contractorName.trim().toLowerCase()
      const list = unlinkedPaymentsByContractor.get(key) ?? []
      list.push(payment)
      unlinkedPaymentsByContractor.set(key, list)
    }
  }

  // Allocate unlinked payments FIFO by contractor date for readable per-row ledger tracking
  const unlinkedPoolByContractor = new Map<string, number>()
  for (const [key, list] of unlinkedPaymentsByContractor.entries()) {
    unlinkedPoolByContractor.set(
      key,
      list.reduce((sum, p) => sum + p.amount, 0),
    )
  }

  let runningEarned = 0
  let runningPaid = 0

  return sortedEntries.map((entry) => {
    const effective = getEntryEffectiveValues(entry)
    const earnings = calculateEntryEarnings(entry, overtimeMultiplier)
    const directPaid = paymentsByEntry.get(entry.id) ?? 0

    const contractorKey = entry.workerSubmission.contractorName.trim().toLowerCase()
    const availablePool = unlinkedPoolByContractor.get(contractorKey) ?? 0
    const remainingForEntry = Math.max(0, earnings.totalEarnings - directPaid)
    const poolApplied = Math.min(availablePool, remainingForEntry)
    unlinkedPoolByContractor.set(contractorKey, roundMoney(availablePool - poolApplied))

    const entryPaid = roundMoney(directPaid + poolApplied)
    runningEarned = roundMoney(runningEarned + earnings.totalEarnings)
    runningPaid = roundMoney(runningPaid + entryPaid)

    return {
      entry,
      earnings,
      effectiveRegularHours: effective.regularHours,
      effectiveOvertimeHours: effective.overtimeHours,
      effectiveDailyWage: effective.dailyWage,
      entryPaid,
      runningEarned,
      runningPaid,
      runningPending: roundMoney(runningEarned - runningPaid),
    }
  })
}

export function formatINR(amount: number): string {
  const rounded = Math.round(amount)
  const sign = rounded < 0 ? '-' : ''
  return `${sign}₹${Math.abs(rounded).toLocaleString('en-IN')}`
}
