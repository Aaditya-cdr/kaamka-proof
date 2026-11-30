import { useEffect, useRef, useState } from 'react'
import {
  Calendar,
  Check,
  Clock,
  Coffee,
  Edit3,
  IndianRupee,
  Loader2,
  MapPin,
  Mic,
  Send,
  Settings2,
  Square,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type {
  AppSettings,
  ParsedWorkInput,
  PaymentRecord,
  WorkEntry,
  WorkerSubmission,
} from '../types'
import { answerFinancialQuestion, type AssistantReply } from '../utils/assistantEngine'
import {
  isSpeechSynthesisSupported,
  speakTextAloud,
  stopSpeakingAloud,
} from '../utils/speechOutput'
import { calculateWageBreakdown, formatINR } from '../utils/wageCalculator'
import {
  detectVoiceIntent,
  getWisprApiKey,
  isMicrophoneCaptureSupported,
  startWavRecorder,
  transcribeWithWisprFlow,
  type WavRecordingSession,
} from '../utils/wisprFlow'
import { parseWorkDictation } from '../utils/workParser'

interface SpeakWorkCardProps {
  entries: WorkEntry[]
  payments: PaymentRecord[]
  settings: AppSettings
  wisprKeyVersion?: number
  onSaveWorkEntry: (submission: WorkerSubmission) => void
  onOpenWisprGuide: () => void
}

interface BrowserSpeechRecognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition

const QUICK_SAMPLES = [
  {
    label: 'Log: Raj Builders (8h, ₹600)',
    text: 'Aaj main Raj Builders ki Sector 62 site par 8 ghante kaam kiya. Meri daily wage 600 rupaye hai.',
    method: 'wispr-flow' as const,
  },
  {
    label: 'Log: Sharma +2h OT (₹700)',
    text: 'Aaj Sharma Interiors ki DLF Phase 3 site par 8 ghante kaam aur 2 ghante overtime kiya, 30 min break tha. Daily wage 700 rupaye, 400 rupaye advance mila.',
    method: 'wispr-flow' as const,
  },
  {
    label: 'Ask: Kitna Pending Hai?',
    text: 'Mera kitna payment pending hai?',
    method: 'wispr-flow' as const,
  },
]

function getBrowserSpeechRecognition(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
  }
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null
}

export function SpeakWorkCard({
  entries,
  payments,
  settings,
  onSaveWorkEntry,
  onOpenWisprGuide,
}: SpeakWorkCardProps) {
  const inputRef = useRef<HTMLTextAreaElement | null>(null)
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null)
  const wavSessionRef = useRef<WavRecordingSession | null>(null)

  const [transcript, setTranscript] = useState('')
  const [inputMethod, setInputMethod] =
    useState<WorkerSubmission['inputMethod']>('wispr-flow')
  const [isListening, setIsListening] = useState(false)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [micLevel, setMicLevel] = useState(0)
  const [micError, setMicError] = useState<string | null>(null)

  const [draft, setDraft] = useState<ParsedWorkInput | null>(null)
  const [isEditingDetails, setIsEditingDetails] = useState(false)
  const [assistantReply, setAssistantReply] = useState<AssistantReply | null>(null)
  const [isSpeakingReply, setIsSpeakingReply] = useState(false)
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null)

  const wisprApiKey = getWisprApiKey()
  const browserSpeechCtor = getBrowserSpeechRecognition()
  const speechOutputSupported = isSpeechSynthesisSupported()

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop()
      wavSessionRef.current?.cancel()
    }
  }, [])

  const processTranscript = (
    rawText: string,
    method: WorkerSubmission['inputMethod'] = inputMethod,
  ) => {
    const trimmed = rawText.trim()
    if (!trimmed) return

    setSaveSuccessMsg(null)
    setMicError(null)
    setInputMethod(method)

    const intent = detectVoiceIntent(trimmed)
    if (intent === 'question') {
      const reply = answerFinancialQuestion(trimmed, entries, payments, settings)
      setDraft(null)
      setAssistantReply(reply)
      if (settings.speechReadAloud && speechOutputSupported) {
        speakTextAloud(reply.hinglishAnswer, {
          onStart: () => setIsSpeakingReply(true),
          onEnd: () => setIsSpeakingReply(false),
        })
      }
      return
    }

    setAssistantReply(null)
    const parsed = parseWorkDictation(trimmed)
    setDraft(parsed)
    setIsEditingDetails(false)
  }

  const stopListening = async () => {
    if (wavSessionRef.current) {
      const session = wavSessionRef.current
      wavSessionRef.current = null
      setIsListening(false)
      setMicLevel(0)
      setIsTranscribing(true)

      try {
        const { wavBase64 } = await session.stop()
        const knownContractors = Array.from(
          new Set(entries.map((e) => e.workerSubmission.contractorName)),
        )
        const result = await transcribeWithWisprFlow(wavBase64, wisprApiKey, knownContractors)
        if (!result.text) {
          setMicError('Kuch sunai nahi diya — dobara mic dabakar bolein.')
        } else {
          setTranscript(result.text)
          processTranscript(result.text, 'wispr-flow')
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Wispr Flow transcription failed.'
        setMicError(`${message} (Aap niche type ya Browser Mic bhi use kar sakte hain.)`)
      } finally {
        setIsTranscribing(false)
      }
      return
    }

    if (recognitionRef.current) {
      recognitionRef.current.stop()
      recognitionRef.current = null
    }
    setIsListening(false)
    setMicLevel(0)
  }

  const startBrowserSpeech = () => {
    if (!browserSpeechCtor) {
      setMicError(
        'Browser mic is unavailable here. Wispr Flow API key add karein, Wispr Desktop hotkey use karein, ya niche type karein.',
      )
      inputRef.current?.focus()
      return
    }

    try {
      const recognition = new browserSpeechCtor()
      recognition.lang = 'hi-IN'
      recognition.interimResults = false
      recognition.continuous = false

      recognition.onresult = (event) => {
        const spoken = Array.from(event.results)
          .map((res) => res[0]?.transcript ?? '')
          .join(' ')
          .trim()
        if (spoken) {
          setTranscript(spoken)
          processTranscript(spoken, 'browser-fallback')
        }
      }

      recognition.onerror = (event) => {
        setIsListening(false)
        setMicError(
          event.error === 'not-allowed'
            ? 'Mic permission denied. Please allow microphone access in browser settings.'
            : `Mic error (${event.error}). Dobara try karein ya niche type karein.`,
        )
      }

      recognition.onend = () => {
        setIsListening(false)
        recognitionRef.current = null
      }

      recognitionRef.current = recognition
      setMicError(null)
      setSaveSuccessMsg(null)
      setIsListening(true)
      recognition.start()
    } catch {
      setIsListening(false)
      setMicError('Could not start mic. Please check microphone permissions.')
    }
  }

  const handleMicToggle = async () => {
    if (isTranscribing) return
    if (isListening) {
      await stopListening()
      return
    }

    setMicError(null)
    setSaveSuccessMsg(null)

    // Primary path: Direct Wispr Flow API recording when API key is configured
    if (wisprApiKey && isMicrophoneCaptureSupported()) {
      try {
        const session = await startWavRecorder((level) => setMicLevel(level))
        wavSessionRef.current = session
        setIsListening(true)
        return
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Microphone access failed.'
        setMicError(message)
        return
      }
    }

    // Zero-config path: Browser SpeechRecognition (or prompt to focus box for Wispr Desktop)
    startBrowserSpeech()
  }

  const handleConfirmAndSave = () => {
    if (!draft) return

    const submission: WorkerSubmission = {
      workDate: draft.workDate,
      contractorName: draft.contractorName.trim() || 'Unspecified Contractor',
      worksite: draft.worksite.trim() || 'Unspecified Site',
      dailyWage: Math.max(0, Number(draft.dailyWage) || 0),
      regularHours: Math.min(8, Math.max(0, Number(draft.regularHours) || 0)),
      overtimeHours: Math.max(0, Number(draft.overtimeHours) || 0),
      breakMinutes: Math.max(0, Number(draft.breakMinutes) || 0),
      paymentAmount: Math.max(0, Number(draft.paymentAmount) || 0),
      rawTranscript: draft.rawTranscript || transcript.trim(),
      inputMethod,
      submittedAt: new Date().toISOString(),
    }

    onSaveWorkEntry(submission)
    setTranscript('')
    setDraft(null)
    setIsEditingDetails(false)
    setSaveSuccessMsg(
      `Saved! ${submission.contractorName} (${submission.workDate}) — report aur graph update ho gaye.`,
    )
  }

  const liveBreakdown = draft
    ? calculateWageBreakdown(
        draft.regularHours,
        draft.overtimeHours,
        draft.dailyWage,
        settings.overtimeMultiplier,
      )
    : null

  return (
    <section
      aria-labelledby="speak-work-heading"
      className="overflow-hidden rounded-3xl border-2 border-indigo-900 bg-white shadow-lg"
    >
      {/* Minimal Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-indigo-950 px-5 py-3.5 text-white">
        <div>
          <h2 id="speak-work-heading" className="text-base font-extrabold sm:text-lg">
            Mic On Karo &amp; Bolo · बोलकर हिसाब लिखें
          </h2>
          <p className="text-xs text-indigo-200">
            Kaam bolein ya hisaab puchhein — report &amp; graph turant banega
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenWisprGuide}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
            wisprApiKey
              ? 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-400/50 hover:bg-emerald-400/30'
              : 'bg-indigo-900 text-yellow-300 ring-1 ring-indigo-500 hover:bg-indigo-800'
          }`}
        >
          <Settings2 className="h-3.5 w-3.5" />
          {wisprApiKey ? 'Wispr Flow Connected' : 'Wispr Flow Setup / Key'}
        </button>
      </div>

      {/* Centerpiece Voice Mic Hero */}
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-indigo-50/90 to-white px-4 py-5 text-center ring-1 ring-indigo-100">
          <div className="relative flex items-center justify-center">
            {isListening && (
              <span
                aria-hidden="true"
                className="absolute h-28 w-28 animate-ping rounded-full bg-rose-400/30"
                style={{ transform: `scale(${1 + micLevel * 0.35})` }}
              />
            )}
            <button
              type="button"
              onClick={() => void handleMicToggle()}
              disabled={isTranscribing}
              aria-label={
                isListening
                  ? 'Stop voice recording'
                  : 'Start voice mic to speak work or ask report'
              }
              className={`relative z-10 flex h-24 w-24 flex-col items-center justify-center rounded-full shadow-lg transition active:scale-95 ${
                isTranscribing
                  ? 'cursor-wait bg-indigo-800 text-yellow-300'
                  : isListening
                    ? 'bg-rose-600 text-white ring-4 ring-rose-200 hover:bg-rose-500'
                    : 'bg-yellow-400 text-indigo-950 ring-4 ring-indigo-950/10 hover:bg-yellow-300'
              }`}
            >
              {isTranscribing ? (
                <Loader2 className="h-9 w-9 animate-spin" />
              ) : isListening ? (
                <Square className="h-8 w-8 fill-current" />
              ) : (
                <Mic className="h-10 w-10" />
              )}
            </button>
          </div>

          <p className="mt-3 text-base font-extrabold text-indigo-950">
            {isTranscribing
              ? 'Wispr Flow sun raha hai...'
              : isListening
                ? 'Bolte rahiye... Stop karne ke liye dabayein'
                : 'Mic Dabayein & Boliye'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {wisprApiKey
              ? 'Wispr Flow AI Voice Active (Hindi / Hinglish / English)'
              : 'Built-in Voice Mic + Wispr Flow Desktop Dictation Ready'}
          </p>

          {micError && (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800"
            >
              {micError}
            </p>
          )}
        </div>

        {/* Simple Text / Wispr Desktop Dictation Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            processTranscript(transcript, inputMethod)
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <label htmlFor="wispr-work-input" className="sr-only">
            Speak Your Work via Wispr Flow or type your workday details
          </label>
          <textarea
            id="wispr-work-input"
            ref={inputRef}
            rows={2}
            value={transcript}
            onChange={(e) => {
              setTranscript(e.target.value)
              setSaveSuccessMsg(null)
            }}
            placeholder='Ya yahan Wispr Flow hotkey / keyboard se likhein: "Aaj Raj Builders site par 8 ghante kaam, 600 rupaye"'
            className="min-h-[54px] flex-1 resize-none rounded-xl border-2 border-indigo-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-700 focus:bg-white"
          />
          <button
            type="submit"
            disabled={!transcript.trim()}
            className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-xl bg-indigo-950 px-5 text-sm font-extrabold text-yellow-300 shadow-sm transition hover:bg-indigo-900 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
          >
            <Send className="h-4 w-4" />
            Samjho
          </button>
        </form>

        {/* 1-Tap Quick Demo Voice Phrases */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
            Try Demo Voice:
          </span>
          {QUICK_SAMPLES.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => {
                setTranscript(sample.text)
                processTranscript(sample.text, sample.method)
              }}
              className="min-h-[38px] rounded-full border border-indigo-200 bg-indigo-50/70 px-3 py-1 text-xs font-bold text-indigo-950 hover:bg-indigo-100"
            >
              {sample.label}
            </button>
          ))}
        </div>

        {/* Save confirmation banner */}
        {saveSuccessMsg && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-sm font-bold text-emerald-900"
          >
            <Check className="h-5 w-5 shrink-0 text-emerald-700" />
            <span>{saveSuccessMsg}</span>
          </div>
        )}

        {/* Instant Voice Answer Card (if user asked a report question) */}
        {assistantReply && (
          <div
            aria-live="polite"
            className="rounded-2xl border-2 border-indigo-900 bg-indigo-950 p-4 text-white shadow-md"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs text-indigo-200">&ldquo;{assistantReply.question}&rdquo;</p>
                <h3 className="mt-0.5 text-lg font-extrabold text-yellow-300">
                  {assistantReply.headline}
                </h3>
              </div>
              {speechOutputSupported && (
                <button
                  type="button"
                  onClick={() => {
                    if (isSpeakingReply) {
                      stopSpeakingAloud()
                      setIsSpeakingReply(false)
                    } else {
                      speakTextAloud(assistantReply.hinglishAnswer, {
                        onStart: () => setIsSpeakingReply(true),
                        onEnd: () => setIsSpeakingReply(false),
                      })
                    }
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  {isSpeakingReply ? (
                    <>
                      <VolumeX className="h-4 w-4" /> Stop
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4 text-yellow-300" /> Suniye
                    </>
                  )}
                </button>
              )}
            </div>
            <p className="mt-2 text-sm text-indigo-50">{assistantReply.hinglishAnswer}</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {assistantReply.metrics.map((m) => (
                <div key={m.label} className="rounded-lg bg-indigo-900 px-3 py-2">
                  <p className="text-[10px] text-indigo-200">{m.label}</p>
                  <p className="text-sm font-extrabold text-white">{m.value}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Clean Extracted Confirmation Card — Saves on 1 Tap */}
        {draft && liveBreakdown && (
          <div
            aria-label="Review and confirm extracted work entry"
            className="notebook-paper rounded-2xl border-2 border-indigo-900 p-4 shadow-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-block rounded-full bg-amber-200 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-950">
                  Confirm &amp; Update Report
                </span>
                <h3 className="mt-1 text-base font-extrabold text-indigo-950">
                  {draft.contractorName} · {draft.worksite}
                </h3>
                <p className="text-xs font-semibold text-slate-600">
                  {draft.workDate} · {draft.regularHours}h regular
                  {draft.overtimeHours > 0 ? ` + ${draft.overtimeHours}h OT` : ''} · Wage{' '}
                  {formatINR(draft.dailyWage)}
                  {draft.paymentAmount > 0 ? ` · Advance ${formatINR(draft.paymentAmount)}` : ''}
                </p>
              </div>

              <div className="rounded-xl bg-indigo-950 px-3.5 py-2 text-right text-white">
                <p className="text-[10px] text-indigo-200">Aaj ki Kamai</p>
                <p className="text-xl font-black text-yellow-300">
                  {formatINR(liveBreakdown.totalEarnings)}
                </p>
              </div>
            </div>

            {/* Editable Fields (Always accessible via Edit toggle, or clean compact grid) */}
            <div className="mt-3 flex items-center justify-between border-t border-indigo-200/70 pt-2.5">
              <button
                type="button"
                onClick={() => setIsEditingDetails((v) => !v)}
                className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-bold text-indigo-800 hover:underline"
              >
                <Edit3 className="h-3.5 w-3.5" />
                {isEditingDetails ? 'Hide Edit Fields' : 'Edit Details (Hours / Wage / Date)'}
              </button>
            </div>

            {isEditingDetails && (
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 flex items-center gap-1 text-xs font-bold text-indigo-950">
                    <Calendar className="h-3.5 w-3.5" /> Work Date
                  </span>
                  <input
                    type="date"
                    value={draft.workDate}
                    onChange={(e) => setDraft({ ...draft, workDate: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-indigo-300 bg-white px-3 text-sm font-semibold"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 flex items-center gap-1 text-xs font-bold text-indigo-950">
                    <UserCheck className="h-3.5 w-3.5" /> Contractor Name
                  </span>
                  <input
                    type="text"
                    value={draft.contractorName}
                    onChange={(e) => setDraft({ ...draft, contractorName: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-indigo-300 bg-white px-3 text-sm font-semibold"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 flex items-center gap-1 text-xs font-bold text-indigo-950">
                    <MapPin className="h-3.5 w-3.5" /> Worksite
                  </span>
                  <input
                    type="text"
                    value={draft.worksite}
                    onChange={(e) => setDraft({ ...draft, worksite: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-indigo-300 bg-white px-3 text-sm font-semibold"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 flex items-center gap-1 text-xs font-bold text-indigo-950">
                    <IndianRupee className="h-3.5 w-3.5" /> Daily Wage (₹)
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={10}
                    value={draft.dailyWage}
                    onChange={(e) => setDraft({ ...draft, dailyWage: Number(e.target.value) })}
                    className="min-h-[42px] w-full rounded-xl border border-indigo-300 bg-white px-3 text-sm font-semibold"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 flex items-center gap-1 text-xs font-bold text-indigo-950">
                    <Clock className="h-3.5 w-3.5" /> Regular Hours
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={8}
                    step={0.5}
                    value={draft.regularHours}
                    onChange={(e) => setDraft({ ...draft, regularHours: Number(e.target.value) })}
                    className="min-h-[42px] w-full rounded-xl border border-indigo-300 bg-white px-3 text-sm font-semibold"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 flex items-center gap-1 text-xs font-bold text-indigo-950">
                    <Clock className="h-3.5 w-3.5 text-amber-600" /> Overtime Hours ({settings.overtimeMultiplier}x)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={16}
                    step={0.5}
                    value={draft.overtimeHours}
                    onChange={(e) => setDraft({ ...draft, overtimeHours: Number(e.target.value) })}
                    className="min-h-[42px] w-full rounded-xl border border-indigo-300 bg-white px-3 text-sm font-semibold"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 flex items-center gap-1 text-xs font-bold text-indigo-950">
                    <Coffee className="h-3.5 w-3.5" /> Break (min)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={240}
                    step={5}
                    value={draft.breakMinutes}
                    onChange={(e) => setDraft({ ...draft, breakMinutes: Number(e.target.value) })}
                    className="min-h-[42px] w-full rounded-xl border border-indigo-300 bg-white px-3 text-sm font-semibold"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 flex items-center gap-1 text-xs font-bold text-indigo-950">
                    <IndianRupee className="h-3.5 w-3.5 text-emerald-700" /> Advance / Paid Now (₹)
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    value={draft.paymentAmount}
                    onChange={(e) => setDraft({ ...draft, paymentAmount: Number(e.target.value) })}
                    className="min-h-[42px] w-full rounded-xl border border-indigo-300 bg-white px-3 text-sm font-semibold"
                  />
                </label>
              </div>
            )}

            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={handleConfirmAndSave}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-yellow-400 px-5 py-2.5 text-base font-extrabold text-indigo-950 shadow-sm hover:bg-yellow-300"
              >
                <Check className="h-5 w-5" />
                Sahi Hai, Save Karo
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraft(null)
                  inputRef.current?.focus()
                }}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
