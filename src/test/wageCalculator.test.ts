import { describe, expect, it } from 'vitest'
import { createDemoData } from '../data/demoData'
import { answerFinancialQuestion } from '../utils/assistantEngine'
import {
  buildLedgerRows,
  calculateDashboardSummary,
  calculateWageBreakdown,
} from '../utils/wageCalculator'

describe('Wage calculator and ledger math', () => {
  it('calculates ₹600 daily wage + 8 regular hrs + 2 OT hrs at 2x = ₹900', () => {
    const result = calculateWageBreakdown(8, 2, 600, 2)
    expect(result.regularEarnings).toBe(600)
    expect(result.overtimeEarnings).toBe(300)
    expect(result.totalEarnings).toBe(900)
  })

  it('caps regular hours at 8 in regular earnings formula', () => {
    const result = calculateWageBreakdown(10, 0, 800, 2)
    expect(result.regularEarnings).toBe(800)
    expect(result.overtimeEarnings).toBe(0)
    expect(result.totalEarnings).toBe(800)
  })

  it('supports configurable overtime multiplier (1.5x)', () => {
    const result = calculateWageBreakdown(8, 2, 800, 1.5)
    expect(result.regularEarnings).toBe(800)
    expect(result.overtimeEarnings).toBe(300) // 2 * (800/8) * 1.5
    expect(result.totalEarnings).toBe(1100)
  })

  it('computes accurate summary and running ledger balance from demo data', () => {
    const now = new Date(2026, 10, 30)
    const demo = createDemoData(now)

    expect(demo.entries).toHaveLength(6)
    expect(demo.payments).toHaveLength(2)
    expect(demo.entries.filter((e) => e.status === 'Disputed')).toHaveLength(1)

    const summary = calculateDashboardSummary(demo.entries, demo.payments, 2)
    expect(summary.totalWorkingDays).toBe(6)
    expect(summary.paymentReceived).toBe(1500)
    expect(summary.totalOvertimeHours).toBe(4.5) // 2 + 1.5 + 1
    expect(summary.pendingPayment).toBe(summary.totalEarnings - summary.paymentReceived)

    const rows = buildLedgerRows(demo.entries, demo.payments, 2)
    expect(rows).toHaveLength(6)
    expect(rows[rows.length - 1].runningPending).toBe(summary.pendingPayment)
  })

  it('answers all financial assistant questions from stored records', () => {
    const now = new Date(2026, 10, 30)
    const demo = createDemoData(now)

    const pendingReply = answerFinancialQuestion(
      'Mera kitna payment pending hai?',
      demo.entries,
      demo.payments,
      demo.settings,
      now,
    )
    expect(pendingReply.headline).toContain('₹')

    const daysReply = answerFinancialQuestion(
      'Maine kitne din kaam kiya?',
      demo.entries,
      demo.payments,
      demo.settings,
      now,
    )
    expect(daysReply.headline).toContain('6 din')

    const monthReply = answerFinancialQuestion(
      'Is mahine meri total earning kitni hai?',
      demo.entries,
      demo.payments,
      demo.settings,
      now,
    )
    expect(monthReply.hinglishAnswer).toContain('6 din')

    const otReply = answerFinancialQuestion(
      'Kitna overtime hua?',
      demo.entries,
      demo.payments,
      demo.settings,
      now,
    )
    expect(otReply.headline).toContain('4.5 ghante')
  })
})
