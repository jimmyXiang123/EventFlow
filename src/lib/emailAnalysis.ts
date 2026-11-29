/* Email-to-plan analysis. */

import { isRealIsoDate } from './sourceAnalyser'
import { matchTemplate } from './planner'
import { requestModelFramework } from './modelClient'

export interface EmailStep {
  name: string
  details: string
  hours: number
}

export interface EmailReading {
  steps: EmailStep[]
  deadline: string | null
  deadlinePhrase: string | null
  language: 'zh' | 'en' | 'mixed' | 'other'
  warnings: string[]
  analyserId: string
  analyserLabel: string
  templateId: string
  templateHit: string[]
  source: 'offline' | 'model' | 'template'
  modelFallback: boolean
}

export interface EmailAnalyser {
  id: string
  label: string
  analyse: (text: string, today: string) => EmailReading
}

export interface FrameworkStep {
  name: string
  details: string
  hours: number
  owner: string
  due: string | null
  dependsOn: number[]
  branch: string
}

export interface TaskFramework {
  goal: string
  flow: string
  deadlineSource: string
  steps: FrameworkStep[]
  outcomes: string[]
  openQuestions: string[]
  deadline: string | null
  templateId: string
  templateHit: string[]
  source: 'offline' | 'model' | 'template'
  analyserLabel: string
  warnings: string[]
  modelFallback: boolean
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
}

const DATE_CUES =
  /deadline|due\s+(date|by|on)|by\s+the\s+end|submit|before|no\s+later|截止|期限|之前|交付|提交|まで|締切|納期|échéance|date\s+limite|plazo|vencimiento|scadenza|prazo|frist|abgabe|마감/i

const HEADER_LINE =
  /^\s*(from|to|cc|bcc|subject|date|sent|reply-to|发件人|收件人|抄送|主题|日期|件名|差出人|宛先|objet|asunto|betreff|von|an)\s*[:：]/i

const SIGNATURE_RULE = /^\s*(?:--\s*|[-_=]{3,}\s*)$/

const NOISE_LINE =
  /^\s*(?:hi\b|hello\b|hey\b|dear\b|good\s+(morning|afternoon|evening)\b|thanks\b|thank\s+you\b|regards\b|best\b|cheers\b|sincerely\b|kind\s+regards\b|sent\s+from\b|大家好|同学们好|各位好|老师好|您好|祝好|此致|敬礼|谢谢|辛苦了|顺祝|此邮件|本邮件|免责声明|未经许可|请勿转发|confidentiality|disclaimer|unsubscribe)/i

const GREETING_ONLY =
  /^\s*(?:hi|hello|hey|dear|大家好|同学们好|各位|您好|祝好|thanks|thank you|regards|best|cheers)[^A-Za-z\u4e00-\u9fff]{0,6}$/i

const LIST_MARKER =
  /^\s*(?:[-*•·‣・]|\d{1,2}\s*[.)、）]|[（(]\d{1,2}[)）]|[一二三四五六七八九十]+\s*[、.）)]|[a-z]\s*[.)])\s*/i

/* A line consisting only of punctuation was never a task ("-", "---", "..."). */
const PUNCTUATION_ONLY = /^[\s\-–—=_*·•.,;:!?。，；：！？、…)）(]+$/

const SENTENCE_SPLIT = /[。！？!?；;]+|\.\s+(?=[A-Z“"'（(])/g

const MAX_STEP_CHARS = 88
const MAX_STEPS = 8
const MIN_STEP_CHARS = 4

const ENTITIES: Array<[RegExp, string]> = [
  [/&nbsp;|&#160;/gi, ' '],
  [/&amp;/gi, '&'],
  [/&lt;/gi, '<'],
  [/&gt;/gi, '>'],
  [/&quot;|&#34;/gi, '"'],
  [/&#39;|&apos;/gi, "'"],
]

function iso(y: number, m: number, d: number): string | null {
  const candidate = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  return isRealIsoDate(candidate) ? candidate : null
}

export function normaliseForReading(text: string): string {
  let out = text.replace(/\r\n?/g, '\n')
  out = out.replace(/<br\s*\/?>/gi, '\n')
  out = out.replace(/<\/(?:p|div|li|tr|h[1-6]|blockquote)>/gi, '\n')
  out = out.replace(/<[^>]+>/g, '')
  for (const [pattern, replacement] of ENTITIES) out = out.replace(pattern, replacement)
  return out
    .replace(/[\u200b-\u200f\ufeff\u00a0\u3000]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

export function cleanedLines(text: string): string[] {
  const raw = normaliseForReading(text).split('\n')
  const kept: string[] = []
  let afterSignOff = false
  for (const line of raw) {
    const trimmed = line.trim()
    if (SIGNATURE_RULE.test(trimmed)) break // signature / disclaimer block
    if (trimmed.length === 0) { kept.push(''); continue }
    if (HEADER_LINE.test(trimmed)) continue
    if (trimmed.startsWith('>')) continue
    if (/^on\s+.+\s+wrote:/i.test(trimmed)) continue
    if (trimmed.length < 48 && (NOISE_LINE.test(trimmed) || GREETING_ONLY.test(trimmed))) {
      afterSignOff = true
      continue
    }
    if (afterSignOff && trimmed.length < 24) continue
    afterSignOff = false
    if (PUNCTUATION_ONLY.test(trimmed)) continue
    kept.push(trimmed)
  }
  return kept
}

function toBlocks(lines: string[]): string[] {
  const blocks: string[] = []
  let buffer: string[] = []
  const flush = () => {
    if (buffer.length > 0) blocks.push(buffer.join(' ').trim())
    buffer = []
  }
  for (const line of lines) {
    if (line === '') { flush(); continue }
    if (LIST_MARKER.test(line)) { flush(); blocks.push(line); continue }
    buffer.push(line)
  }
  flush()
  return blocks.filter((block) => block.length > 0)
}

function cleanLine(line: string): string {
  return line
    .replace(LIST_MARKER, '')
    .replace(/^[\s"'“”‘’]+|[\s"'“”‘’]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function datesIn(line: string): string[] {
  const found: string[] = []
  const patterns: Array<[RegExp, (m: RegExpMatchArray) => string | null]> = [
    [/(20\d{2})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})/g, (m) => iso(Number(m[1]), Number(m[2]), Number(m[3]))],
    [/\b(\d{1,2})\s*([A-Za-z]{3,9})\.?\s*(20\d{2})\b/g, (m) => {
      const month = MONTHS[m[2].slice(0, 3).toLowerCase()]
      return month ? iso(Number(m[3]), month, Number(m[1])) : null
    }],
    [/\b(20\d{2})\s+([A-Za-z]{3,9})\.?\s+(\d{1,2})\b/g, (m) => {
      const month = MONTHS[m[2].slice(0, 3).toLowerCase()]
      return month ? iso(Number(m[1]), month, Number(m[3])) : null
    }],
    [/\b(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(20\d{2})\b/g, (m) => iso(Number(m[3]), Number(m[2]), Number(m[1]))],
  ]
  for (const [re, build] of patterns) {
    for (const match of line.matchAll(re)) {
      const value = build(match)
      if (value) found.push(value)
    }
  }
  return found
}

function detectLanguage(text: string): EmailReading['language'] {
  const families = {
    cjk: (text.match(/[\u4e00-\u9fff]/g) ?? []).length,
    latin: (text.match(/[a-zA-Z]/g) ?? []).length,
    other: (text.match(/[\u0400-\u04ff\u0600-\u06ff\u3040-\u30ff\uac00-\ud7af]/g) ?? []).length,
  }
  const total = families.cjk + families.latin + families.other
  if (total === 0) return 'en'
  const nonLatin = (families.cjk + families.other) / total
  const latin = families.latin / total
  if (nonLatin > 0.05 && latin > 0.05) return 'mixed'
  const shares = Object.values(families).map((n) => n / total)
  if (shares.filter((share) => share > 0.15).length > 1) return 'mixed'
  if (families.other > families.cjk && families.other > families.latin) return 'other'
  return families.cjk > families.latin ? 'zh' : 'en'
}

export function isReadableText(text: string): boolean {
  const lines = cleanedLines(text)
  const payload = lines.join(' ').trim()
  const letters = (payload.match(/[\p{L}\p{N}]/gu) ?? []).length
  if (letters < 5) return false
  return toBlocks(lines).some((block) => cleanLine(block).length >= MIN_STEP_CHARS)
}

function toStep(raw: string): EmailStep | null {
  const clean = cleanLine(raw)
  if (clean.length < MIN_STEP_CHARS) return null
  if (PUNCTUATION_ONLY.test(clean)) return null
  const name = clean.length > MAX_STEP_CHARS ? `${clean.slice(0, MAX_STEP_CHARS - 3).trimEnd()}…` : clean
  return { name, details: clean, hours: 2 }
}

export const offlineEmailAnalyser: EmailAnalyser = {
  id: 'offline',
  label: 'Offline email analysis',
  analyse(text, today) {
    const { template, hit } = matchTemplate(text)
    const lines = cleanedLines(text)
    const payload = lines.join('\n')
    const blocks = toBlocks(lines)

    const listItems = blocks.filter((block) => LIST_MARKER.test(block))
    const usedList = listItems.length > 0
    const candidates = usedList
      ? listItems
      : blocks.flatMap((block) => block.split(SENTENCE_SPLIT))

    const seen = new Set<string>()
    let steps: EmailStep[] = candidates
      .map(toStep)
      .filter((step): step is EmailStep => step !== null)
      .filter((step) => {
        const key = step.name.toLowerCase()
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      .slice(0, MAX_STEPS)

// When the mail has no usable structure, the built-in template library still supplies a starting point.
    let source: EmailReading['source'] = 'offline'
    if (steps.length === 0 && template.steps.length > 0) {
      steps = template.steps
        .slice(0, MAX_STEPS)
        .map((step) => ({ name: step.name, details: step.details, hours: step.hours }))
      source = 'template'
    }

// Prefer a future date on a line carrying a deadline cue.
    const allDates = payload.split('\n').flatMap((line) => datesIn(line).map((d) => ({ line, date: d })))
    const future = allDates.filter(({ date }) => date >= today)
    const cued = future.filter(({ line }) => DATE_CUES.test(line))
    const chosen = cued[0] ?? future[0] ?? null

    const language = detectLanguage(text)
    const warnings: string[] = []
    if (!usedList) warnings.push('ai.warn.noList')
    if (!chosen) warnings.push('ai.warn.noDate')
    if (language === 'mixed') warnings.push('ai.warn.mixed')
    if (language === 'other') warnings.push('ai.warn.other')
    if (source === 'template') warnings.push('ai.warn.template')
    warnings.push('ai.warn.offline')

    return {
      steps,
      deadline: chosen?.date ?? null,
      deadlinePhrase: chosen?.line.slice(0, 120) ?? null,
      language,
      warnings,
      analyserId: 'offline',
      analyserLabel: 'Offline email analysis',
      templateId: template.id,
      templateHit: hit.slice(0, 3),
      source,
      modelFallback: false,
    }
  },
}

export const DEFAULT_EMAIL_ANALYSER: EmailAnalyser = offlineEmailAnalyser

function subjectFrom(text: string): string {
  const line = text
    .split(/\r?\n/)
    .find((l) => /^\s*(subject|主题|件名|objet|asunto|betreff)\s*[:：]/i.test(l))
  return line ? line.replace(/^\s*[^:：]+[:：]\s*/, '').trim() : ''
}

/* The framework the offline reader can honestly supply: real steps and a real template match. */
export function offlineFramework(text: string, today: string): TaskFramework {
  const base = offlineEmailAnalyser.analyse(text, today)
  return {
    goal: subjectFrom(text) || base.steps[0]?.name || '',
    flow: '',
    deadlineSource: base.deadlinePhrase ?? '',
    steps: base.steps.map((step) => ({
      ...step,
      owner: '',
      due: null,
      dependsOn: [],
      branch: '',
    })),
    outcomes: [],
    openQuestions: [],
    deadline: base.deadline,
    templateId: base.templateId,
    templateHit: base.templateHit,
    source: base.source,
    analyserLabel: base.analyserLabel,
    warnings: [...base.warnings],
    modelFallback: false,
  }
}

function stringList(value: unknown, limit = 6): string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => cleanLine(item))
    .filter((item) => item.length > 0)
    .slice(0, limit)
}

/* Step numbers are positions in the list, but a dependency points at a STEP, not
   at a position. Reordering must therefore rewrite every reference by identity. */
type DepStep = { dependsOn: number[] }

function remapDeps(
  refs: number[],
  oldCount: number,
  oldSelf: number,
  map: Map<number, number>,
  newSelf: number,
  newCount: number,
): number[] {
  return Array.from(new Set(
    refs
      .filter((n) => Number.isInteger(n) && n >= 0 && n < oldCount && n !== oldSelf)
      .map((n) => map.get(n))
      .filter((n): n is number => typeof n === 'number' && n >= 0 && n < newCount && n !== newSelf),
  )).slice(0, 4)
}

export function reorderFrameworkSteps<T extends DepStep>(steps: T[], from: number, to: number): T[] {
  if (
    from === to || from < 0 || to < 0 ||
    from >= steps.length || to >= steps.length
  ) return steps

  const order = steps.map((_, i) => i)
  const [moved] = order.splice(from, 1)
  order.splice(to, 0, moved)
  const oldToNew = new Map(order.map((oldIndex, newIndex) => [oldIndex, newIndex]))

  return order.map((oldIndex, newIndex) => ({
    ...steps[oldIndex],
    dependsOn: remapDeps(
      steps[oldIndex].dependsOn, steps.length, oldIndex, oldToNew, newIndex, steps.length,
    ),
  }))
}

export function removeFrameworkStepAt<T extends DepStep>(steps: T[], index: number): T[] {
  if (index < 0 || index >= steps.length) return steps
  const map = new Map<number, number>()
  for (let old = 0; old < steps.length; old += 1) {
    if (old !== index) map.set(old, old > index ? old - 1 : old)
  }
  const out: T[] = []
  for (let old = 0; old < steps.length; old += 1) {
    if (old === index) continue
    const newIndex = map.get(old) as number
    out.push({
      ...steps[old],
      dependsOn: remapDeps(
        steps[old].dependsOn, steps.length, old, map, newIndex, steps.length - 1,
      ),
    })
  }
  return out
}

/* Display order and execution order are independent, so a manual edit may point
   at any other step. A cycle would make every task blocked forever. */
export function frameworkHasCycle(steps: DepStep[]): boolean {
  const state = new Array<0 | 1 | 2>(steps.length).fill(0)
  const visit = (i: number): boolean => {
    if (state[i] === 1) return true
    if (state[i] === 2) return false
    state[i] = 1
    for (const dep of steps[i].dependsOn) {
      if (!Number.isInteger(dep) || dep < 0 || dep >= steps.length) continue
      if (visit(dep)) return true
    }
    state[i] = 2
    return false
  }
  for (let i = 0; i < steps.length; i += 1) if (visit(i)) return true
  return false
}

function latestDateIn(text: string, today: string): string | null {
  const dates = text
    .split('\n')
    .flatMap((line) => datesIn(line))
    .filter((date) => date >= today)
    .sort()
  return dates.length ? dates[dates.length - 1] : null
}

function frameworkFromModel(
  base: TaskFramework,
  model: {
    goal?: unknown
    flow?: unknown
    steps?: unknown
    outcomes?: unknown
    openQuestions?: unknown
    deadline?: unknown
    deadlineSource?: unknown
    warnings?: unknown
  },
  today: string,
  language: EmailReading['language'],
  latestDate: string | null,
  /* Which channel answered — proxy GLM or the catalog cloud model. */
  modelLabel: string,
): TaskFramework {
  const goal = typeof model.goal === 'string' ? cleanLine(model.goal).slice(0, 200) : ''
  const flow = typeof model.flow === 'string' ? cleanLine(model.flow).slice(0, 700) : ''
  const steps: FrameworkStep[] = []
  if (Array.isArray(model.steps)) {
    for (const raw of model.steps) {
      if (!raw || typeof raw !== 'object') continue
      const item = raw as {
        name?: unknown; details?: unknown; hours?: unknown
        owner?: unknown; due?: unknown; dependsOn?: unknown; branch?: unknown
      }
      if (typeof item.name !== 'string') continue
      const name = cleanLine(item.name)
      if (name.length < MIN_STEP_CHARS) continue
      const details = typeof item.details === 'string' ? cleanLine(item.details) : name
      const hours = typeof item.hours === 'number' && item.hours > 0 ? Math.min(item.hours, 8) : 2
      const owner = typeof item.owner === 'string' ? cleanLine(item.owner).slice(0, 40) : ''
      const due = typeof item.due === 'string' && isRealIsoDate(item.due) ? item.due : null
      const deps = Array.isArray(item.dependsOn) ? item.dependsOn : []
      const dependsOn = Array.from(new Set(
        deps
          .filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0)
          .map((n) => (n >= steps.length ? steps.length - 1 : n))
          .filter((n) => n >= 0),
      )).slice(0, 4)
      const branch = typeof item.branch === 'string' ? cleanLine(item.branch).slice(0, 180) : ''
      steps.push({
        name: name.length > MAX_STEP_CHARS ? `${name.slice(0, MAX_STEP_CHARS - 3)}…` : name,
        details,
        hours,
        owner,
        due,
        dependsOn,
        branch,
      })
      if (steps.length >= MAX_STEPS) break
    }
  }

  if (goal.length === 0 && steps.length === 0 && flow.length === 0) {
    return { ...base, modelFallback: true }
  }

  let deadline =
    typeof model.deadline === 'string' && isRealIsoDate(model.deadline) && model.deadline >= today
      ? model.deadline
      : base.deadline
  let deadlineSource =
    typeof model.deadlineSource === 'string' ? cleanLine(model.deadlineSource).slice(0, 160) : ''
  // A small model often picks the last internal milestone instead of the final
  // acceptance date. The latest future date in the mail is a deterministic guard.
  const deadlineCorrected = latestDate !== null && deadline !== null && latestDate > deadline
  if (deadlineCorrected && latestDate !== null) {
    deadline = latestDate
    deadlineSource = `Latest date in the mail: ${latestDate}`
  }

// A small model can still ignore the language instruction.
  const produced = [goal, ...steps.map((step) => step.name)].join(' ')
  const cjkCount = (produced.match(/[\u4e00-\u9fff]/g) ?? []).length
  const languageMismatch = language === 'en' && cjkCount > 3

  return {
    ...base,
    goal: goal || base.goal,
    flow: flow || base.flow,
    deadlineSource: deadlineSource || base.deadlineSource,
    steps: steps.length > 0 ? steps : base.steps,
    outcomes: stringList(model.outcomes),
    openQuestions: stringList(model.openQuestions),
    deadline,
    source: 'model',
    analyserLabel: `${modelLabel} + denoising + template`,
    warnings: [
      ...base.warnings.filter(
        (w) =>
          w === 'ai.warn.mixed' ||
          w === 'ai.warn.other' ||
          w === 'ai.warn.noModel' ||
          w.startsWith('flow.error'),
      ),
      ...stringList(model.warnings, 3),
      'ai.warn.model',
      ...(deadlineCorrected ? ['ai.warn.deadlineCorrected'] : []),
      ...(languageMismatch ? ['ai.warn.language'] : []),
    ],
    modelFallback: false,
  }
}

/* Progress reports real stages, never a fake percentage. */

export const ANALYSIS_STAGES = ['clean', 'template', 'offline', 'model'] as const
export type AnalysisStage = (typeof ANALYSIS_STAGES)[number]

export interface AnalysisProgress {
  completed: number
  total: number
  stage: AnalysisStage | 'done'
  degraded: boolean
  detail?: string
}

export type ProgressSink = (progress: AnalysisProgress) => void

const yieldToUi = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

export async function analyseToFramework(
  text: string,
  today: string,
  onProgress?: ProgressSink,
): Promise<TaskFramework> {
  let detail: string | undefined
  const report = (completed: number, extra: Partial<AnalysisProgress> = {}) => {
    if (extra.detail !== undefined) detail = extra.detail
    const stage = completed >= ANALYSIS_STAGES.length ? 'done' : ANALYSIS_STAGES[completed]
    onProgress?.({ completed, total: ANALYSIS_STAGES.length, stage, degraded: false, detail, ...extra })
  }

  report(0)
  const payload = cleanedLines(text).join('\n')
  await yieldToUi()

// Built-in template library.
  report(1)
  const match = matchTemplate(payload)
  await yieldToUi()
  report(2, { detail: match.template.id })

// Deterministic offline reading.
  const base = offlineFramework(text, today)
  if (!isReadableText(text)) {
    report(ANALYSIS_STAGES.length)
    return { ...base, goal: '', steps: [], warnings: [...base.warnings, 'flow.error.tooShort'] }
  }
  const language = detectLanguage(text)
  await yieldToUi()

  report(3)
  try {
    const model = await requestModelFramework({
      text: payload,
      today,
      templateId: match.template.id,
      templateHit: match.hit.slice(0, 3),
      offlineSteps: base.steps.map((step) => step.name),
      deadline: base.deadline,
      language,
    })
    const framework =
      model === null
        ? { ...base, warnings: [...base.warnings, 'ai.warn.noModel'] }
        : frameworkFromModel(base, model.framework, today, language, latestDateIn(payload, today), model.label)
    report(ANALYSIS_STAGES.length, { degraded: model === null || framework.modelFallback })
    return framework
  } catch {
    report(ANALYSIS_STAGES.length, { degraded: true })
    return { ...base, modelFallback: true, warnings: [...base.warnings, 'ai.warn.fallback'] }
  }
}

/*
 * A framework step stores its owner as a name (from the model, or typed in
 * the editor). When the framework becomes a plan, that name must resolve to
 * a real user id so downstream screens show the person the user chose —
 * case-insensitively, whitespace-trimmed; anything that does not match a
 * known user falls back so the task still has a valid owner.
 */
export function resolveStepOwner(
  name: string,
  users: Array<{ id: string; name: string }>,
  fallbackId: string,
): string {
  const norm = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase()
  const want = norm(name)
  if (!want) return fallbackId
  return users.find((u) => norm(u.name) === want)?.id ?? fallbackId
}
