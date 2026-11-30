import type { AppSettings, PaymentRecord, WorkEntry } from '../types'
import {
  calculateDashboardSummary,
  calculateEntryEarnings,
  formatINR,
  getEntryEffectiveValues,
} from './wageCalculator'
import { toLocalDateISO } from './workParser'

export interface AssistantReply {
  question: string
  headline: string
  hinglishAnswer: string
  englishAnswer: string
  metrics: Array<{ label: string; value: string }>
}

function getContractorBalances(
  entries: WorkEntry[],
  payments: PaymentRecord[],
  overtimeMultiplier: number,
): Array<{ contractor: string; earned: number; paid: number; pending: number; days: number }> {
  const map = new Map<string, { earned: number; paid: number; days: number }>()

  for (const entry of entries) {
    const name = entry.workerSubmission.contractorName.trim() || 'Unknown Contractor'
    const current = map.get(name) ?? { earned: 0, paid: 0, days: 0 }
    current.earned += calculateEntryEarnings(entry, overtimeMultiplier).totalEarnings
    current.days += 1
    map.set(name, current)
  }

  for (const payment of payments) {
    const name = payment.contractorName.trim() || 'Unknown Contractor'
    const current = map.get(name) ?? { earned: 0, paid: 0, days: 0 }
    current.paid += payment.amount
    map.set(name, current)
  }

  return Array.from(map.entries()).map(([contractor, data]) => ({
    contractor,
    earned: Math.round(data.earned),
    paid: Math.round(data.paid),
    pending: Math.round(data.earned - data.paid),
    days: data.days,
  }))
}

export function answerFinancialQuestion(
  question: string,
  entries: WorkEntry[],
  payments: PaymentRecord[],
  settings: AppSettings,
  now = new Date(),
): AssistantReply {
  const cleaned = question.trim()
  const lower = cleaned.toLowerCase()
  const summary = calculateDashboardSummary(entries, payments, settings.overtimeMultiplier)
  const contractorBalances = getContractorBalances(entries, payments, settings.overtimeMultiplier)

  if (entries.length === 0 && payments.length === 0) {
    return {
      question: cleaned,
      headline: 'Abhi koi record nahi hai',
      hinglishAnswer:
        'Abhi aapke hisaab mein koi kaam ya payment darj nahi hai. Pehle upar "Speak Your Work" mein apna kaam darj karein ya Demo Data load karein.',
      englishAnswer:
        'No work entries or payments are recorded yet. Dictate a workday or load demo data first.',
      metrics: [
        { label: 'Pending', value: '₹0' },
        { label: 'Days Worked', value: '0' },
      ],
    }
  }

  // Check if question mentions a specific contractor
  const mentionedContractor = contractorBalances.find((c) =>
    lower.includes(c.contractor.toLowerCase()),
  )
  if (mentionedContractor) {
    return {
      question: cleaned,
      headline: `${mentionedContractor.contractor}: ${formatINR(mentionedContractor.pending)} baaki`,
      hinglishAnswer: `${mentionedContractor.contractor} ke saath aapne ${mentionedContractor.days} din kaam kiya. Kul kamai ${formatINR(mentionedContractor.earned)} hui, jisme se ${formatINR(mentionedContractor.paid)} mil chuka hai aur ${formatINR(mentionedContractor.pending)} baaki hai.`,
      englishAnswer: `With ${mentionedContractor.contractor}: ${mentionedContractor.days} workdays, ${formatINR(mentionedContractor.earned)} earned, ${formatINR(mentionedContractor.paid)} received, ${formatINR(mentionedContractor.pending)} pending.`,
      metrics: [
        { label: 'Earned', value: formatINR(mentionedContractor.earned) },
        { label: 'Received', value: formatINR(mentionedContractor.paid) },
        { label: 'Pending', value: formatINR(mentionedContractor.pending) },
      ],
    }
  }

  // 1. This month earnings ("Is mahine meri total earning kitni hai?")
  if (
    /\b(is mahine|this month|mahine|month|monthly|is maheene)\b/i.test(lower) ||
    /इस महीने|महीने/.test(cleaned)
  ) {
    const monthPrefix = toLocalDateISO(now).slice(0, 7) // YYYY-MM
    const monthEntries = entries.filter((e) =>
      e.workerSubmission.workDate.startsWith(monthPrefix),
    )
    const monthEarned = Math.round(
      monthEntries.reduce(
        (sum, e) => sum + calculateEntryEarnings(e, settings.overtimeMultiplier).totalEarnings,
        0,
      ),
    )
    const monthOT = monthEntries.reduce(
      (sum, e) => sum + getEntryEffectiveValues(e).overtimeHours,
      0,
    )
    const monthPayments = Math.round(
      payments
        .filter((p) => p.date.startsWith(monthPrefix))
        .reduce((sum, p) => sum + p.amount, 0),
    )

    return {
      question: cleaned,
      headline: `Is mahine ki kamai: ${formatINR(monthEarned)}`,
      hinglishAnswer: `Is mahine aapne ${monthEntries.length} din kaam kiya aur ${monthOT} ghante overtime kiya. Is mahine aapki total earning ${formatINR(monthEarned)} hai, jisme se ${formatINR(monthPayments)} payment mil chuki hai.`,
      englishAnswer: `This month you worked ${monthEntries.length} days with ${monthOT} overtime hours. Total earnings this month: ${formatINR(monthEarned)} (${formatINR(monthPayments)} received).`,
      metrics: [
        { label: 'This Month Earned', value: formatINR(monthEarned) },
        { label: 'This Month Days', value: `${monthEntries.length} din` },
        { label: 'This Month Received', value: formatINR(monthPayments) },
      ],
    }
  }

  // 2. Overtime ("Kitna overtime hua?")
  if (/\b(overtime|over time|ot|extra)\b/i.test(lower) || /ओवरटाइम/.test(cleaned)) {
    const overtimeEarnings = Math.round(
      entries.reduce(
        (sum, e) => sum + calculateEntryEarnings(e, settings.overtimeMultiplier).overtimeEarnings,
        0,
      ),
    )

    return {
      question: cleaned,
      headline: `Kul overtime: ${summary.totalOvertimeHours} ghante`,
      hinglishAnswer: `Aapka kul overtime ${summary.totalOvertimeHours} ghante hua hai. ${settings.overtimeMultiplier}x rate se iski kamai ${formatINR(overtimeEarnings)} banti hai.`,
      englishAnswer: `Total overtime is ${summary.totalOvertimeHours} hours, earning ${formatINR(overtimeEarnings)} at ${settings.overtimeMultiplier}x multiplier.`,
      metrics: [
        { label: 'Overtime Hours', value: `${summary.totalOvertimeHours} hrs` },
        { label: 'OT Earnings', value: formatINR(overtimeEarnings) },
        { label: 'OT Multiplier', value: `${settings.overtimeMultiplier}x` },
      ],
    }
  }

  // 3. Working days ("Maine kitne din kaam kiya?")
  if (
    /\b(kitne din|how many days|days|din kaam|attendance|haziri|haaziri)\b/i.test(lower) ||
    /कितने दिन|हाजिरी/.test(cleaned)
  ) {
    return {
      question: cleaned,
      headline: `Kul kaam: ${summary.totalWorkingDays} din`,
      hinglishAnswer: `Aapne kul ${summary.totalWorkingDays} din kaam kiya hai (${summary.totalRegularHours} regular ghante aur ${summary.totalOvertimeHours} overtime ghante). Isme ${summary.confirmedCount} din confirmed, ${summary.pendingCount} pending, aur ${summary.disputedCount} disputed hain.`,
      englishAnswer: `You worked ${summary.totalWorkingDays} days total (${summary.totalRegularHours} regular hrs + ${summary.totalOvertimeHours} OT hrs): ${summary.confirmedCount} confirmed, ${summary.pendingCount} pending, ${summary.disputedCount} disputed.`,
      metrics: [
        { label: 'Working Days', value: `${summary.totalWorkingDays} din` },
        { label: 'Confirmed', value: `${summary.confirmedCount}` },
        { label: 'Pending / Disputed', value: `${summary.pendingCount} / ${summary.disputedCount}` },
      ],
    }
  }

  // 4. Pending payment ("Mera kitna payment pending hai?")
  if (
    /\b(pending|baaki|baki|due|kitna paisa|payment|balance|milna|lene)\b/i.test(lower) ||
    /बाकी|पेंडिंग|पैसा|पेमेंट/.test(cleaned)
  ) {
    const breakdownText = contractorBalances
      .filter((c) => c.pending !== 0)
      .map((c) => `${c.contractor}: ${formatINR(c.pending)}`)
      .join(', ')

    return {
      question: cleaned,
      headline: `Pending payment: ${formatINR(summary.pendingPayment)}`,
      hinglishAnswer: `Aapka kul ${formatINR(summary.pendingPayment)} payment pending hai. Kul kamai ${formatINR(summary.totalEarnings)} mein se ${formatINR(summary.paymentReceived)} mil chuka hai.${breakdownText ? ` (${breakdownText})` : ''}`,
      englishAnswer: `Total pending payment is ${formatINR(summary.pendingPayment)} out of ${formatINR(summary.totalEarnings)} earned (${formatINR(summary.paymentReceived)} received).`,
      metrics: [
        { label: 'Pending Balance', value: formatINR(summary.pendingPayment) },
        { label: 'Total Earned', value: formatINR(summary.totalEarnings) },
        { label: 'Received', value: formatINR(summary.paymentReceived) },
      ],
    }
  }

  // 5. Today's summary
  if (/\b(aaj|today)\b/i.test(lower) || /आज/.test(cleaned)) {
    const todayISO = toLocalDateISO(now)
    const todayEntries = entries.filter((e) => e.workerSubmission.workDate === todayISO)
    const todayEarned = Math.round(
      todayEntries.reduce(
        (sum, e) => sum + calculateEntryEarnings(e, settings.overtimeMultiplier).totalEarnings,
        0,
      ),
    )

    return {
      question: cleaned,
      headline: todayEntries.length
        ? `Aaj ki kamai: ${formatINR(todayEarned)}`
        : 'Aaj koi kaam darj nahi hai',
      hinglishAnswer: todayEntries.length
        ? `Aaj aapne ${todayEntries.length} entry darj ki hai, jiski kamai ${formatINR(todayEarned)} hai.`
        : 'Aaj ki date par abhi koi kaam record nahi hua hai. Upar "Speak Your Work" mein aaj ka kaam bolein.',
      englishAnswer: todayEntries.length
        ? `Today has ${todayEntries.length} entry totaling ${formatINR(todayEarned)}.`
        : 'No work recorded for today yet.',
      metrics: [
        { label: 'Today Entries', value: `${todayEntries.length}` },
        { label: 'Today Earned', value: formatINR(todayEarned) },
      ],
    }
  }

  // 6. General summary fallback derived from actual records
  return {
    question: cleaned,
    headline: `Kul Hisaab: ${formatINR(summary.pendingPayment)} baaki`,
    hinglishAnswer: `Aapne ${summary.totalWorkingDays} din kaam kiya (${summary.totalOvertimeHours} ghante overtime). Kul kamai ${formatINR(summary.totalEarnings)}, mila hua paisa ${formatINR(summary.paymentReceived)}, aur pending payment ${formatINR(summary.pendingPayment)} hai.`,
    englishAnswer: `Summary: ${summary.totalWorkingDays} days worked, ${formatINR(summary.totalEarnings)} earned, ${formatINR(summary.paymentReceived)} received, ${formatINR(summary.pendingPayment)} pending.`,
    metrics: [
      { label: 'Days Worked', value: `${summary.totalWorkingDays}` },
      { label: 'Total Earned', value: formatINR(summary.totalEarnings) },
      { label: 'Pending', value: formatINR(summary.pendingPayment) },
    ],
  }
}
