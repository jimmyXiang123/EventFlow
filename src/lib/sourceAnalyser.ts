/* Date parsing and calendar-safe date helpers. */

const MONTHS: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
}

const CN_MONTHS: Record<string, number> = {
  '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6,
  '七': 7, '八': 8, '九': 9, '十': 10, '十一': 11, '十二': 12,
}

function normalise(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').trim()
}

export interface RejectedDate {
  phrase: string
  wouldBe: string
}

export interface DeadlineResult {
  date: string | null
  phrase: string | null
/* Candidates that matched a pattern but are not real dates. */
  rejected: RejectedDate[]
}

/* Parse an explicit date expression. */
export function parseDeadline(text: string, reference = new Date()): DeadlineResult {
  const src = normalise(text)
  const rejected: RejectedDate[] = []

/* Accept a candidate if it exists, otherwise record why it was refused. */
  const accept = (
    y: number,
    m: number,
    d: number,
    phrase: string,
  ): { date: string; phrase: string } | null => {
    if (!isRealDate(y, m, d)) {
      rejected.push({ phrase, wouldBe: fmt(y, m, d) })
      return null
    }
    return { date: fmt(y, m, d), phrase }
  }

  for (const iso of src.matchAll(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/g)) {
    const ok = accept(Number(iso[1]), Number(iso[2]), Number(iso[3]), iso[0])
    if (ok) return { ...ok, rejected }
  }
  for (const dmy of src.matchAll(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b/g)) {
    const ok = accept(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]), dmy[0])
    if (ok) return { ...ok, rejected }
  }

  const dayFirst = /\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?(?:\s+(20\d{2}))?(?![\w-])/g
  for (const m of src.matchAll(dayFirst)) {
    const month = MONTHS[m[2].toLowerCase()]
    if (!month) continue
    const day = Number(m[1])
    if (day < 1 || day > 31) continue
    const y = m[3] ? Number(m[3]) : inferYear(month, reference)
    const ok = accept(y, month, day, m[0].trim())
    if (ok) return { ...ok, rejected }
  }

  const monthFirst = /\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?(?:\s+(20\d{2}))?(?![\w-])/g
  for (const m of src.matchAll(monthFirst)) {
    const month = MONTHS[m[1].toLowerCase()]
    if (!month) continue
    const day = Number(m[2])
    if (day < 1 || day > 31) continue
    const y = m[3] ? Number(m[3]) : inferYear(month, reference)
    const ok = accept(y, month, day, m[0].trim())
    if (ok) return { ...ok, rejected }
  }

  for (const cnFull of src.matchAll(
    /((?:20\d{2})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]/g,
  )) {
    const m = Number(cnFull[2])
    const y = cnFull[1] ? Number(cnFull[1].replace(/\D/g, '')) : inferYear(m, reference)
    const ok = accept(y, m, Number(cnFull[3]), cnFull[0].trim())
    if (ok) return { ...ok, rejected }
  }
  for (const cnWord of src.matchAll(
    /([一二三四五六七八九十]{1,3})\s*月\s*([一二三四五六七八九十]{1,3})\s*[日号]/g,
  )) {
    const m = CN_MONTHS[cnWord[1]]
    const d = CN_MONTHS[cnWord[2]] ?? cnNumber(cnWord[2])
    if (!m || !d) continue
    const ok = accept(inferYear(m, reference), m, d, cnWord[0].trim())
    if (ok) return { ...ok, rejected }
  }

  const relEn = src.match(/\b(?:in|within)\s+(\d{1,3})\s+(day|week|month)s?\b/i)
  if (relEn) {
    const n = Number(relEn[1])
    const unit = relEn[2].toLowerCase()
    const d = new Date(reference)
    if (unit === 'day') d.setDate(d.getDate() + n)
    if (unit === 'week') d.setDate(d.getDate() + n * 7)
    if (unit === 'month') d.setMonth(d.getMonth() + n)
    return {
      date: fmt(d.getFullYear(), d.getMonth() + 1, d.getDate()),
      phrase: relEn[0],
      rejected,
    }
  }
  const relEn2 = src.match(/\b(next|this)\s+(week|monday|tuesday|wednesday|thursday|friday|saturday|sunday|month)\b/i)
  if (relEn2) {
    const d = new Date(reference)
    const which = relEn2[1].toLowerCase()
    const target = relEn2[2].toLowerCase()
    if (target === 'month') {
      d.setMonth(d.getMonth() + (which === 'next' ? 1 : 0))
      d.setDate(1)
    } else if (target === 'week') {
      d.setDate(d.getDate() + (which === 'next' ? 7 : 0))
    } else {
      const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
      const idx = days.indexOf(target)
      let delta = (idx - d.getDay() + 7) % 7
      if (which === 'next') delta += delta === 0 ? 7 : 0
      if (delta === 0) delta = 7
      d.setDate(d.getDate() + delta)
    }
    return {
      date: fmt(d.getFullYear(), d.getMonth() + 1, d.getDate()),
      phrase: relEn2[0],
      rejected,
    }
  }
  const relCn = src.match(/(\d{1,3}|[一二三四五六七八九十两]{1,3})\s*(天|周|个?月)(?:后|内|以后|之后)/)
  if (relCn) {
    const n = /^\d+$/.test(relCn[1]) ? Number(relCn[1]) : (cnNumber(relCn[1]) ?? 1)
    const unit = relCn[2]
    const d = new Date(reference)
    if (unit === '天') d.setDate(d.getDate() + n)
    else if (unit === '周') d.setDate(d.getDate() + n * 7)
    else d.setMonth(d.getMonth() + n)
    return {
      date: fmt(d.getFullYear(), d.getMonth() + 1, d.getDate()),
      phrase: relCn[0],
      rejected,
    }
  }
  const relCn2 = src.match(/(下周|本周|这周|下个?月|这个?月)/)
  if (relCn2) {
    const d = new Date(reference)
    const t = relCn2[1]
    if (t.includes('月')) {
      d.setMonth(d.getMonth() + (t.startsWith('下') ? 1 : 0))
      d.setDate(1)
    } else {
      d.setDate(d.getDate() + (t.startsWith('下') ? 7 : 0))
    }
    return {
      date: fmt(d.getFullYear(), d.getMonth() + 1, d.getDate()),
      phrase: relCn2[0],
      rejected,
    }
  }

  const dayOnly = src.match(/\b(?:by|due|before|on)\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/i)
  if (dayOnly) {
    const d = Number(dayOnly[1])
    const now = reference
    let m = now.getMonth() + 1
    let y = now.getFullYear()
    if (d < now.getDate()) {
      m += 1
      if (m > 12) { m = 1; y += 1 }
    }
    return { date: fmt(y, m, d), phrase: dayOnly[0], rejected }
  }

  return { date: null, phrase: null, rejected }
}

function cnNumber(s: string): number | null {
  const digits: Record<string, number> = {
    '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6,
    '七': 7, '八': 8, '九': 9, '十': 10,
  }
  if (s === '十') return 10
  if (s.startsWith('十')) return 10 + (digits[s[1]] ?? 0)
  if (s.endsWith('十')) return (digits[s[0]] ?? 0) * 10
  if (s.includes('十')) {
    const [a, b] = s.split('十')
    return (digits[a] ?? 0) * 10 + (digits[b] ?? 0)
  }
  return digits[s] ?? null
}

function inferYear(month: number, reference: Date): number {
  return month < reference.getMonth() + 1 ? reference.getFullYear() + 1 : reference.getFullYear()
}

export function fmt(y: number, m: number, d: number): string {
  const mm = String(m).padStart(2, '0')
  const dd = String(d).padStart(2, '0')
  return `${y}-${mm}-${dd}`
}

/* True when y-m-d exists in the calendar. */
export function isRealDate(y: number, m: number, d: number): boolean {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false
  if (m < 1 || m > 12 || d < 1 || d > 31) return false
  const probe = new Date(y, m - 1, d)
  return probe.getFullYear() === y && probe.getMonth() === m - 1 && probe.getDate() === d
}

export function isRealIsoDate(iso: string): boolean {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return false
  return isRealDate(Number(m[1]), Number(m[2]), Number(m[3]))
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + days)
  return fmt(d.getFullYear(), d.getMonth() + 1, d.getDate())
}

export function todayIso(now: Date = new Date()): string {
  return fmt(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

export function fromToday(offset: number, now: Date = new Date()): string {
  return addDays(todayIso(now), offset)
}

export function daysBetween(a: string, b: string): number {
  const da = new Date(`${a}T00:00:00`).getTime()
  const db = new Date(`${b}T00:00:00`).getTime()
  return Math.round((db - da) / 86_400_000)
}
