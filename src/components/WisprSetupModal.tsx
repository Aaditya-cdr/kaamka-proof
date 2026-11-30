import { useState } from 'react'
import { CheckCircle2, KeyRound, Laptop, Smartphone, Trash2, X } from 'lucide-react'
import { getWisprApiKey, saveWisprApiKey } from '../utils/wisprFlow'

interface WisprSetupModalProps {
  isOpen: boolean
  onClose: () => void
  onKeyChanged?: () => void
}

export function WisprSetupModal({ isOpen, onClose, onKeyChanged }: WisprSetupModalProps) {
  const [apiKeyInput, setApiKeyInput] = useState(() => getWisprApiKey())
  const [savedNotice, setSavedNotice] = useState<string | null>(null)

  if (!isOpen) return null

  const activeKey = getWisprApiKey()

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault()
    saveWisprApiKey(apiKeyInput)
    setSavedNotice(
      apiKeyInput.trim()
        ? 'Wispr Flow API key saved! Mic button will now transcribe through Wispr Flow.'
        : 'Wispr Flow API key cleared. Using Browser Mic / Desktop Wispr Flow.',
    )
    onKeyChanged?.()
  }

  const handleClearKey = () => {
    setApiKeyInput('')
    saveWisprApiKey('')
    setSavedNotice('API key removed. Using Browser Mic / Desktop Wispr Flow.')
    onKeyChanged?.()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-indigo-950/60 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wispr-guide-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-2xl border-2 border-indigo-900 bg-white shadow-2xl sm:rounded-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-indigo-100 bg-indigo-950 px-4 py-3 text-white sm:px-6">
          <div>
            <h2 id="wispr-guide-title" className="text-lg font-bold">
              Wispr Flow Voice Setup
            </h2>
            <p className="text-xs text-indigo-200">
              Connect Wispr Flow API Key or use Wispr Flow Desktop / Mobile
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-indigo-900 text-white hover:bg-indigo-800"
            aria-label="Close Wispr Flow setup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-4 text-sm text-slate-700 sm:p-6">
          {/* Wispr Flow Platform API Key Configuration */}
          <form
            onSubmit={handleSaveKey}
            className="rounded-xl border-2 border-indigo-200 bg-indigo-50/70 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-indigo-950">
                <KeyRound className="h-4 w-4 text-indigo-700" />
                <h3>Wispr Flow API Key (Optional)</h3>
              </div>
              {activeKey ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Active
                </span>
              ) : (
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                  Browser Mic Mode
                </span>
              )}
            </div>

            <p className="mt-1.5 text-xs text-slate-600">
              Paste your Wispr Flow API key to transcribe mic audio directly through{' '}
              <code className="rounded bg-white px-1 py-0.5 text-[11px]">platform-api.wisprflow.ai</code>
              . Stored locally in your browser.
            </p>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                type="password"
                value={apiKeyInput}
                onChange={(e) => {
                  setApiKeyInput(e.target.value)
                  setSavedNotice(null)
                }}
                placeholder="Paste Wispr Flow API Key..."
                aria-label="Wispr Flow API Key"
                className="min-h-[44px] flex-1 rounded-xl border border-indigo-300 bg-white px-3 text-sm font-medium text-slate-900"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-indigo-950 px-4 py-2 text-xs font-bold text-yellow-300 hover:bg-indigo-900"
              >
                Save Key
              </button>
              {activeKey && (
                <button
                  type="button"
                  onClick={handleClearKey}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </button>
              )}
            </div>

            {savedNotice && (
              <p className="mt-2 text-xs font-bold text-emerald-800">{savedNotice}</p>
            )}
          </form>

          {/* Desktop / Mobile App Shortcut */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center gap-2 font-bold text-indigo-950">
                <Laptop className="h-4 w-4 text-indigo-700" />
                <h3>Wispr Flow Desktop</h3>
              </div>
              <p className="mt-1.5 text-xs text-slate-600">
                Tap inside the input box, press your Wispr Flow hotkey (e.g. <code>Fn</code>), and
                speak naturally in Hindi, Hinglish, or English.
              </p>
            </section>

            <section className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center gap-2 font-bold text-indigo-950">
                <Smartphone className="h-4 w-4 text-indigo-700" />
                <h3>Mobile / Built-in Mic</h3>
              </div>
              <p className="mt-1.5 text-xs text-slate-600">
                Simply tap the big <strong>Mic On Karo &amp; Bolo</strong> button on the home screen
                to record directly from your phone or PC mic.
              </p>
            </section>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] w-full rounded-xl bg-yellow-400 px-4 py-2.5 text-sm font-extrabold text-indigo-950 shadow-sm hover:bg-yellow-300"
          >
            Done · बंद करें
          </button>
        </div>
      </div>
    </div>
  )
}
