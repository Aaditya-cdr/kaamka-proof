import type { ParsedWorkInput } from '../types'

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
}

const HINDI_NUMBER_WORDS: Record<string, string> = {
  ek: '1',
  do: '2',
  teen: '3',
  chaar: '4',
  char: '4',
  paanch: '5',
  panch: '5',
  chhah: '6',
  che: '6',
  saat: '7',
  aath: '8',
  ath: '8',
  nau: '9',
  das: '10',
  gyarah: '11',
  barah: '12',
  pandrah: '15',
  bees: '20',
  tees: '30',
  pachas: '50',
  dedh: '1.5',
  dhai: '2.5',
  aadha: '0.5',
  aadhe: '0.5',
}

const DEVANAGARI_PHRASE_MAP: Array<[RegExp, string]> = [
  [/आज/g, 'aaj'],
  [/कल/g, 'kal'],
  [/परसों/g, 'parso'],
  [/मैंने|मैं/g, 'main'],
  [/मेरी|मेरा/g, 'meri'],
  [/घंटे|घंटा|घन्टे/g, 'ghante'],
  [/मिनट/g, 'min'],
  [/रुपये|रुपए|रूपये/g, 'rupaye'],
  [/दिहाड़ी|मजदूरी/g, 'daily wage'],
  [/ओवरटाइम/g, 'overtime'],
  [/ब्रेक|लंच/g, 'break'],
  [/एडवांस/g, 'advance'],
  [/पेमेंट/g, 'payment'],
  [/मिला|मिले|मिली/g, 'mila'],
  [/दिया|दिए/g, 'diya'],
  [/काम किया|काम/g, 'kaam kiya'],
  [/साइट/g, 'site'],
  [/ठेकेदार/g, 'thekedar'],
  [/की/g, 'ki'],
  [/के/g, 'ke'],
  [/का/g, 'ka'],
  [/पर/g, 'par'],
  [/में/g, 'mein'],
  [/से/g, 'se'],
  [/और/g, 'aur'],
  [/है/g, 'hai'],
]

export function toLocalDateISO(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addDays(base: Date, deltaDays: number): Date {
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate())
  next.setDate(next.getDate() + deltaDays)
  return next
}

function normalizeTranscript(raw: string): string {
  let text = raw.trim()

  text = text.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch)

  for (const [pattern, replacement] of DEVANAGARI_PHRASE_MAP) {
    text = text.replace(pattern, replacement)
  }

  // Replace Hindi number words only when followed by a unit/currency/time keyword
  text = text.replace(
    /\b(ek|do|teen|chaar|char|paanch|panch|chhah|che|saat|aath|ath|nau|das|gyarah|barah|pandrah|bees|tees|pachas|dedh|dhai|aadha|aadhe)\b(?=\s*(?:ghante|ghanta|hours?|hrs?|hr|min|minutes?|sau|hazaar|hajar|rupaye|rupees|rs|overtime|break|lunch))/gi,
    (match) => HINDI_NUMBER_WORDS[match.toLowerCase()] ?? match,
  )

  // Convert simple "6 sau" or "1 hazaar" phrases
  text = text.replace(/\b(\d+(?:\.\d+)?)\s*sau\b/gi, (_, num: string) => String(Number(num) * 100))
  text = text.replace(
    /\b(\d+(?:\.\d+)?)\s*(?:hazaar|hajar)\b/gi,
    (_, num: string) => String(Number(num) * 1000),
  )

  return text.replace(/\s+/g, ' ').trim()
}

function extractWorkDate(normalized: string, now: Date): { workDate: string; noted?: string } {
  const lower = normalized.toLowerCase()

  const isoMatch = normalized.match(/\b(20\d{2}-\d{2}-\d{2})\b/)
  if (isoMatch) {
    return { workDate: isoMatch[1] }
  }

  const dmyMatch = normalized.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/)
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0')
    const month = dmyMatch[2].padStart(2, '0')
    return { workDate: `${dmyMatch[3]}-${month}-${day}` }
  }

  if (/\b(parso|parson|day before yesterday)\b/i.test(lower)) {
    return { workDate: toLocalDateISO(addDays(now, -2)) }
  }

  if (/\b(kal|yesterday|beeta kal)\b/i.test(lower)) {
    return { workDate: toLocalDateISO(addDays(now, -1)) }
  }

  if (/\b(aaj|today)\b/i.test(lower)) {
    return { workDate: toLocalDateISO(now) }
  }

  return {
    workDate: toLocalDateISO(now),
    noted: 'Date not spoken — defaulted to today',
  }
}

function cleanEntityName(raw: string): string {
  let cleaned = raw
    .replace(/[.,!?]+$/g, '')
    .replace(
      /^(?:aaj|kal|parso|today|yesterday|main|maine|hum|humne|i|we|worked|work|kaam|kiya|ki|ke|ka|for|with|under|at|on|in|from|meri|mera|hamari|hamara|contractor|thekedar|site)\b[\s,:-]*/gi,
      '',
    )
    .trim()

  // Repeat once in case two filler words appeared consecutively (e.g., "aaj main")
  cleaned = cleaned
    .replace(
      /^(?:aaj|kal|parso|today|yesterday|main|maine|hum|humne|i|we|worked|work|kaam|kiya|ki|ke|ka|for|with|under|at|on|in|from|meri|mera|contractor|thekedar)\b[\s,:-]*/gi,
      '',
    )
    .replace(/\b(?:site|project|ki|ke|ka|par|pe|mein|me)$/gi, '')
    .trim()

  return cleaned
}

function titleCaseIfLower(value: string): string {
  if (!value) return value
  if (/[A-Z]/.test(value)) return value
  return value.replace(/\b[a-z]/g, (ch) => ch.toUpperCase())
}

function extractContractorAndSite(normalized: string): {
  contractorName: string
  worksite: string
} {
  let contractorName = ''
  let worksite = ''

  // Pattern 1: "<Contractor> ki/ke/ka <Site> site par/pe/mein"
  const hinglishPattern = normalized.match(
    /(?:^|[.!?]\s*|(?:aaj|kal|parso|today|yesterday)\s+)(?:(?:main|maine|hum|humne|i)\s+)?([A-Za-z0-9&.\-\s]{2,45}?)\s+(?:ki|ke|ka)\s+([A-Za-z0-9&.\-/\s]{2,45}?)\s*(?:site|project|plot|building|office|house|flat|shop|factory|godown|makaan)?\s+(?:par|pe|mein|me|at)\b/i,
  )
  if (hinglishPattern) {
    contractorName = cleanEntityName(hinglishPattern[1])
    worksite = cleanEntityName(hinglishPattern[2])
  }

  // Pattern 2: English "for/with/under <Contractor> at <Site>"
  if (!contractorName) {
    const enForAt = normalized.match(
      /\b(?:for|with|under)\s+([A-Za-z0-9&.\-\s]{2,40}?)\s+(?:at|in|on)\s+([A-Za-z0-9&.\-/\s]{2,45}?)(?:\s+(?:site|project|for|on|with|under|\d+(?:\.\d+)?\s*(?:ghante|ghanta|hours?|hrs?|hr))|\s*[.,]|$)/i,
    )
    if (enForAt) {
      contractorName = cleanEntityName(enForAt[1])
      worksite = cleanEntityName(enForAt[2])
    }
  }

  // Pattern 3: English "at <Site> for/with <Contractor>"
  if (!contractorName) {
    const enAtFor = normalized.match(
      /\b(?:at|on|in)\s+([A-Za-z0-9&.\-/\s]{2,45}?)\s+(?:site\s+)?(?:for|with|under)\s+([A-Za-z0-9&.\-\s]{2,40}?)(?:\s+(?:for|\d+(?:\.\d+)?\s*(?:ghante|ghanta|hours?|hrs?|hr))|\s*[.,]|$)/i,
    )
    if (enAtFor) {
      worksite = cleanEntityName(enAtFor[1])
      contractorName = cleanEntityName(enAtFor[2])
    }
  }

  // Fallback individual extractors
  if (!contractorName) {
    const contractorOnly = normalized.match(
      /(?:contractor|thekedar)\s+([A-Za-z0-9&.\-\s]{2,35}?)(?:\s+(?:ki|ke|ka|par|at|for|\d)|[.,]|$)/i,
    )
    if (contractorOnly) {
      contractorName = cleanEntityName(contractorOnly[1])
    } else {
      const bizSuffix = normalized.match(
        /\b([A-Z][A-Za-z0-9&.-]*(?:\s+[A-Z][A-Za-z0-9&.-]*){0,2}\s+(?:Builders|Constructions?|Interiors?|Contractors?|Enterprises?|Infra|Projects?))\b/,
      )
      if (bizSuffix) {
        contractorName = cleanEntityName(bizSuffix[1])
      }
    }
  }

  if (!worksite) {
    const siteOnly = normalized.match(
      /\b([A-Za-z0-9&.\-/\s]{2,35}?)\s+site\s*(?:par|pe|mein|me)?\b/i,
    )
    if (siteOnly) {
      worksite = cleanEntityName(siteOnly[1])
    } else {
      const sectorMatch = normalized.match(
        /\b(Sector\s+\d+[A-Za-z]?|Phase\s+\d+[A-Za-z]?|Block\s+[A-Za-z0-9]+)\b/i,
      )
      if (sectorMatch) {
        worksite = sectorMatch[1]
      }
    }
  }

  return {
    contractorName: titleCaseIfLower(contractorName),
    worksite: titleCaseIfLower(worksite),
  }
}

function extractBreakMinutes(normalized: string): number {
  const hourBreak = normalized.match(
    /(\d+(?:\.\d+)?)\s*(?:ghante|ghanta|hours?|hrs?|hr)\s*(?:ka|ki|ke)?\s*(?:break|lunch|khana|chai|rest|aaram)\b/i,
  )
  if (hourBreak) {
    return Math.round(Number(hourBreak[1]) * 60)
  }

  const minBreakBefore = normalized.match(
    /(\d+(?:\.\d+)?)\s*(?:min|mins|minutes?|m)\s*(?:ka|ki|ke)?\s*(?:break|lunch|khana|chai|rest|aaram)\b/i,
  )
  if (minBreakBefore) {
    return Math.round(Number(minBreakBefore[1]))
  }

  const minBreakAfter = normalized.match(
    /\b(?:break|lunch|khana|chai|rest|aaram)\s*(?:of|for|tha|hai|:|=|-)?\s*(\d+(?:\.\d+)?)\s*(?:min|mins|minutes?|m)\b/i,
  )
  if (minBreakAfter) {
    return Math.round(Number(minBreakAfter[1]))
  }

  const hourBreakAfter = normalized.match(
    /\b(?:break|lunch|khana|chai|rest|aaram)\s*(?:of|for|tha|hai|:|=|-)?\s*(\d+(?:\.\d+)?)\s*(?:ghante|ghanta|hours?|hrs?|hr)\b/i,
  )
  if (hourBreakAfter) {
    return Math.round(Number(hourBreakAfter[1]) * 60)
  }

  return 0
}

function extractOvertimeHours(normalized: string): {
  overtimeHours: number
  cleanedText: string
} {
  let working = normalized
  let overtimeHours = 0

  const beforeMatch = working.match(
    /(\d+(?:\.\d+)?)\s*(?:ghante|ghanta|hours?|hrs?|hr)\s*(?:ka|ki|ke)?\s*(?:overtime|over\s*time|ot|extra(?:\s*kaam|\s*work)?)\b/i,
  )
  if (beforeMatch) {
    overtimeHours = Number(beforeMatch[1])
    working = working.replace(beforeMatch[0], ' ')
  } else {
    const afterMatch = working.match(
      /\b(?:overtime|over\s*time|ot)\s*(?:of|for|tha|hai|hua|:|=|-)?\s*(\d+(?:\.\d+)?)\s*(?:ghante|ghanta|hours?|hrs?|hr)?\b/i,
    )
    if (afterMatch) {
      overtimeHours = Number(afterMatch[1])
      working = working.replace(afterMatch[0], ' ')
    }
  }

  return {
    overtimeHours: Number.isFinite(overtimeHours) ? overtimeHours : 0,
    cleanedText: working,
  }
}

function extractRegularAndOvertimeHours(
  normalized: string,
  breakMinutes: number,
): {
  regularHours: number
  overtimeHours: number
  noted?: string
} {
  const { overtimeHours: explicitOvertime, cleanedText } = extractOvertimeHours(normalized)

  // Remove break phrase so "1 ghanta break" isn't mistaken for regular work hours
  const withoutBreak = cleanedText
    .replace(
      /(\d+(?:\.\d+)?)\s*(?:ghante|ghanta|hours?|hrs?|hr|min|mins|minutes?)\s*(?:ka|ki|ke)?\s*(?:break|lunch|khana|chai|rest|aaram)\b/gi,
      ' ',
    )
    .replace(
      /\b(?:break|lunch|khana|chai|rest|aaram)\s*(?:of|for|tha|hai|:|=|-)?\s*(\d+(?:\.\d+)?)\s*(?:ghante|ghanta|hours?|hrs?|hr|min|mins|minutes?)\b/gi,
      ' ',
    )

  let rawWorkHours: number | null = null

  const workHourMatch = withoutBreak.match(
    /(\d+(?:\.\d+)?)\s*(?:ghante|ghanta|hours?|hrs?|hr)\b/i,
  )
  if (workHourMatch) {
    rawWorkHours = Number(workHourMatch[1])
  } else {
    // Time range e.g. "9 se 5", "subah 9 se shaam 6", "9 am to 5 pm"
    const rangeMatch = withoutBreak.match(
      /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:se|to|-)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i,
    )
    if (rangeMatch) {
      let start = Number(rangeMatch[1]) + (rangeMatch[2] ? Number(rangeMatch[2]) / 60 : 0)
      let end = Number(rangeMatch[4]) + (rangeMatch[5] ? Number(rangeMatch[5]) / 60 : 0)
      const startMeridiem = rangeMatch[3]?.toLowerCase()
      const endMeridiem = rangeMatch[6]?.toLowerCase()

      if (startMeridiem === 'pm' && start < 12) start += 12
      if (endMeridiem === 'pm' && end < 12) end += 12
      if (!endMeridiem && end <= start) end += 12

      const span = end - start - breakMinutes / 60
      if (span > 0 && span <= 20) {
        rawWorkHours = Math.round(span * 100) / 100
      }
    } else if (/\b(half\s*day|aadha\s*din)\b/i.test(withoutBreak)) {
      rawWorkHours = 4
    } else if (/\b(full\s*day|poora\s*din|pura\s*din)\b/i.test(withoutBreak)) {
      rawWorkHours = 8
    }
  }

  if (rawWorkHours === null || !Number.isFinite(rawWorkHours)) {
    return {
      regularHours: 8,
      overtimeHours: explicitOvertime,
      noted: 'Hours not clear — defaulted to 8h regular',
    }
  }

  // If worker mentioned total hours > 8 without explicit overtime, split >8 into overtime
  if (rawWorkHours > 8 && explicitOvertime === 0) {
    return {
      regularHours: 8,
      overtimeHours: Math.round((rawWorkHours - 8) * 100) / 100,
    }
  }

  return {
    regularHours: Math.min(8, Math.max(0, rawWorkHours)),
    overtimeHours: explicitOvertime,
  }
}

function extractWageAndPayment(normalized: string): {
  dailyWage: number
  paymentAmount: number
  noted?: string
} {
  let working = normalized
  let dailyWage = 0
  let paymentAmount = 0

  // 1. Extract explicit daily wage first
  const wagePatterns = [
    /\b(?:daily\s*wage|dihadi|dihaadi|mazdoori|majdoori|rojana|per\s*day|daily\s*rate|wage|rate)\s*(?:hai|is|of|at|ka|ki|:|=|-)?\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(?:rupaye|rupees|rs\.?|₹)?/i,
    /(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(?:rupaye|rupees|rs\.?|₹)?\s*(?:daily\s*wage|daily|per\s*day|dihadi|dihaadi|roj|ka\s*rate|wage)\b/i,
  ]

  for (const pattern of wagePatterns) {
    const match = working.match(pattern)
    if (match) {
      dailyWage = Number(match[1])
      working = working.replace(match[0], ' ')
      break
    }
  }

  // 2. Extract explicit payment / advance received
  const paymentPatterns = [
    /\b(?:advance|payment|paid|received|mila|mile|mili|diya|diye|liya|liye|bheja|cash|upi)\s*(?:of|is|hai|mein|me|:|=|-)?\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(?:rupaye|rupees|rs\.?|₹)?/i,
    /(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(?:rupaye|rupees|rs\.?|₹)?\s*(?:ka\s*)?(?:advance|payment|paid|received|mila|mile|mili|diya|diye|liya|liye|bheja)\b/i,
  ]

  for (const pattern of paymentPatterns) {
    const match = working.match(pattern)
    if (match) {
      paymentAmount = Number(match[1])
      working = working.replace(match[0], ' ')
      break
    }
  }

  // 3. Fallback currency amount if dailyWage wasn't explicitly labeled
  if (!dailyWage) {
    const fallbackMoney = working.match(/(?:₹|rs\.?\s*)(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:rupaye|rupees|rs\.?)/i)
    if (fallbackMoney) {
      dailyWage = Number(fallbackMoney[1] ?? fallbackMoney[2])
    }
  }

  if (!dailyWage) {
    return {
      dailyWage: 600,
      paymentAmount,
      noted: 'Daily wage not spoken — defaulted to ₹600 (please check)',
    }
  }

  return {
    dailyWage,
    paymentAmount,
  }
}

export function parseWorkDictation(rawInput: string, now = new Date()): ParsedWorkInput {
  const rawTranscript = rawInput.trim()
  const normalized = normalizeTranscript(rawTranscript)
  const confidenceNotes: string[] = []

  const dateRes = extractWorkDate(normalized, now)
  if (dateRes.noted) confidenceNotes.push(dateRes.noted)

  const { contractorName, worksite } = extractContractorAndSite(normalized)
  if (!contractorName) confidenceNotes.push('Contractor name not detected — please fill or edit')
  if (!worksite) confidenceNotes.push('Worksite not detected — please fill or edit')

  const breakMinutes = extractBreakMinutes(normalized)
  const hoursRes = extractRegularAndOvertimeHours(normalized, breakMinutes)
  if (hoursRes.noted) confidenceNotes.push(hoursRes.noted)

  const moneyRes = extractWageAndPayment(normalized)
  if (moneyRes.noted) confidenceNotes.push(moneyRes.noted)

  return {
    workDate: dateRes.workDate,
    contractorName,
    worksite,
    dailyWage: moneyRes.dailyWage,
    regularHours: hoursRes.regularHours,
    overtimeHours: hoursRes.overtimeHours,
    breakMinutes,
    paymentAmount: moneyRes.paymentAmount,
    rawTranscript,
    confidenceNotes,
  }
}
