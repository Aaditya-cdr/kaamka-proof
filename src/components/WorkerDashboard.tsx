import { ArrowRight, MapPin } from 'lucide-react'
import type { AppSettings, AppTab, PaymentRecord, WorkEntry, WorkerSubmission } from '../types'
import { calculateEntryEarnings, formatINR } from '../utils/wageCalculator'
import { ReportGraphs } from './ReportGraphs'
import { SpeakWorkCard } from './SpeakWorkCard'
import { StatusBadge } from './StatusBadge'

interface WorkerDashboardProps {
  entries: WorkEntry[]
  payments: PaymentRecord[]
  settings: AppSettings
  wisprKeyVersion?: number
  onSaveWorkEntry: (submission: WorkerSubmission) => void
  onOpenWisprGuide: () => void
  onNavigateTab: (tab: AppTab) => void
}

export function WorkerDashboard({
  entries,
  payments,
  settings,
  wisprKeyVersion,
  onSaveWorkEntry,
  onOpenWisprGuide,
  onNavigateTab,
}: WorkerDashboardProps) {
  const recentEntries = [...entries]
    .sort(
      (a, b) =>
        b.workerSubmission.workDate.localeCompare(a.workerSubmission.workDate) ||
        b.workerSubmission.submittedAt.localeCompare(a.workerSubmission.submittedAt),
    )
    .slice(0, 6)

  return (
    <div className="space-y-6">
      {/* 1. Simple Mic-First Voice Input (Wispr Flow + Built-in Mic) */}
      <SpeakWorkCard
        entries={entries}
        payments={payments}
        settings={settings}
        wisprKeyVersion={wisprKeyVersion}
        onSaveWorkEntry={onSaveWorkEntry}
        onOpenWisprGuide={onOpenWisprGuide}
      />

      {/* 2. Live Report & Visual Graphs */}
      <ReportGraphs entries={entries} payments={payments} settings={settings} />

      {/* 3. Recent Work Proof */}
      <section aria-labelledby="recent-entries-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="recent-entries-heading" className="text-lg font-extrabold text-indigo-950">
            Recent Work Entries · हाल का काम ({entries.length})
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('hisaab')}
            className="inline-flex min-h-[42px] items-center gap-1 rounded-xl px-3 text-xs font-bold text-indigo-800 hover:bg-indigo-50"
          >
            Full Ledger <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {recentEntries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-indigo-300 bg-white p-6 text-center text-sm text-slate-600">
            Abhi koi workday darj nahi hai. Upar Mic dabakar apna pehla kaam bolein.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {recentEntries.map((entry) => {
              const breakdown = calculateEntryEarnings(entry, settings.overtimeMultiplier)
              const ws = entry.workerSubmission
              return (
                <article
                  key={entry.id}
                  className="notebook-paper notebook-margin rounded-r-2xl border border-indigo-200 p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-indigo-700">{ws.workDate}</p>
                      <h3 className="text-base font-extrabold text-indigo-950">
                        {ws.contractorName}
                      </h3>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                        <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                        {ws.worksite}
                      </p>
                    </div>
                    <div className="text-right">
                      <StatusBadge status={entry.status} />
                      <p className="mt-1.5 text-lg font-extrabold text-indigo-950">
                        {formatINR(breakdown.totalEarnings)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-slate-700">
                    <span className="rounded-lg bg-white/90 px-2.5 py-1 ring-1 ring-slate-200">
                      {ws.regularHours}h regular
                    </span>
                    {ws.overtimeHours > 0 && (
                      <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-900 ring-1 ring-amber-200">
                        +{ws.overtimeHours}h OT ({settings.overtimeMultiplier}x)
                      </span>
                    )}
                    <span className="rounded-lg bg-white/90 px-2.5 py-1 ring-1 ring-slate-200">
                      Wage: {formatINR(ws.dailyWage)}/day
                    </span>
                  </div>

                  {entry.status === 'Disputed' && entry.contractorReview && (
                    <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-950">
                      <p className="font-bold">
                        Thekedar Dispute (Worker original record preserved):
                      </p>
                      <p className="mt-0.5">
                        Contractor claimed: {entry.contractorReview.confirmedRegularHours}h reg +{' '}
                        {entry.contractorReview.confirmedOvertimeHours}h OT @{' '}
                        {formatINR(entry.contractorReview.confirmedDailyWage)}
                      </p>
                      {entry.contractorReview.disputeReason && (
                        <p className="mt-0.5 italic">
                          Reason: &ldquo;{entry.contractorReview.disputeReason}&rdquo;
                        </p>
                      )}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
