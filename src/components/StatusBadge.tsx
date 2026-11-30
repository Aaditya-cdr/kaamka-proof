import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react'
import type { WorkEntryStatus } from '../types'

export function StatusBadge({ status }: { status: WorkEntryStatus }) {
  if (status === 'Confirmed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
        Confirmed
      </span>
    )
  }

  if (status === 'Disputed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-900">
        <AlertTriangle className="h-3.5 w-3.5 text-rose-700" />
        Disputed
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-950">
      <Clock className="h-3.5 w-3.5 text-amber-700" />
      Pending
    </span>
  )
}
