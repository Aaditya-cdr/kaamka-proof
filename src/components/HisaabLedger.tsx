import { useState } from 'react'
import { IndianRupee, NotebookTabs, PlusCircle, SlidersHorizontal, Wallet } from 'lucide-react'
import type { AppSettings, PaymentRecord, WorkEntry, WorkEntryStatus } from '../types'
import {
  buildLedgerRows,
  calculateDashboardSummary,
  calculateWorkerClaimedEarnings,
  formatINR,
} from '../utils/wageCalculator'
import { toLocalDateISO } from '../utils/workParser'
import { StatusBadge } from './StatusBadge'

interface HisaabLedgerProps {
  entries: WorkEntry[]
  payments: PaymentRecord[]
  settings: AppSettings
  onUpdateSettings: (next: Partial<AppSettings>) => void
  onAddPayment: (payment: Omit<PaymentRecord, 'id' | 'createdAt'>) => void
}

export function HisaabLedger({
  entries,
  payments,
  settings,
  onUpdateSettings,
  onAddPayment,
}: HisaabLedgerProps) {
  const [contractorFilter, setContractorFilter] = useState<string>('ALL')
  const [statusFilter, setStatusFilter] = useState<'ALL' | WorkEntryStatus>('ALL')

  const contractors = Array.from(
    new Set([
      ...entries.map((e) => e.workerSubmission.contractorName),
      ...payments.map((p) => p.contractorName),
    ]),
  ).filter(Boolean)

  const [payContractor, setPayContractor] = useState(contractors[0] ?? 'Raj Builders')
  const [payAmount, setPayAmount] = useState('')
  const [payDate, setPayDate] = useState(() => toLocalDateISO(new Date()))
  const [payMode, setPayMode] = useState<PaymentRecord['mode']>('UPI')
  const [payNote, setPayNote] = useState('')

  const filteredEntries =
    contractorFilter === 'ALL'
      ? entries
      : entries.filter((e) => e.workerSubmission.contractorName === contractorFilter)

  const filteredPayments =
    contractorFilter === 'ALL'
      ? payments
      : payments.filter((p) => p.contractorName === contractorFilter)

  const summary = calculateDashboardSummary(
    filteredEntries,
    filteredPayments,
    settings.overtimeMultiplier,
  )

  const ledgerRows = buildLedgerRows(
    filteredEntries,
    filteredPayments,
    settings.overtimeMultiplier,
  ).filter((row) => (statusFilter === 'ALL' ? true : row.entry.status === statusFilter))

  const handleRecordWorkerPayment = (e: React.FormEvent) => {
    e.preventDefault()
    const amountNum = Number(payAmount)
    if (!Number.isFinite(amountNum) || amountNum <= 0) return

    onAddPayment({
      contractorName: payContractor.trim() || 'Unspecified Contractor',
      amount: amountNum,
      date: payDate,
      mode: payMode,
      recordedBy: 'Worker',
      note: payNote.trim() || 'Payment recorded by worker in Hisaab ledger',
    })
    setPayAmount('')
    setPayNote('')
  }

  return (
    <div className="space-y-6">
      {/* Header + Overtime Multiplier Config */}
      <section className="rounded-2xl border-2 border-indigo-900 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-950 text-yellow-300">
              <NotebookTabs className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-indigo-950">
                Hisaab Khata · डिजिटल खाता बही
              </h2>
              <p className="text-xs text-slate-600">
                Complete workday, overtime, payment, and pending balance ledger
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5">
            <SlidersHorizontal className="h-4 w-4 text-indigo-800" />
            <label htmlFor="ot-multiplier-select" className="text-xs font-bold text-indigo-950">
              Overtime Multiplier:
            </label>
            <select
              id="ot-multiplier-select"
              value={settings.overtimeMultiplier}
              onChange={(e) => onUpdateSettings({ overtimeMultiplier: Number(e.target.value) })}
              className="min-h-[46px] rounded-lg border border-indigo-300 bg-white px-3 text-sm font-bold text-indigo-950"
            >
              <option value={1.5}>1.5x</option>
              <option value={2}>2x (Default)</option>
              <option value={2.5}>2.5x</option>
              <option value={3}>3x</option>
            </select>
          </div>
        </div>

        {/* Summary Bar */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
            <p className="text-xs font-semibold text-slate-500">Total Earned</p>
            <p className="text-lg font-extrabold text-indigo-950">
              {formatINR(summary.totalEarnings)}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-3 ring-1 ring-emerald-200">
            <p className="text-xs font-semibold text-emerald-800">Payments Received</p>
            <p className="text-lg font-extrabold text-emerald-900">
              {formatINR(summary.paymentReceived)}
            </p>
          </div>
          <div className="rounded-xl bg-indigo-950 p-3 text-white">
            <p className="text-xs font-semibold text-indigo-200">Pending Balance</p>
            <p className="text-lg font-extrabold text-yellow-300">
              {formatINR(summary.pendingPayment)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
            <p className="text-xs font-semibold text-slate-500">Days / Overtime</p>
            <p className="text-lg font-extrabold text-indigo-950">
              {summary.totalWorkingDays}d · {summary.totalOvertimeHours}h OT
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by contractor"
            value={contractorFilter}
            onChange={(e) => setContractorFilter(e.target.value)}
            className="min-h-[46px] rounded-xl border border-indigo-200 bg-white px-3 text-sm font-semibold text-indigo-950"
          >
            <option value="ALL">All Contractors ({contractors.length})</option>
            {contractors.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | WorkEntryStatus)}
            className="min-h-[46px] rounded-xl border border-indigo-200 bg-white px-3 text-sm font-semibold text-indigo-950"
          >
            <option value="ALL">All Statuses</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Pending">Pending</option>
            <option value="Disputed">Disputed</option>
          </select>
        </div>
      </section>

      {/* Work & Balance Ledger */}
      <section className="overflow-hidden rounded-2xl border border-indigo-200 bg-white shadow-sm">
        <div className="border-b border-indigo-100 bg-indigo-50 px-4 py-3 sm:px-6">
          <h3 className="text-base font-extrabold text-indigo-950">
            Workday Ledger ({ledgerRows.length} entries)
          </h3>
        </div>

        {ledgerRows.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">
            No work entries match this filter.
          </p>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-indigo-200 bg-slate-50 text-xs font-bold uppercase text-slate-600">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Contractor &amp; Site</th>
                    <th className="px-4 py-3">Hours</th>
                    <th className="px-4 py-3">Wage Breakdown</th>
                    <th className="px-4 py-3">Paid (Allocated)</th>
                    <th className="px-4 py-3">Running Pending</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {ledgerRows.map((row) => {
                    const ws = row.entry.workerSubmission
                    const workerClaim = calculateWorkerClaimedEarnings(
                      row.entry,
                      settings.overtimeMultiplier,
                    )
                    return (
                      <tr key={row.entry.id} className="hover:bg-amber-50/30">
                        <td className="whitespace-nowrap px-4 py-3 font-bold text-indigo-950">
                          {ws.workDate}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{ws.contractorName}</div>
                          <div className="text-xs text-slate-500">{ws.worksite}</div>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                          <div>
                            {row.effectiveRegularHours}h reg
                            {row.effectiveOvertimeHours > 0
                              ? ` + ${row.effectiveOvertimeHours}h OT`
                              : ''}
                          </div>
                          {ws.breakMinutes > 0 && (
                            <div className="text-slate-500">{ws.breakMinutes}m break</div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-extrabold text-indigo-950">
                            {formatINR(row.earnings.totalEarnings)}
                          </div>
                          <div className="text-xs text-slate-500">
                            {formatINR(row.effectiveDailyWage)}/day (Reg{' '}
                            {formatINR(row.earnings.regularEarnings)} + OT{' '}
                            {formatINR(row.earnings.overtimeEarnings)})
                          </div>
                          {row.entry.status === 'Disputed' && row.entry.contractorReview && (
                            <div className="mt-1 rounded bg-rose-50 px-2 py-1 text-[11px] text-rose-900">
                              Worker claimed {formatINR(workerClaim.totalEarnings)} · Contractor:{' '}
                              {row.entry.contractorReview.confirmedRegularHours}h +{' '}
                              {row.entry.contractorReview.confirmedOvertimeHours}h OT
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-bold text-emerald-700">
                          {formatINR(row.entryPaid)}
                        </td>
                        <td className="px-4 py-3 font-extrabold text-indigo-950">
                          {formatINR(row.runningPending)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={row.entry.status} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Notebook Cards */}
            <div className="divide-y divide-indigo-100 md:hidden">
              {ledgerRows.map((row) => {
                const ws = row.entry.workerSubmission
                return (
                  <div key={row.entry.id} className="notebook-paper space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-indigo-700">{ws.workDate}</p>
                        <p className="font-extrabold text-indigo-950">{ws.contractorName}</p>
                        <p className="text-xs text-slate-600">{ws.worksite}</p>
                      </div>
                      <StatusBadge status={row.entry.status} />
                    </div>
                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-white/90 p-2.5 text-xs ring-1 ring-slate-200">
                      <div>
                        <span className="text-slate-500">Earned</span>
                        <p className="font-extrabold text-indigo-950">
                          {formatINR(row.earnings.totalEarnings)}
                        </p>
                      </div>
                      <div>
                        <span className="text-slate-500">Paid</span>
                        <p className="font-extrabold text-emerald-700">
                          {formatINR(row.entryPaid)}
                        </p>
                      </div>
                      <div>
                        <span className="text-slate-500">Bal Due</span>
                        <p className="font-extrabold text-indigo-950">
                          {formatINR(row.runningPending)}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </section>

      {/* Payments Section + Record Payment */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-emerald-700" />
            <h3 className="text-base font-extrabold text-indigo-950">
              Payment Records · मिला हुआ पैसा ({filteredPayments.length})
            </h3>
          </div>

          <div className="mt-3 space-y-2.5">
            {filteredPayments.length === 0 ? (
              <p className="text-sm text-slate-500">No payments recorded yet.</p>
            ) : (
              filteredPayments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-500">
                      {payment.date} · {payment.mode} · by {payment.recordedBy}
                    </p>
                    <p className="font-extrabold text-indigo-950">{payment.contractorName}</p>
                    <p className="text-xs text-slate-600">{payment.note}</p>
                  </div>
                  <p className="text-lg font-extrabold text-emerald-800">
                    +{formatINR(payment.amount)}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-center gap-2">
            <PlusCircle className="h-5 w-5 text-indigo-700" />
            <h3 className="text-base font-extrabold text-indigo-950">
              Record Payment Received · मिला पैसा लिखें
            </h3>
          </div>

          <form onSubmit={handleRecordWorkerPayment} className="mt-3 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-slate-700">Contractor</span>
                <input
                  type="text"
                  value={payContractor}
                  onChange={(e) => setPayContractor(e.target.value)}
                  required
                  className="min-h-[46px] w-full rounded-xl border border-indigo-200 px-3 text-sm font-semibold"
                />
              </label>

              <label className="block">
                <span className="mb-1 flex items-center gap-1 text-xs font-bold text-slate-700">
                  <IndianRupee className="h-3.5 w-3.5" /> Amount (₹)
                </span>
                <input
                  type="number"
                  min={1}
                  step={10}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="e.g. 500"
                  required
                  className="min-h-[46px] w-full rounded-xl border border-indigo-200 px-3 text-sm font-semibold"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-slate-700">Date</span>
                <input
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  required
                  className="min-h-[46px] w-full rounded-xl border border-indigo-200 px-3 text-sm font-semibold"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-slate-700">Payment Mode</span>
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
            </div>

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-700">Note</span>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="e.g. Weekly settlement"
                className="min-h-[46px] w-full rounded-xl border border-indigo-200 px-3 text-sm font-semibold"
              />
            </label>

            <button
              type="submit"
              className="min-h-[46px] w-full rounded-xl bg-yellow-400 px-4 py-2.5 text-sm font-extrabold text-indigo-950 hover:bg-yellow-300"
            >
              Save Payment Record
            </button>
          </form>
        </section>
      </div>
    </div>
  )
}
