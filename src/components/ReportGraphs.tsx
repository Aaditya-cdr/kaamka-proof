import { useMemo, useState } from 'react'
import { BarChart3, PieChart, Volume2, VolumeX } from 'lucide-react'
import type { AppSettings, PaymentRecord, WorkEntry } from '../types'
import {
  isSpeechSynthesisSupported,
  speakTextAloud,
  stopSpeakingAloud,
} from '../utils/speechOutput'
import {
  calculateDashboardSummary,
  calculateEntryEarnings,
  formatINR,
  getEntryEffectiveValues,
} from '../utils/wageCalculator'

interface ReportGraphsProps {
  entries: WorkEntry[]
  payments: PaymentRecord[]
  settings: AppSettings
}

interface DayChartPoint {
  date: string
  shortLabel: string
  regularEarnings: number
  overtimeEarnings: number
  totalEarnings: number
  regularHours: number
  overtimeHours: number
  contractors: string[]
}

interface ContractorBarPoint {
  contractor: string
  earned: number
  paid: number
  pending: number
  days: number
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-')
  if (parts.length !== 3) return isoDate
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const monthIdx = Number(parts[1]) - 1
  const day = Number(parts[2])
  return `${day} ${months[monthIdx] ?? parts[1]}`
}

export function ReportGraphs({ entries, payments, settings }: ReportGraphsProps) {
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [isSpeaking, setIsSpeaking] = useState(false)

  const summary = useMemo(
    () => calculateDashboardSummary(entries, payments, settings.overtimeMultiplier),
    [entries, payments, settings.overtimeMultiplier],
  )

  const dailySeries = useMemo<DayChartPoint[]>(() => {
    const byDate = new Map<string, DayChartPoint>()
    const sorted = [...entries].sort((a, b) =>
      a.workerSubmission.workDate.localeCompare(b.workerSubmission.workDate),
    )

    for (const entry of sorted) {
      const date = entry.workerSubmission.workDate
      const breakdown = calculateEntryEarnings(entry, settings.overtimeMultiplier)
      const effective = getEntryEffectiveValues(entry)
      const existing = byDate.get(date) ?? {
        date,
        shortLabel: formatShortDate(date),
        regularEarnings: 0,
        overtimeEarnings: 0,
        totalEarnings: 0,
        regularHours: 0,
        overtimeHours: 0,
        contractors: [],
      }

      existing.regularEarnings += breakdown.regularEarnings
      existing.overtimeEarnings += breakdown.overtimeEarnings
      existing.totalEarnings += breakdown.totalEarnings
      existing.regularHours += effective.regularHours
      existing.overtimeHours += effective.overtimeHours
      if (!existing.contractors.includes(entry.workerSubmission.contractorName)) {
        existing.contractors.push(entry.workerSubmission.contractorName)
      }
      byDate.set(date, existing)
    }

    return Array.from(byDate.values()).slice(-10)
  }, [entries, settings.overtimeMultiplier])

  const contractorBars = useMemo<ContractorBarPoint[]>(() => {
    const map = new Map<string, ContractorBarPoint>()
    for (const entry of entries) {
      const name = entry.workerSubmission.contractorName.trim() || 'Unknown'
      const earned = calculateEntryEarnings(entry, settings.overtimeMultiplier).totalEarnings
      const current = map.get(name) ?? { contractor: name, earned: 0, paid: 0, pending: 0, days: 0 }
      current.earned += earned
      current.days += 1
      map.set(name, current)
    }
    for (const payment of payments) {
      const name = payment.contractorName.trim() || 'Unknown'
      const current = map.get(name) ?? { contractor: name, earned: 0, paid: 0, pending: 0, days: 0 }
      current.paid += payment.amount
      map.set(name, current)
    }
    return Array.from(map.values())
      .map((c) => ({
        ...c,
        earned: Math.round(c.earned),
        paid: Math.round(c.paid),
        pending: Math.round(c.earned - c.paid),
      }))
      .sort((a, b) => b.earned - a.earned)
  }, [entries, payments, settings.overtimeMultiplier])

  const activePoint =
    dailySeries.find((d) => d.date === selectedDay) ??
    dailySeries[dailySeries.length - 1] ??
    null

  const maxDayTotal = Math.max(100, ...dailySeries.map((d) => d.totalEarnings))
  const receivedPct =
    summary.totalEarnings > 0
      ? Math.min(100, Math.round((summary.paymentReceived / summary.totalEarnings) * 100))
      : 0

  const speechSupported = isSpeechSynthesisSupported()
  const handleToggleListen = () => {
    if (isSpeaking) {
      stopSpeakingAloud()
      setIsSpeaking(false)
      return
    }
    const text = `Aapki kul kamai ${summary.totalEarnings} rupaye hai. ${summary.paymentReceived} rupaye mil chuke hain, aur ${summary.pendingPayment} rupaye baaki hain. Kul ${summary.totalWorkingDays} din kaam aur ${summary.totalOvertimeHours} ghante overtime hua hai.`
    speakTextAloud(text, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    })
  }

  // SVG Donut ring geometry
  const radius = 44
  const circumference = 2 * Math.PI * radius
  const receivedArc = (receivedPct / 100) * circumference

  return (
    <section aria-label="Kamai Report aur Graphs" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-indigo-950 sm:text-xl">
            Aapki Report &amp; Graphs · आपकी रिपोर्ट
          </h2>
          <p className="text-xs text-slate-500">
            Har voice entry save hote hi report aur graph turant update hote hain
          </p>
        </div>

        {speechSupported && (
          <button
            type="button"
            onClick={handleToggleListen}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold shadow-sm transition ${
              isSpeaking
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'border border-indigo-200 bg-white text-indigo-950 hover:bg-indigo-50'
            }`}
          >
            {isSpeaking ? (
              <>
                <VolumeX className="h-4 w-4" /> Audio Roko
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-indigo-700" /> Report Suno
              </>
            )}
          </button>
        )}
      </div>

      {/* 4 Clean Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-bold text-slate-500">Kul Kamai · Earned</p>
          <p className="mt-1 text-2xl font-black text-indigo-950">
            {formatINR(summary.totalEarnings)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {summary.totalWorkingDays} din · {summary.totalOvertimeHours}h OT
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-sm">
          <p className="text-xs font-bold text-emerald-800">Mila Paisa · Received</p>
          <p className="mt-1 text-2xl font-black text-emerald-900">
            {formatINR(summary.paymentReceived)}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700">{receivedPct}% received</p>
        </div>

        <div className="rounded-2xl border-2 border-indigo-900 bg-indigo-950 p-4 text-white shadow-sm">
          <p className="text-xs font-bold text-indigo-200">Baaki Paisa · Pending</p>
          <p className="mt-1 text-2xl font-black text-yellow-300">
            {formatINR(summary.pendingPayment)}
          </p>
          <p className="mt-0.5 text-[11px] text-indigo-200">
            {summary.confirmedCount} Confirmed · {summary.disputedCount} Disputed
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 shadow-sm">
          <p className="text-xs font-bold text-amber-900">Overtime Rate</p>
          <p className="mt-1 text-2xl font-black text-amber-950">
            {summary.totalOvertimeHours} hrs
          </p>
          <p className="mt-0.5 text-[11px] text-amber-800">{settings.overtimeMultiplier}x multiplier</p>
        </div>
      </div>

      {/* Graphs Grid */}
      {entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-indigo-300 bg-white p-8 text-center text-sm text-slate-600">
          Mic on karke apna pehla kaam bolein — turant yahan aapki daily earnings aur payment graphs
          dikhayi denge.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Daily Earnings & Overtime Stacked Bar Chart */}
          <div className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm lg:col-span-7 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-indigo-700" />
                <h3 className="text-sm font-extrabold text-indigo-950 sm:text-base">
                  Rozana Kamai Graph · Daily Earnings
                </h3>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-bold text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-indigo-900" /> Regular
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Overtime
                </span>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <svg
                role="img"
                aria-label="Daily earnings and overtime bar chart"
                viewBox={`0 0 ${Math.max(360, dailySeries.length * 64)} 200`}
                className="h-52 w-full min-w-[340px]"
              >
                {/* Horizontal gridlines */}
                {[0.25, 0.5, 0.75, 1].map((step) => {
                  const y = 160 - step * 125
                  return (
                    <line
                      key={step}
                      x1={10}
                      x2={Math.max(350, dailySeries.length * 64 - 10)}
                      y1={y}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray="4 4"
                    />
                  )
                })}

                {dailySeries.map((point, index) => {
                  const slotWidth = Math.max(54, Math.floor(Math.max(360, dailySeries.length * 64) / dailySeries.length))
                  const barWidth = Math.min(36, slotWidth - 16)
                  const x = index * slotWidth + (slotWidth - barWidth) / 2
                  const regHeight = Math.max(
                    point.regularEarnings > 0 ? 4 : 0,
                    (point.regularEarnings / maxDayTotal) * 125,
                  )
                  const otHeight = Math.max(
                    point.overtimeEarnings > 0 ? 4 : 0,
                    (point.overtimeEarnings / maxDayTotal) * 125,
                  )
                  const regY = 160 - regHeight
                  const otY = regY - otHeight
                  const isSelected = activePoint?.date === point.date

                  return (
                    <g
                      key={point.date}
                      onClick={() => setSelectedDay(point.date)}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <rect
                          x={x - 5}
                          y={20}
                          width={barWidth + 10}
                          height={150}
                          rx={8}
                          fill="#eef2ff"
                        />
                      )}

                      {/* Regular earnings bar */}
                      <rect
                        x={x}
                        y={regY}
                        width={barWidth}
                        height={regHeight}
                        rx={point.overtimeEarnings > 0 ? 2 : 5}
                        fill={isSelected ? '#312e81' : '#4338ca'}
                      />

                      {/* Overtime earnings bar stacked on top */}
                      {point.overtimeEarnings > 0 && (
                        <rect
                          x={x}
                          y={otY}
                          width={barWidth}
                          height={otHeight}
                          rx={4}
                          fill="#f59e0b"
                        />
                      )}

                      {/* Value label */}
                      <text
                        x={x + barWidth / 2}
                        y={Math.max(14, otY - 6)}
                        textAnchor="middle"
                        className="fill-indigo-950 text-[10px] font-bold"
                      >
                        ₹{Math.round(point.totalEarnings)}
                      </text>

                      {/* Date label */}
                      <text
                        x={x + barWidth / 2}
                        y={182}
                        textAnchor="middle"
                        className={`text-[10px] font-semibold ${
                          isSelected ? 'fill-indigo-950' : 'fill-slate-500'
                        }`}
                      >
                        {point.shortLabel}
                      </text>
                    </g>
                  )
                })}
              </svg>
            </div>

            {activePoint && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-indigo-50 px-3.5 py-2.5 text-xs text-indigo-950">
                <div>
                  <span className="font-extrabold">{activePoint.shortLabel}</span> ·{' '}
                  <span>{activePoint.contractors.join(', ')}</span>
                </div>
                <div className="font-bold">
                  {activePoint.regularHours}h reg
                  {activePoint.overtimeHours > 0 ? ` + ${activePoint.overtimeHours}h OT` : ''} ={' '}
                  <span className="text-indigo-800">{formatINR(activePoint.totalEarnings)}</span>
                </div>
              </div>
            )}
          </div>

          {/* Payment Donut & Contractor Breakdown */}
          <div className="space-y-4 lg:col-span-5">
            {/* Donut Card */}
            <div className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center gap-2">
                <PieChart className="h-5 w-5 text-emerald-700" />
                <h3 className="text-sm font-extrabold text-indigo-950 sm:text-base">
                  Payment Status Graph
                </h3>
              </div>

              <div className="mt-3 flex items-center gap-4">
                <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
                  <svg viewBox="0 0 110 110" className="h-28 w-28 -rotate-90">
                    <circle
                      cx={55}
                      cy={55}
                      r={radius}
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth={12}
                    />
                    <circle
                      cx={55}
                      cy={55}
                      r={radius}
                      fill="none"
                      stroke="#10b981"
                      strokeWidth={12}
                      strokeDasharray={`${receivedArc} ${circumference}`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute text-center">
                    <p className="text-lg font-black text-indigo-950">{receivedPct}%</p>
                    <p className="text-[10px] font-bold text-slate-500">Mila</p>
                  </div>
                </div>

                <div className="flex-1 space-y-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2">
                    <span className="font-bold text-emerald-900">Mila (Paid)</span>
                    <span className="font-black text-emerald-800">
                      {formatINR(summary.paymentReceived)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2">
                    <span className="font-bold text-amber-900">Baaki (Pending)</span>
                    <span className="font-black text-amber-900">
                      {formatINR(summary.pendingPayment)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Contractor Breakdown Bars */}
            <div className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm sm:p-5">
              <h3 className="text-sm font-extrabold text-indigo-950">
                Thekedar Hisaab Graph · By Contractor
              </h3>
              <div className="mt-3 space-y-3">
                {contractorBars.map((c) => {
                  const paidPct = c.earned > 0 ? Math.min(100, Math.round((c.paid / c.earned) * 100)) : 0
                  return (
                    <div key={c.contractor} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-extrabold text-indigo-950">
                          {c.contractor}{' '}
                          <span className="font-normal text-slate-500">({c.days}d)</span>
                        </span>
                        <span className="font-bold text-slate-700">
                          Baaki:{' '}
                          <span className="text-indigo-900">{formatINR(c.pending)}</span> /{' '}
                          {formatINR(c.earned)}
                        </span>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full bg-amber-100">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{ width: `${paidPct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
