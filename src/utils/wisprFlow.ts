const WISPR_KEY_STORAGE = 'kaamka_wispr_api_key_v1'
const DEFAULT_WISPR_PROXY_URL = '/api/wispr/dash/api'
const DIRECT_WISPR_API_URL = 'https://platform-api.wisprflow.ai/api/v1/dash/api'
const TARGET_SAMPLE_RATE = 16000

export interface WisprTranscriptionResult {
  text: string
  detectedLanguage?: string
  totalTimeMs?: number
}

export interface WavRecordingSession {
  stop: () => Promise<{ wavBase64: string; durationMs: number }>
  cancel: () => void
}

export function getWisprApiKey(): string {
  try {
    const stored = localStorage.getItem(WISPR_KEY_STORAGE)?.trim()
    if (stored) return stored
  } catch {
    // Ignore storage errors in restricted contexts
  }

  const envKey = (import.meta.env.VITE_WISPR_FLOW_API_KEY as string | undefined)?.trim()
  if (envKey && envKey !== 'your_wispr_flow_api_key_here') {
    return envKey
  }
  return ''
}

export function saveWisprApiKey(apiKey: string): void {
  const trimmed = apiKey.trim()
  try {
    if (trimmed) {
      localStorage.setItem(WISPR_KEY_STORAGE, trimmed)
    } else {
      localStorage.removeItem(WISPR_KEY_STORAGE)
    }
  } catch {
    // Ignore storage errors
  }
}

export function hasWisprApiKey(): boolean {
  return getWisprApiKey().length > 0
}

export function downsampleFloat32(
  samples: Float32Array,
  sourceRate: number,
  targetRate = TARGET_SAMPLE_RATE,
): Float32Array {
  if (sourceRate === targetRate || samples.length === 0) {
    return samples
  }
  const ratio = sourceRate / targetRate
  const outputLength = Math.max(1, Math.round(samples.length / ratio))
  const result = new Float32Array(outputLength)

  for (let i = 0; i < outputLength; i++) {
    const exactPos = i * ratio
    const low = Math.floor(exactPos)
    const high = Math.min(samples.length - 1, low + 1)
    const frac = exactPos - low
    result[i] = samples[low] * (1 - frac) + samples[high] * frac
  }
  return result
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...slice)
  }
  return btoa(binary)
}

/**
 * Encodes raw Float32 mono audio into a base64 16kHz 16-bit PCM WAV string
 * matching Wispr Flow's REST API audio specification.
 */
export function encodeFloat32ToWavBase64(
  samples: Float32Array,
  sourceSampleRate: number,
): string {
  const resampled = downsampleFloat32(samples, sourceSampleRate, TARGET_SAMPLE_RATE)
  const dataLength = resampled.length * 2
  const buffer = new ArrayBuffer(44 + dataLength)
  const view = new DataView(buffer)

  const writeString = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) {
      view.setUint8(offset + i, value.charCodeAt(i))
    }
  }

  writeString(0, 'RIFF')
  view.setUint32(4, 36 + dataLength, true)
  writeString(8, 'WAVE')
  writeString(12, 'fmt ')
  view.setUint32(16, 16, true) // PCM fmt chunk size
  view.setUint16(20, 1, true) // PCM format
  view.setUint16(22, 1, true) // Mono
  view.setUint32(24, TARGET_SAMPLE_RATE, true)
  view.setUint32(28, TARGET_SAMPLE_RATE * 2, true) // ByteRate
  view.setUint16(32, 2, true) // BlockAlign
  view.setUint16(34, 16, true) // BitsPerSample
  writeString(36, 'data')
  view.setUint32(40, dataLength, true)

  let offset = 44
  for (let i = 0; i < resampled.length; i++) {
    const clamped = Math.max(-1, Math.min(1, resampled[i]))
    const int16 = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff
    view.setInt16(offset, Math.round(int16), true)
    offset += 2
  }

  return uint8ArrayToBase64(new Uint8Array(buffer))
}

export function isMicrophoneCaptureSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof window !== 'undefined' &&
    Boolean(window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
  )
}

export async function startWavRecorder(
  onLevel?: (level: number) => void,
): Promise<WavRecordingSession> {
  if (!isMicrophoneCaptureSupported()) {
    throw new Error('Microphone capture is not supported in this browser.')
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
    },
  })

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const audioContext = new AudioCtx()
  const source = audioContext.createMediaStreamSource(stream)
  const processor = audioContext.createScriptProcessor(4096, 1, 1)

  const chunks: Float32Array[] = []
  let totalSamples = 0
  const startedAt = Date.now()
  let closed = false

  processor.onaudioprocess = (event) => {
    if (closed) return
    const input = event.inputBuffer.getChannelData(0)
    const copy = new Float32Array(input.length)
    copy.set(input)
    chunks.push(copy)
    totalSamples += copy.length

    if (onLevel) {
      let sumSquares = 0
      for (let i = 0; i < copy.length; i++) {
        sumSquares += copy[i] * copy[i]
      }
      const rms = Math.sqrt(sumSquares / copy.length)
      onLevel(Math.min(1, rms * 5))
    }
  }

  source.connect(processor)
  processor.connect(audioContext.destination)

  const cleanup = async () => {
    if (closed) return
    closed = true
    processor.disconnect()
    source.disconnect()
    stream.getTracks().forEach((track) => track.stop())
    if (audioContext.state !== 'closed') {
      await audioContext.close().catch(() => undefined)
    }
  }

  return {
    stop: async () => {
      await cleanup()
      const merged = new Float32Array(totalSamples)
      let pos = 0
      for (const chunk of chunks) {
        merged.set(chunk, pos)
        pos += chunk.length
      }
      const wavBase64 = encodeFloat32ToWavBase64(merged, audioContext.sampleRate)
      return {
        wavBase64,
        durationMs: Date.now() - startedAt,
      }
    },
    cancel: () => {
      void cleanup()
    },
  }
}

export async function transcribeWithWisprFlow(
  wavBase64: string,
  apiKey = getWisprApiKey(),
  dictionaryContext: string[] = [],
): Promise<WisprTranscriptionResult> {
  if (!apiKey) {
    throw new Error('Wispr Flow API key is not configured.')
  }

  const payload = JSON.stringify({
    audio: wavBase64,
    language: ['hi', 'en'],
    context: {
      app: { name: 'KAAMKA PROOF', type: 'other' },
      dictionary_context: [
        'Raj Builders',
        'Sharma Interiors',
        'Sector 62',
        'DLF Phase 3',
        'overtime',
        'ghante',
        'rupaye',
        'advance',
        'thekedar',
        'hisaab',
        ...dictionaryContext,
      ],
    },
  })

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  }

  let response = await fetch(DEFAULT_WISPR_PROXY_URL, {
    method: 'POST',
    headers,
    body: payload,
  }).catch(() => null)

  // If the dev proxy isn't present (e.g. static hosting), retry direct endpoint
  if (!response || response.status === 404 || response.status === 405) {
    response = await fetch(DIRECT_WISPR_API_URL, {
      method: 'POST',
      headers,
      body: payload,
    })
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => '')
    throw new Error(
      `Wispr Flow API error (${response.status}): ${errorText || response.statusText}`,
    )
  }

  const data = (await response.json()) as {
    text?: string
    detected_language?: string
    total_time?: number
  }

  return {
    text: (data.text ?? '').trim(),
    detectedLanguage: data.detected_language,
    totalTimeMs: data.total_time,
  }
}

/**
 * Classifies spoken Hindi/Hinglish/English input as either a financial question
 * (to answer with the live ledger + report) or a new workday log entry.
 */
export function detectVoiceIntent(transcript: string): 'question' | 'work-entry' {
  const trimmed = transcript.trim()
  const lower = trimmed.toLowerCase()

  const hasWorkLogSignal =
    /(\d+\s*(ghante|ghanta|hrs?|hours?))|(\d+\s*(rupaye|rs|₹))|(\b(daily wage|dihadi|dihaadi|wage)\b)|(\bsite\s*par\b)/i.test(
      lower,
    )

  const hasQuestionSignal =
    trimmed.includes('?') ||
    /\b(kitna|kitne|kitni|kya|kab|kaise|how much|how many|batao|bataiye|show report|report|pending|baaki|baki)\b/i.test(
      lower,
    ) ||
    /कितना|कितने|कितनी|क्या|बताओ/.test(trimmed)

  if (hasQuestionSignal && !hasWorkLogSignal) {
    return 'question'
  }
  return 'work-entry'
}
