/* Front half of the model connection. */

import type { PublicLLMModel } from '@tencent-ai/workbuddy-cloud-sdk'
import { cloud, CLOUD_MODE } from './cloudConfig'

export interface ModelRequest {
  text: string
  today: string
  templateId: string
  templateHit: string[]
  offlineSteps: string[]
  deadline: string | null
  language: 'zh' | 'en' | 'mixed' | 'other'
}

export interface ModelFramework {
  goal?: unknown
  flow?: unknown
  steps?: unknown
  outcomes?: unknown
  openQuestions?: unknown
  deadline?: unknown
  deadlineSource?: unknown
  warnings?: unknown
}

/* The reply plus which model actually produced it, for the framework's source label. */
export interface ModelReply {
  framework: ModelFramework
  label: string
}

const ENDPOINT = '/api/analyse-email'
const TIMEOUT_MS = 30_000

function systemPrompt(request: ModelRequest): string {
  return [
    'You understand a real email or message and turn it into an EDITABLE TASK FRAMEWORK.',
    'The output must be a FLOW, not a paraphrased list. Read the whole message, work out',
    'what depends on what, then describe the resulting process in natural language.',
    'Return ONLY a JSON object, no markdown fences and no commentary.',
    'Shape:',
    '{"goal":"one sentence summarising the whole process, including its final deliverable",',
    ' "flow":"2-4 natural-language sentences describing the execution flow: what runs in',
    '  parallel, where branches join, what must be true before the next stage starts, and',
    '  what happens on the stated exception or blocking condition",',
    ' "steps":[{"name":"short actionable phrase","details":"what to do","owner":"person',
    '  named in the mail, or empty","due":"YYYY-MM-DD"|null,"dependsOn":[0],"branch":"a',
    '  condition or exception attached to this step, or empty","hours":2}],',
    ' "outcomes":["a checkable deliverable, e.g. an interface document or a test report"],',
    ' "openQuestions":["something the mail does not say but is needed to act"],',
    ' "deadline":"YYYY-MM-DD"|null,',
    ' "deadlineSource":"the phrase in the mail that states the final deadline",',
    ' "warnings":[]}',
    'Rules:',
    `- The mail language is ${request.language.toUpperCase()}. EVERY JSON string value MUST be written in ${request.language === 'en' ? 'ENGLISH' : request.language === 'zh' ? 'CHINESE' : 'the same language as the mail'}. Do NOT translate it into another language.`,
    '- "goal" must summarise the PROCESS, not restate the subject. Say what is built, in what',
    '  order, and what the final acceptance or delivery is. Generic phrases such as',
    '  "ensure the project is completed on time" are not acceptable.',
    '- "flow" must explicitly name all four of: which steps run in parallel, where they',
    '  join, what must be true before a gated step starts, and the stated exception branch.',
    '  Write it as prose, not as a list.',
    '- Do NOT echo the mail\'s numbered items one-by-one. Regroup into a dependency chain.',
    '  If two items must both finish before a third starts, say so in "flow" and put BOTH',
    '  their indices in the third step\'s "dependsOn".',
    '- "dependsOn" holds 0-based indices of STRICTLY EARLIER steps only. For a step at',
    '  index 3 the only valid values are 0, 1, 2. Never use 3 or larger, never point',
    '  forward, and never at the step itself. Empty means it can start immediately.',
    '- "owner" is the person or role named in the mail; "due" is that step\'s own date as a',
    '  real ISO date, or null. Do not invent either.',
    '- "branch" must use the mail\'s language and state BOTH the condition AND the action',
    '  it triggers (e.g. "若测试发现阻塞问题，当天通知前端并额外预留 1 天修复"). Empty if none.',
    '- "outcomes" are verifiable DELIVERABLES (a document, a report, a package), never',
    '  "X is completed" restatements of a step name.',
    '- "deadline" is the FINAL acceptance or delivery date, NOT the last internal milestone.',
    '  Example: "客户验收日 2026-12-10" plus "2026-12-09 前整理交付材料" -> deadline',
    '  is 2026-12-10. "deadlineSource" must quote the SAME sentence that states the',
    '  deadline, never a different sentence.',
    '- "openQuestions" must cover EVERY item the mail explicitly leaves undecided (asks',
    '  who, gives no date, says it is not yet assigned). Add no generic checklist items.',
    '- "hours" is a rough estimate between 0.5 and 8, not total person-days.',
    '- 1 to 8 steps. Use only matters stated or strictly implied by the text.',
    `- Today is ${request.today}.`,
    '',
    'A built-in template library also matched this mail:',
    `  template: ${request.templateId}`,
    `  matched keywords: ${request.templateHit.length ? request.templateHit.join(', ') : 'none'}`,
    'You MAY use that template as a hint about the order of steps, but the mail text',
    'always wins. The mail\'s explicit dependencies override any template order.',
    request.offlineSteps.length
      ? `A structural reader suggested: ${request.offlineSteps.join(' | ')}. These are raw fragments, not a plan; reorganise them and do not merely echo them.`
      : '',
  ].join('\n')
}

function userPrompt(request: ModelRequest): string {
  return [
    `Structural deadline guess (verify it): ${request.deadline ?? 'none'}`,
    `Output language: ${request.language === 'en' ? 'ENGLISH ONLY' : request.language === 'zh' ? 'CHINESE ONLY' : 'same as the mail'}. Do not translate the content.`,
    '--- BEGIN MAIL ---',
    request.text.slice(0, 8000),
    '--- END MAIL ---',
  ].join('\n')
}

export function parseModelJson(content: string): ModelFramework | null {
  const trimmed = content.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim()
  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const parsed = JSON.parse(trimmed.slice(start, end + 1)) as ModelFramework
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

/*
 * Which catalog model reads the mail.
 *
 * The platform directory changes over time, so selection is a pure scoring
 * pass instead of a hard-coded id. Cost comes first now: a zero-credit model
 * (x0.00, and only one that really declares it — the auto-router has unknown
 * multipliers and models without the field may not be free) is picked ahead
 * of everything else. Within equal cost the GLM family stays preferred (the
 * flow was tuned against GLM-4-Flash), and a non-reasoning model answers
 * faster. The rule lives apart from the transport so it is testable.
 */
export function pickCloudModel<T extends Pick<
  PublicLLMModel,
  'id' | 'enabled' | 'disabled' | 'onlyReasoning' | 'credits'
>>(models: T[]): T | null {
  const usable = models.filter((m) => m.disabled !== true && m.enabled !== false)
  if (usable.length === 0) return null
  const score = (m: T): number => {
    let s = 0
    if (m.credits === 'x0.00') s += 35
    if (m.id.toLowerCase().includes('glm')) s += 20
    if (!m.onlyReasoning) s += 10
    if (m.credits) s += 2 /* a declared multiplier beats an unknown one */
    return s
  }
  return [...usable].sort((a, b) => score(b) - score(a))[0] ?? null
}

async function cloudModelReply(request: ModelRequest): Promise<ModelReply | null> {
  if (!cloud) return null
  const models = await cloud.llm.models.list()
  const model = pickCloudModel(models)
  if (!model) return null
  const label = `${model.id} (cloud LLM)`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    let answer = ''
    for await (const chunk of cloud.llm.chat.completions.create({
      model: model.id,
      messages: [
        { role: 'system', content: systemPrompt(request) },
        { role: 'user', content: userPrompt(request) },
      ],
      stream: true,
      temperature: 0.2,
      max_tokens: 2000,
      signal: controller.signal,
    })) {
      const delta = chunk.choices?.[0]?.delta?.content
      if (delta) answer += delta
    }
    if (answer.trim().length === 0) throw new Error('the model returned an empty reply')
    const parsed = parseModelJson(answer)
    if (!parsed) throw new Error('the model did not return JSON')
    return { framework: parsed, label }
  } finally {
    clearTimeout(timer)
  }
}

/* null means no model configured; other failures throw so the caller can label the fallback. */
export async function requestModelFramework(request: ModelRequest): Promise<ModelReply | null> {
  if (CLOUD_MODE) return cloudModelReply(request)

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: systemPrompt(request) },
          { role: 'user', content: userPrompt(request) },
        ],
        temperature: 0.2,
        max_tokens: 2000,
      }),
      signal: controller.signal,
    })

    const type = response.headers.get('content-type') ?? ''
    if (response.status === 404 || !type.includes('application/json')) return null
    if (response.status === 503) return null

    const payload = (await response.json()) as {
      error?: string
      choices?: Array<{ message?: { content?: string } }>
    }
    if (!response.ok) throw new Error(payload.error ?? `model proxy ${response.status}`)
    if (payload.error === 'no_key') return null

    const content = payload.choices?.[0]?.message?.content
    if (typeof content !== 'string' || content.trim().length === 0) {
      throw new Error('the model returned an empty reply')
    }
    const parsed = parseModelJson(content)
    if (!parsed) throw new Error('the model did not return JSON')
    return { framework: parsed, label: 'GLM-4-Flash (same-origin proxy)' }
  } finally {
    clearTimeout(timer)
  }
}
