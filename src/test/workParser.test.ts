import { describe, expect, it } from 'vitest'
import { parseWorkDictation } from '../utils/workParser'

describe('parseWorkDictation (Hindi / Hinglish / English parser)', () => {
  const fixedNow = new Date(2026, 10, 30, 12, 0, 0) // 2026-11-30

  it('parses the canonical Hinglish example accurately', () => {
    const input =
      'Aaj main Raj Builders ki Sector 62 site par 8 ghante kaam kiya. Meri daily wage 600 rupaye hai.'
    const parsed = parseWorkDictation(input, fixedNow)

    expect(parsed.workDate).toBe('2026-11-30')
    expect(parsed.contractorName).toBe('Raj Builders')
    expect(parsed.worksite).toBe('Sector 62')
    expect(parsed.regularHours).toBe(8)
    expect(parsed.overtimeHours).toBe(0)
    expect(parsed.dailyWage).toBe(600)
    expect(parsed.breakMinutes).toBe(0)
    expect(parsed.paymentAmount).toBe(0)
  })

  it('extracts overtime, break duration, yesterday date, and advance payment', () => {
    const input =
      'Kal Sharma Interiors ki DLF Phase 3 site par 8 ghante kaam aur 2 ghante overtime kiya, 30 min break tha. Daily wage 700 rupaye, 400 rupaye advance mila.'
    const parsed = parseWorkDictation(input, fixedNow)

    expect(parsed.workDate).toBe('2026-11-29')
    expect(parsed.contractorName).toBe('Sharma Interiors')
    expect(parsed.worksite).toBe('DLF Phase 3')
    expect(parsed.regularHours).toBe(8)
    expect(parsed.overtimeHours).toBe(2)
    expect(parsed.breakMinutes).toBe(30)
    expect(parsed.dailyWage).toBe(700)
    expect(parsed.paymentAmount).toBe(400)
  })

  it('splits total hours > 8 into regular 8h + overtime when overtime is not stated separately', () => {
    const input =
      'Today I worked for Verma Constructions at Noida Phase 2 for 10 hours. Daily wage is 800.'
    const parsed = parseWorkDictation(input, fixedNow)

    expect(parsed.workDate).toBe('2026-11-30')
    expect(parsed.contractorName).toBe('Verma Constructions')
    expect(parsed.worksite).toBe('Noida Phase 2')
    expect(parsed.regularHours).toBe(8)
    expect(parsed.overtimeHours).toBe(2)
    expect(parsed.dailyWage).toBe(800)
  })

  it('handles Devanagari Hindi dictation', () => {
    const input =
      'आज मैंने Raj Builders की Sector 62 साइट पर 8 घंटे काम किया। मेरी दिहाड़ी 600 रुपये है।'
    const parsed = parseWorkDictation(input, fixedNow)

    expect(parsed.workDate).toBe('2026-11-30')
    expect(parsed.contractorName).toBe('Raj Builders')
    expect(parsed.worksite).toBe('Sector 62')
    expect(parsed.regularHours).toBe(8)
    expect(parsed.dailyWage).toBe(600)
  })
})
