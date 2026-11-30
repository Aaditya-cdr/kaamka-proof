import { useRef, useState } from 'react'
import { MessageCircleQuestion, Send, Volume2, VolumeX } from 'lucide-react'
import type { AppSettings, PaymentRecord, WorkEntry } from '../types'
import { answerFinancialQuestion, type AssistantReply } from '../utils/assistantEngine'
import {
  isSpeechSynthesisSupported,
  speakTextAloud,
  stopSpeakingAloud,
} from '../utils/speechOutput'

interface VoiceAssistantCardProps {
  entries: WorkEntry[]
  payments: PaymentRecord[]
  settings: AppSettings
}

const SUGGESTED_QUESTIONS = [
  'Mera kitna payment pending hai?',
  'Maine kitne din kaam kiya?',
  'Is mahine meri total earning kitni hai?',
  'Kitna overtime hua?',
]

export function VoiceAssistantCard({
  entries,
  payments,
  settings,
}: VoiceAssistantCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [question, setQuestion] = useState('')
  const [reply, setReply] = useState<AssistantReply | null>(null)
  const [isSpeaking, setIsSpeaking] = useState(false)

  const speechSupported = isSpeechSynthesisSupported()

  const askQuestion = (q: string) => {
    const trimmed = q.trim()
    if (!trimmed) return

    const computed = answerFinancialQuestion(trimmed, entries, payments, settings)
    setReply(computed)
    setQuestion(trimmed)

    if (settings.speechReadAloud && speechSupported) {
      speakTextAloud(computed.hinglishAnswer, {
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      })
    }
  }

  return (
    <section
      aria-labelledby="assistant-heading"
      className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-900">
            <MessageCircleQuestion className="h-5 w-5" />
          </div>
          <div>
            <h2 id="assistant-heading" className="text-base font-extrabold text-indigo-950 sm:text-lg">
              Puchho Hisaab · Voice Financial Assistant
            </h2>
            <p className="text-xs text-slate-600">
              Dictate with Wispr Flow in the box below · Answers come from your saved ledger
            </p>
          </div>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          askQuestion(question)
        }}
        className="mt-3 flex flex-col gap-2 sm:flex-row"
      >
        <label htmlFor="assistant-question-input" className="sr-only">
          Ask a financial question using Wispr Flow dictation
        </label>
        <input
          id="assistant-question-input"
          ref={inputRef}
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Focus & dictate via Wispr Flow: Mera kitna payment pending hai?"
          className="min-h-[48px] flex-1 rounded-xl border-2 border-indigo-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-700 focus:bg-white"
        />
        <button
          type="submit"
          disabled={!question.trim()}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-yellow-400 px-5 py-2.5 text-sm font-extrabold text-indigo-950 hover:bg-yellow-300 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
        >
          <Send className="h-4 w-4" />
          Jawab Pao
        </button>
      </form>

      {/* Quick question pills */}
      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => askQuestion(q)}
            className="min-h-[46px] rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-semibold text-indigo-950 hover:bg-indigo-100"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Answer Panel */}
      {reply && (
        <div
          aria-live="polite"
          className="mt-4 rounded-xl border-2 border-indigo-900 bg-indigo-950 p-4 text-white"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-indigo-200">
                Sawal: &ldquo;{reply.question}&rdquo;
              </p>
              <h3 className="mt-1 text-lg font-extrabold text-yellow-300">{reply.headline}</h3>
            </div>

            {speechSupported && (
              <div className="flex items-center gap-2">
                {isSpeaking ? (
                  <button
                    type="button"
                    onClick={() => {
                      stopSpeakingAloud()
                      setIsSpeaking(false)
                    }}
                    className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-rose-500 px-3 py-2 text-xs font-bold text-white hover:bg-rose-400"
                  >
                    <VolumeX className="h-4 w-4" /> Stop Audio
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      speakTextAloud(reply.hinglishAnswer, {
                        onStart: () => setIsSpeaking(true),
                        onEnd: () => setIsSpeaking(false),
                      })
                    }
                    className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-indigo-800 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    <Volume2 className="h-4 w-4 text-yellow-300" /> Suniye (Read Aloud)
                  </button>
                )}
              </div>
            )}
          </div>

          <p className="mt-2 text-sm leading-relaxed text-white">{reply.hinglishAnswer}</p>
          <p className="mt-1 text-xs text-indigo-200">{reply.englishAnswer}</p>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {reply.metrics.map((m) => (
              <div key={m.label} className="rounded-lg bg-indigo-900/90 px-3 py-2">
                <p className="text-[11px] text-indigo-200">{m.label}</p>
                <p className="text-sm font-extrabold text-white">{m.value}</p>
              </div>
            ))}
          </div>

          <p className="mt-2.5 text-[11px] text-indigo-300">
            {speechSupported
              ? 'Audio output uses Browser SpeechSynthesis (output only; Wispr Flow handles voice input).'
              : 'SpeechSynthesis audio output is unavailable in this browser.'}
          </p>
        </div>
      )}
    </section>
  )
}
