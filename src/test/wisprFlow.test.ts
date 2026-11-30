import { describe, expect, it } from 'vitest'
import {
  detectVoiceIntent,
  downsampleFloat32,
  encodeFloat32ToWavBase64,
} from '../utils/wisprFlow'

describe('wisprFlow utilities', () => {
  it('encodes Float32 audio into a valid 16kHz RIFF/WAVE base64 payload', () => {
    const samples = new Float32Array(4800).fill(0.25)
    const base64 = encodeFloat32ToWavBase64(samples, 48000)

    const binary = atob(base64)
    expect(binary.slice(0, 4)).toBe('RIFF')
    expect(binary.slice(8, 12)).toBe('WAVE')
    // 4800 samples at 48kHz -> 1600 samples at 16kHz -> 3200 bytes PCM + 44 byte header
    expect(binary.length).toBe(44 + 1600 * 2)
  })

  it('downsamples cleanly when source rate matches target rate', () => {
    const samples = new Float32Array([0.1, -0.2, 0.3])
    expect(downsampleFloat32(samples, 16000, 16000)).toBe(samples)
  })

  it('routes spoken questions vs workday logs accurately', () => {
    expect(detectVoiceIntent('Mera kitna payment pending hai?')).toBe('question')
    expect(detectVoiceIntent('Maine kitne din kaam kiya')).toBe('question')
    expect(detectVoiceIntent('Is mahine ki report batao')).toBe('question')

    expect(
      detectVoiceIntent(
        'Aaj main Raj Builders ki Sector 62 site par 8 ghante kaam kiya. Daily wage 600 rupaye hai.',
      ),
    ).toBe('work-entry')
  })
})
