import { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  HardHat,
  IndianRupee,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import type { AppSettings, PaymentRecord, WorkEntry } from '../types'
import {
  calculateDashboardSummary,
  calculateWageBreakdown,
  calculateWorkerClaimedEarnings,
  formatINR,
} from '../utils/wageCalculator'
import { toLocalDateISO } from '../utils/workParser'
import { StatusBadge } from './StatusBadge'

interface ContractorViewProps {
  entries: WorkEntry[]
  payments: PaymentRecord[]
  settings: AppSettings
  onConfirmEntry: (entryId: string) => void
  onDisputeEntry: (
    entryId: string,
    dispute: {
      regularHours: number
      overtimeHours: number
      dailyWage: number
      reason: string
    },
  ) => void
  onRecordContractorPayment: (payment: Omit<PaymentRecord, 'id' | 'createdAt'>) => void
}

export function ContractorView({
  entries,
  payments,
  settings,
  onConfirmEntry,
  onDisputeEntry,
  onRecordContractorPayment,
}: ContractorViewProps) {
  const contractors = Array.from(
    new Set([
      ...entries.map((e) => e.workerSubmission.contractorName),
      ...payments.map((p) => p.contractorName),
    ]),
  ).filter(Boolean)

  const [selectedContractor, setSelectedContractor] = useState<string>('ALL')
  const [disputingId, setDisputingId] = useState<string | null>(null)
  const [disputeRegHours, setDisputeRegHours] = useState<number>(8)
  const [disputeOtHours, setDisputeOtHours] = useState<number>(0)
  const [disputeDailyWage, setDisputeDailyWage] = useState<number>(600)
  const [disputeReason, setDisputeReason] = useState<string>('')

  // Payment confirmation form state
  const [payContractor, setPayContractor] = useState<string>(contractors[0] ?? 'Raj Builders')
  const [payAmount, setPayAmount] = useState<string>('')
  const [payDate, setPayDate] = useState<string>(() => toLocalDateISO(new Date()))
  const [payMode, setPayMode] = useState<PaymentRecord['mode']>('UPI')
  const [payNote, setPayNote] = useState<string>('')
  const [paySavedNotice, setPaySavedNotice] = useState<string | null>(null)

  const filteredEntries = (
    selectedContractor === 'ALL'
      ? entries
      : entries.filter((e) => e.workerSubmission.contractorName === selectedContractor)
  )
    .slice()
    .sort(
      (a, b) =>
        b.workerSubmission.workDate.localeCompare(a.workerSubmission.workDate) ||
        b.workerSubmission.submittedAt.localeCompare(a.workerSubmission.submittedAt),
    )

  const filteredPayments =
    selectedContractor === 'ALL'
      ? payments
      : payments.filter((p) => p.contractorName === selectedContractor)

  const summary = calculateDashboardSummary(
    filteredEntries,
    filteredPayments,
    settings.overtimeMultiplier,
  )

  const startDispute = (entry: WorkEntry) => {
    setDisputingId(entry.id)
    setDisputeRegHours(
      entry.contractorReview?.confirmedRegularHours ?? entry.workerSubmission.regularHours,
    )
    setDisputeOtHours(
      entry.contractorReview?.confirmedOvertimeHours ?? entry.workerSubmission.overtimeHours,
    )
    setDisputeDailyWage(
      entry.contractorReview?.confirmedDailyWage ?? entry.workerSubmission.dailyWage,
    )
    setDisputeReason(entry.contractorReview?.disputeReason ?? '')
  }

  const submitDispute = (entryId: string) => {
    if (!disputeReason.trim()) return
    onDisputeEntry(entryId, {
      regularHours: Math.min(8, Math.max(0, Number(disputeRegHours) || 0)),
      overtimeHours: Math.max(0, Number(disputeOtHours) || 0),
      dailyWage: Math.max(0, Number(disputeDailyWage) || 0),
      reason: disputeReason.trim(),
    })
    setDisputingId(null)
    setDisputeReason('')
  }

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const amt = Number(payAmount)
    if (!Number.isFinite(amt) || amt <= 0) return

    const contractorName = payContractor.trim() || 'Raj Builders'
    onRecordContractorPayment({
      contractorName,
      amount: amt,
      date: payDate,
      mode: payMode,
      recordedBy: 'Contractor',
      note: payNote.trim() || 'Contractor payment confirmation',
    })
    setPayAmount('')
    setPayNote('')
    setPaySavedNotice(`Payment of ${formatINR(amt)} confirmed for ${contractorName}.`)
  }

  return (
    <div className="space-y-6">
      {/* Contractor Header */}
      <section className="rounded-2xl border-2 border-indigo-900 bg-indigo-950 p-4 text-white shadow-md sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-yellow-400 text-indigo-950">
              <HardHat className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold">Thekedar Portal · ठेकेदार सत्यापन</h2>
              <p className="text-xs text-indigo-200">
                Verify hours, flag disputes separately, and confirm payments. Worker&apos;s original
                proof is never overwritten.
              </p>
            </div>
          </div>

          <select
            aria-label="Filter contractor view"
            value={selectedContractor}
            onChange={(e) => {
              setSelectedContractor(e.target.value)
              if (e.target.value !== 'ALL') setPayContractor(e.target.value)
            }}
            className="min-h-[46px] rounded-xl border border-indigo-400 bg-indigo-900 px-3.5 text-sm font-bold text-white"
          >
            <option value="ALL">All Contractors</option>
            {contractors.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl bg-indigo-900/80 p-3">
            <p className="text-xs text-indigo-200">Submitted Entries</p>
            <p className="text-lg font-extrabold">{filteredEntries.length}</p>
          </div>
          <div className="rounded-xl bg-indigo-900/80 p-3">
            <p className="text-xs text-indigo-200">Confirmed / Pending</p>
            <p className="text-lg font-extrabold">
              {summary.confirmedCount} / {summary.pendingCount}
            </p>
          </div>
          <div className="rounded-xl bg-indigo-900/80 p-3">
            <p className="text-xs text-indigo-200">Disputed</p>
            <p className="text-lg font-extrabold text-rose-300">{summary.disputedCount}</p>
          </div>
          <div className="rounded-xl bg-indigo-900/80 p-3">
            <p className="text-xs text-indigo-200">Balance Pending</p>
            <p className="text-lg font-extrabold text-yellow-300">
              {formatINR(summary.pendingPayment)}
            </p>
          </div>
        </div>
      </section>

      {/* Contractor Payment Confirmation Card */}
      <section className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex items-center gap-2">
          <Wallet className="h-5 w-5 text-indigo-800" />
          <h3 className="text-base font-extrabold text-indigo-950">
            Record Contractor Payment Confirmation · भुगतान की पुष्टि करें
          </h3>
        </div>

        <form onSubmit={handlePaymentSubmit} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-5">
          <label className="block sm:col-span-1">
            <span className="mb-1 block text-xs font-bold text-slate-700">Contractor</span>
            <input
              type="text"
              value={payContractor}
              onChange={(e) => setPayContractor(e.target.value)}
              required
              className="min-h-[46px] w-full rounded-xl border border-indigo-200 px-3 text-sm font-semibold"
            />
          </label>

          <label className="block sm:col-span-1">
            <span className="mb-1 flex items-center gap-1 text-xs font-bold text-slate-700">
              <IndianRupee className="h-3.5 w-3.5" /> Amount (₹)
            </span>
            <input
              type="number"
              min={1}
              step={10}
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              placeholder="e.g. 1000"
              required
              className="min-h-[46px] w-full rounded-xl border border-indigo-200 px-3 text-sm font-semibold"
            />
          </label>

          <label className="block sm:col-span-1">
            <span className="mb-1 block text-xs font-bold text-slate-700">Date</span>
            <input
              type="date"
              value={payDate}
              onChange={(e) => setPayDate(e.target.value)}
              required
              className="min-h-[46px] w-full rounded-xl border border-indigo-200 px-3 text-sm font-semibold"
            />
          </label>

          <label className="block sm:col-span-1">
            <span className="mb-1 block text-xs font-bold text-slate-700">Mode</span>
            <select
              value={payMode}
              onChange={(e) => setPayMode(e.target.value as PaymentRecord['mode'])}
              className="min-h-[46px] w-full rounded-xl border border-indigo-200 bg-white px-3 text-sm font-semibold"
            >
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </label>

          <div className="flex items-end sm:col-span-1">
            <button
              type="submit"
              className="min-h-[46px] w-full rounded-xl bg-yellow-400 px-4 py-2.5 text-sm font-extrabold text-indigo-950 hover:bg-yellow-300"
            >
              Confirm Payment
            </button>
          </div>

          <label className="block sm:col-span-5">
            <span className="mb-1 block text-xs font-bold text-slate-700">
              Reference / Note (optional)
            </span>
            <input
              type="text"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              placeholder="e.g. Paid via GPay UTR #4821"
              className="min-h-[46px] w-full rounded-xl border border-indigo-200 px-3 text-sm font-semibold"
            />
          </label>
        </form>

        {paySavedNotice && (
          <p role="status" className="mt-3 text-xs font-bold text-emerald-800">
            {paySavedNotice}
          </p>
        )}
      </section>

      {/* Worker-Submitted Entries for Review */}
      <section className="space-y-3">
        <h3 className="text-lg font-extrabold text-indigo-950">
          Worker-Submitted Entries ({filteredEntries.length})
        </h3>

        {filteredEntries.map((entry) => {
          const ws = entry.workerSubmission
          const workerClaim = calculateWorkerClaimedEarnings(entry, settings.overtimeMultiplier)
          const contractorCalc = entry.contractorReview
            ? calculateWageBreakdown(
                entry.contractorReview.confirmedRegularHours,
                entry.contractorReview.confirmedOvertimeHours,
                entry.contractorReview.confirmedDailyWage,
                settings.overtimeMultiplier,
              )
            : null

          const isDisputing = disputingId === entry.id

          return (
            <article
              key={entry.id}
              className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-xs font-bold text-indigo-700">{ws.workDate}</span>
                  <h4 className="text-base font-extrabold text-indigo-950">
                    {ws.contractorName} · {ws.worksite}
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Worker: {settings.workerName} · Input: {ws.inputMethod}
                  </p>
                </div>
                <StatusBadge status={entry.status} />
              </div>

              {/* Dual Record Display: Worker Proof (Immutable) vs Contractor Review */}
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase text-indigo-950">
                      <ShieldCheck className="h-4 w-4 text-indigo-700" />
                      Worker Reported (Original Proof)
                    </span>
                    <span className="text-sm font-extrabold text-indigo-950">
                      {formatINR(workerClaim.totalEarnings)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-semibold text-slate-700">
                    {ws.regularHours}h regular + {ws.overtimeHours}h overtime · {ws.breakMinutes}m
                    break · Wage {formatINR(ws.dailyWage)}/day
                  </p>
                  <p className="mt-1.5 rounded-lg bg-white/80 p-2 text-xs italic text-slate-600">
                    &ldquo;{ws.rawTranscript}&rdquo;
                  </p>
                </div>

                {entry.contractorReview && contractorCalc ? (
                  <div
                    className={`rounded-xl border p-3.5 ${
                      entry.status === 'Disputed'
                        ? 'border-rose-300 bg-rose-50/70'
                        : 'border-emerald-300 bg-emerald-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase text-slate-900">
                        Contractor Reported ({entry.contractorReview.status})
                      </span>
                      <span className="text-sm font-extrabold text-slate-900">
                        {formatINR(contractorCalc.totalEarnings)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-semibold text-slate-800">
                      {entry.contractorReview.confirmedRegularHours}h regular +{' '}
                      {entry.contractorReview.confirmedOvertimeHours}h overtime · Wage{' '}
                      {formatINR(entry.contractorReview.confirmedDailyWage)}/day
                    </p>
                    {entry.contractorReview.disputeReason && (
                      <p className="mt-1.5 rounded-lg bg-white/90 p-2 text-xs font-semibold text-rose-900">
                        Reason: {entry.contractorReview.disputeReason}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3.5 text-xs font-semibold text-slate-500">
                    Awaiting contractor confirmation or review
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-4 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setDisputingId(null)
                    onConfirmEntry(entry.id)
                  }}
                  className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-yellow-400 px-4 py-2 text-sm font-extrabold text-indigo-950 hover:bg-yellow-300"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {entry.status === 'Confirmed' ? 'Re-Confirm Hours' : 'Confirm Hours'}
                </button>

                <button
                  type="button"
                  onClick={() => (isDisputing ? setDisputingId(null) : startDispute(entry))}
                  className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border-2 border-rose-600 bg-white px-4 py-2 text-sm font-bold text-rose-700 hover:bg-rose-50"
                >
                  <AlertTriangle className="h-4 w-4" />
                  {isDisputing ? 'Cancel Dispute' : 'Dispute Entry'}
                </button>
              </div>

              {/* Dispute Form */}
              {isDisputing && (
                <div className="mt-4 rounded-xl border-2 border-rose-300 bg-rose-50/70 p-4">
                  <p className="text-xs font-extrabold uppercase text-rose-900">
                    Record Alternative Contractor Values (Worker&apos;s entry stays untouched)
                  </p>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="block">
                      <span className="mb-1 block text-xs font-bold text-slate-800">
                        Contractor Regular Hours
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={8}
                        step={0.5}
                        value={disputeRegHours}
                        onChange={(e) => setDisputeRegHours(Number(e.target.value))}
                        className="min-h-[46px] w-full rounded-xl border border-rose-300 bg-white px-3 text-sm font-semibold"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-bold text-slate-800">
                        Contractor OT Hours
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={16}
                        step={0.5}
                        value={disputeOtHours}
                        onChange={(e) => setDisputeOtHours(Number(e.target.value))}
                        className="min-h-[46px] w-full rounded-xl border border-rose-300 bg-white px-3 text-sm font-semibold"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-bold text-slate-800">
                        Contractor Daily Wage (₹)
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={10}
                        value={disputeDailyWage}
                        onChange={(e) => setDisputeDailyWage(Number(e.target.value))}
                        className="min-h-[46px] w-full rounded-xl border border-rose-300 bg-white px-3 text-sm font-semibold"
                      />
                    </label>
                  </div>

                  <label className="mt-3 block">
                    <span className="mb-1 block text-xs font-bold text-slate-800">
                      Dispute Reason (Required)
                    </span>
                    <input
                      type="text"
                      value={disputeReason}
                      onChange={(e) => setDisputeReason(e.target.value)}
                      placeholder="e.g. Site closed at 5:30 PM, only 0.5 hr OT"
                      className="min-h-[46px] w-full rounded-xl border border-rose-300 bg-white px-3 text-sm font-semibold"
                    />
                  </label>

                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      disabled={!disputeReason.trim()}
                      onClick={() => submitDispute(entry.id)}
                      className="min-h-[46px] rounded-xl bg-rose-700 px-5 py-2 text-sm font-extrabold text-white hover:bg-rose-600 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      Submit Dispute
                    </button>
                  </div>
                </div>
              )}
            </article>
          )
        })}
      </section>
    </div>
  )
}
