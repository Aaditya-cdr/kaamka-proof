import { createDemoData, DEFAULT_SETTINGS } from '../data/demoData'
import type { AppSettings, PaymentRecord, WorkEntry } from '../types'

const STORAGE_KEYS = {
  entries: 'kaamka_proof_entries_v1',
  payments: 'kaamka_proof_payments_v1',
  settings: 'kaamka_proof_settings_v1',
  initialized: 'kaamka_proof_initialized_v1',
} as const

export interface StoredState {
  entries: WorkEntry[]
  payments: PaymentRecord[]
  settings: AppSettings
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function loadStoredState(): StoredState {
  try {
    const initialized = localStorage.getItem(STORAGE_KEYS.initialized)
    if (!initialized) {
      const demo = createDemoData()
      saveStoredState(demo)
      return demo
    }

    const entries = safeParse<WorkEntry[]>(localStorage.getItem(STORAGE_KEYS.entries), [])
    const payments = safeParse<PaymentRecord[]>(localStorage.getItem(STORAGE_KEYS.payments), [])
    const settings = {
      ...DEFAULT_SETTINGS,
      ...safeParse<Partial<AppSettings>>(localStorage.getItem(STORAGE_KEYS.settings), {}),
    }

    return { entries, payments, settings }
  } catch {
    return createDemoData()
  }
}

export function saveStoredState(state: StoredState): void {
  try {
    localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(state.entries))
    localStorage.setItem(STORAGE_KEYS.payments, JSON.stringify(state.payments))
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(state.settings))
    localStorage.setItem(STORAGE_KEYS.initialized, 'true')
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function resetToDemoData(): StoredState {
  const demo = createDemoData()
  saveStoredState(demo)
  return demo
}

export function clearStoredData(): StoredState {
  const empty: StoredState = {
    entries: [],
    payments: [],
    settings: { ...DEFAULT_SETTINGS },
  }
  saveStoredState(empty)
  return empty
}
