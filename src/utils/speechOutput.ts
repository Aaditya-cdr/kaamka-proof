export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function speakTextAloud(
  text: string,
  options?: { onStart?: () => void; onEnd?: () => void },
): boolean {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    return false
  }

  try {
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    const voices = window.speechSynthesis.getVoices()
    const preferredVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('hi-in')) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('en'))

    if (preferredVoice) {
      utterance.voice = preferredVoice
      utterance.lang = preferredVoice.lang
    } else {
      utterance.lang = 'hi-IN'
    }

    utterance.rate = 0.95
    utterance.pitch = 1
    utterance.onstart = () => options?.onStart?.()
    utterance.onend = () => options?.onEnd?.()
    utterance.onerror = () => options?.onEnd?.()

    window.speechSynthesis.speak(utterance)
    return true
  } catch {
    options?.onEnd?.()
    return false
  }
}

export function stopSpeakingAloud(): void {
  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel()
    } catch {
      // Ignore cleanup errors
    }
  }
}
