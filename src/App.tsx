import { useEffect, useState } from 'react'
import {
  BookOpenCheck,
  Database,
  HardHat,
  NotebookTabs,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react'
import { ContractorView } from './components/ContractorView'
import { HisaabLedger } from './components/HisaabLedger'
import { WisprSetupModal } from './components/WisprSetupModal'
import { WorkerDashboard } from './components/WorkerDashboard'
import type {
  AppSettings,
  AppTab,
  PaymentRecord,
  WorkEntry,
  WorkerSubmission,
} from './types'
import {
  loadStoredState,
  resetToDemoData,
  saveStoredState,
} from './utils/storage'

const NAV_ITEMS: Array<{
  id: AppTab
  label: string
  hindiLabel: string
  Icon: typeof BookOpenCheck
}> = [
  { id: 'mera-kaam', label: 'Mera Kaam', hindiLabel: 'मेरा काम', Icon: BookOpenCheck },
  { id: 'hisaab', label: 'Hisaab', hindiLabel: 'हिसाब', Icon: NotebookTabs },
  { id: 'thekedar', label: 'Thekedar', hindiLabel: 'ठेकेदार', Icon: HardHat },
]

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function App() {
  const [initialState] = useState(() => loadStoredState())
  const [activeTab, setActiveTab] = useState<AppTab>('mera-kaam')
  const [entries, setEntries] = useState<WorkEntry[]>(initialState.entries)
  const [payments, setPayments] = useState<PaymentRecord[]>(initialState.payments)
  const [settings, setSettings] = useState<AppSettings>(initialState.settings)
  const [isWisprGuideOpen, setIsWisprGuideOpen] = useState(false)
  const [wisprKeyVersion, setWisprKeyVersion] = useState(0)
  const [bannerMessage, setBannerMessage] = useState<string | null>(null)

  useEffect(() => {
    saveStoredState({ entries, payments, settings })
  }, [entries, payments, settings])

  const handleSaveWorkEntry = (submission: WorkerSubmission) => {
    const newEntryId = createId('entry')
    const newEntry: WorkEntry = {
      id: newEntryId,
      status: 'Pending',
      workerSubmission: submission,
    }

    setEntries((prev) => [newEntry, ...prev])

    if (submission.paymentAmount > 0) {
      const paymentRecord: PaymentRecord = {
        id: createId('pay'),
        date: submission.workDate,
        contractorName: submission.contractorName,
        amount: submission.paymentAmount,
        mode: 'Cash',
        recordedBy: 'Worker',
        note: `Recorded during work entry at ${submission.worksite}`,
        linkedEntryId: newEntryId,
        createdAt: submission.submittedAt,
      }
      setPayments((prev) => [paymentRecord, ...prev])
    }
  }

  const handleAddPayment = (payment: Omit<PaymentRecord, 'id' | 'createdAt'>) => {
    const newPayment: PaymentRecord = {
      ...payment,
      id: createId('pay'),
      createdAt: new Date().toISOString(),
    }
    setPayments((prev) => [newPayment, ...prev])
  }

  const handleConfirmEntry = (entryId: string) => {
    setEntries((prev) =>
      prev.map((entry) => {
        if (entry.id !== entryId) return entry
        return {
          ...entry,
          status: 'Confirmed',
          contractorReview: {
            status: 'Confirmed',
            contractorName: entry.workerSubmission.contractorName,
            confirmedRegularHours: entry.workerSubmission.regularHours,
            confirmedOvertimeHours: entry.workerSubmission.overtimeHours,
            confirmedDailyWage: entry.workerSubmission.dailyWage,
            reviewedAt: new Date().toISOString(),
          },
        }
      }),
    )
  }

  const handleDisputeEntry = (
    entryId: string,
    dispute: {
      regularHours: number
      overtimeHours: number
      dailyWage: number
      reason: string
    },
  ) => {
    setEntries((prev) =>
      prev.map((entry) => {
        if (entry.id !== entryId) return entry
        return {
          ...entry,
          status: 'Disputed',
          contractorReview: {
            status: 'Disputed',
            contractorName: entry.workerSubmission.contractorName,
            confirmedRegularHours: dispute.regularHours,
            confirmedOvertimeHours: dispute.overtimeHours,
            confirmedDailyWage: dispute.dailyWage,
            disputeReason: dispute.reason,
            reviewedAt: new Date().toISOString(),
          },
        }
      }),
    )
  }

  const handleUpdateSettings = (next: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...next }))
  }

  const handleLoadOrResetDemo = (action: 'load' | 'reset') => {
    const demo = resetToDemoData()
    setEntries(demo.entries)
    setPayments(demo.payments)
    setSettings(demo.settings)
    setBannerMessage(
      action === 'load'
        ? 'Demo Data loaded: 6 workdays, 2 payments, 2 contractors, 1 disputed entry.'
        : 'Demo Data reset to original sample records.',
    )
  }

  return (
    <div className="min-h-screen bg-slate-100 pb-24 text-slate-900 md:pb-10">
      {/* Top Indigo App Bar */}
      <header className="sticky top-0 z-30 border-b-4 border-yellow-400 bg-indigo-950 text-white shadow-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-yellow-400 text-indigo-950 shadow">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight sm:text-xl">KAAMKA PROOF</h1>
              <p className="text-xs font-medium text-indigo-200">
                Every Workday Deserves Proof.
              </p>
            </div>
          </div>

          {/* Desktop Tab Bar */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-1.5 md:flex">
            {NAV_ITEMS.map(({ id, label, hindiLabel, Icon }) => {
              const isActive = activeTab === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex min-h-[46px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
                    isActive
                      ? 'bg-yellow-400 text-indigo-950 shadow-sm'
                      : 'text-indigo-100 hover:bg-indigo-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                  <span className="text-xs opacity-80">· {hindiLabel}</span>
                </button>
              )
            })}
          </nav>

          {/* Demo Data Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleLoadOrResetDemo('load')}
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-indigo-400/50 bg-indigo-900 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-800"
            >
              <Database className="h-3.5 w-3.5 text-yellow-300" />
              Load Demo Data
            </button>
            <button
              type="button"
              onClick={() => handleLoadOrResetDemo('reset')}
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-indigo-400/50 bg-indigo-900 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-800"
            >
              <RotateCcw className="h-3.5 w-3.5 text-yellow-300" />
              Reset Demo Data
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6">
        {bannerMessage && (
          <div
            role="status"
            className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-indigo-300 bg-indigo-50 px-4 py-3 text-xs font-bold text-indigo-950"
          >
            <span>{bannerMessage}</span>
            <button
              type="button"
              onClick={() => setBannerMessage(null)}
              className="min-h-[46px] px-2 text-indigo-700 underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'mera-kaam' && (
          <WorkerDashboard
            entries={entries}
            payments={payments}
            settings={settings}
            wisprKeyVersion={wisprKeyVersion}
            onSaveWorkEntry={handleSaveWorkEntry}
            onOpenWisprGuide={() => setIsWisprGuideOpen(true)}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'hisaab' && (
          <HisaabLedger
            entries={entries}
            payments={payments}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onAddPayment={handleAddPayment}
          />
        )}

        {activeTab === 'thekedar' && (
          <ContractorView
            entries={entries}
            payments={payments}
            settings={settings}
            onConfirmEntry={handleConfirmEntry}
            onDisputeEntry={handleDisputeEntry}
            onRecordContractorPayment={handleAddPayment}
          />
        )}
      </main>

      {/* Mobile Sticky Bottom Navigation (46px+ touch targets) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t-2 border-indigo-900 bg-white px-2 py-1.5 shadow-[0_-4px_12px_rgba(15,23,42,0.08)] md:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-3 gap-1.5">
          {NAV_ITEMS.map(({ id, label, hindiLabel, Icon }) => {
            const isActive = activeTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[50px] flex-col items-center justify-center rounded-xl px-2 py-1 text-xs font-extrabold transition ${
                  isActive
                    ? 'bg-indigo-950 text-yellow-300 shadow-sm'
                    : 'text-slate-700 hover:bg-indigo-50'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="mt-0.5 leading-none">{label}</span>
                <span className="text-[10px] font-semibold opacity-75">{hindiLabel}</span>
              </button>
            )
          })}
        </div>
      </nav>

      <WisprSetupModal
        isOpen={isWisprGuideOpen}
        onClose={() => setIsWisprGuideOpen(false)}
        onKeyChanged={() => setWisprKeyVersion((v) => v + 1)}
      />
    </div>
  )
}

export default App
