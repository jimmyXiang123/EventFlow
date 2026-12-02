/* Planning logic for the paper-prototype model. */

import type { Project, Task, TaskStatus } from '../domain/types'
import { addDays, daysBetween, isRealIsoDate, parseDeadline, type RejectedDate } from './sourceAnalyser'

/* The working day the packer fills. */
export const DAY_START = '09:00'
export const DAY_END = '18:00'
export const LUNCH_START = '12:00'
export const LUNCH_END = '13:00'

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}

function minutesBetween(start: string, end: string): number {
  return toMinutes(end) - toMinutes(start)
}

function toClock(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/* Convert a block of working time into a clock end time. */
function clockEnd(startMin: number, workMin: number): number {
  const lunchStart = toMinutes(LUNCH_START)
  const lunchEnd = toMinutes(LUNCH_END)

  if (startMin >= lunchStart && startMin < lunchEnd) {
    return clockEnd(lunchEnd, workMin)
  }
  const end = startMin + workMin
  if (startMin < lunchStart && end > lunchStart) {
    return end + (lunchEnd - lunchStart)
  }
  return end
}

export interface PlanStep {
  name: string
  details: string
  hours: number
}

export interface PlanTemplate {
  id: string
  keywords: string[]
  steps: PlanStep[]
}

export const PLAN_TEMPLATES: PlanTemplate[] = [
  {
    id: 'presentation',
    keywords: ['presentation', 'slide', 'deck', 'ppt', 'rehearse', '汇报', '演讲', '幻灯片', '答辩'],
    steps: [
      { name: 'Understand the brief', details: 'List every requirement and the marks attached to it.', hours: 2 },
      { name: 'Decide the story', details: 'Agree the order of the sections before writing slides.', hours: 2 },
      { name: 'Build the slides', details: 'One point per slide, shared visual style.', hours: 4 },
      { name: 'Rehearse', details: 'Run through with a timer and practise the hand-overs.', hours: 2 },
      { name: 'Deliver', details: 'Present, then collect feedback.', hours: 1 },
    ],
  },
  {
    id: 'report',
    keywords: ['report', 'essay', 'literature', 'review', 'cite', 'citation', '论文', '文献', '综述', '报告'],
    steps: [
      { name: 'Scope the question', details: 'Restate the question in one sentence of your own.', hours: 1 },
      { name: 'Gather sources', details: 'Search, screen, and take structured notes per source.', hours: 5 },
      { name: 'Build the outline', details: 'One claim per paragraph, with evidence attached.', hours: 2 },
      { name: 'Write the draft', details: 'Write the body first, introduction and conclusion last.', hours: 6 },
      { name: 'Check and submit', details: 'Check every claim against a source, then format references.', hours: 2 },
    ],
  },
  {
    id: 'research',
    keywords: ['proposal', 'research', 'experiment', 'hypothesis', 'study', '研究', '开题', '实验'],
    steps: [
      { name: 'Frame the problem', details: 'State the gap and why it matters.', hours: 2 },
      { name: 'Review related work', details: 'Find the closest work and what it does not cover.', hours: 4 },
      { name: 'Design the method', details: 'Decide the procedure, data, and how success is judged.', hours: 3 },
      { name: 'Plan the work', details: 'Split the plan into weeks and list the risks.', hours: 2 },
      { name: 'Write it up', details: 'Assemble the sections and check the argument holds.', hours: 3 },
    ],
  },
  {
    id: 'event',
    keywords: ['event', 'venue', 'budget', 'guest', 'poster', 'promotion', 'catering', 'register',
      '活动', '场地', '预算', '嘉宾', '宣传', '报名'],
    steps: [
      { name: 'Fix the objective', details: 'Write the outcome and the number of people you expect.', hours: 1 },
      { name: 'Confirm the venue', details: 'Check availability, capacity and what the booking includes.', hours: 2 },
      { name: 'Agree the budget', details: 'List the costs and who approves them.', hours: 2 },
      { name: 'Invite people', details: 'Contact guests and speakers, then confirm attendance.', hours: 3 },
      { name: 'Promote and register', details: 'Prepare the notice and open sign-ups.', hours: 3 },
      { name: 'Run and review', details: 'Brief the helpers, run the event, then note what to change.', hours: 3 },
    ],
  },
  {
    id: 'application',
    keywords: ['application', 'apply', 'internship', 'cv', 'resume', 'statement', 'interview',
      '申请', '简历', '面试', '推荐信'],
    steps: [
      { name: 'Read the criteria', details: 'Note every requirement the reviewers will score.', hours: 1 },
      { name: 'Update the CV', details: 'Cut anything that does not match this role.', hours: 2 },
      { name: 'Write the statement', details: 'Answer the questions in the order they are asked.', hours: 4 },
      { name: 'Collect references', details: 'Ask early, and send the deadline with the request.', hours: 1 },
      { name: 'Check and submit', details: 'Proof-read, then keep the receipt of submission.', hours: 1 },
    ],
  },
  {
    id: 'generic',
    keywords: [],
    steps: [
      { name: 'Clarify the requirement', details: 'Write down what "done" looks like.', hours: 1 },
      { name: 'Gather what you need', details: 'List the inputs, people and approvals you depend on.', hours: 2 },
      { name: 'Do the work', details: 'Break the work into deliverable chunks.', hours: 5 },
      { name: 'Check and hand over', details: 'Review against the requirement, then deliver.', hours: 2 },
    ],
  },
]

export function matchTemplate(requirement: string): { template: PlanTemplate; hit: string[] } {
  const text = requirement.toLowerCase()
  let best: { template: PlanTemplate; hit: string[]; score: number } | null = null

  for (const template of PLAN_TEMPLATES) {
    const hit = template.keywords.filter((k) => text.includes(k.toLowerCase()))
    const score = hit.length
    if (score > 0 && (!best || score > best.score)) best = { template, hit, score }
  }

  return best ? { template: best.template, hit: best.hit } : { template: PLAN_TEMPLATES.at(-1)!, hit: [] }
}

export interface GenerateOptions {
  requirement: string
  projectId: string
  ownerId: string
  startDate: string
  startTime: string
  fallbackDeadline: string
}

export interface GeneratedPlan {
  tasks: Task[]
  templateId: string
  requirement: string
  deadline: string
  deadlinePhrase: string | null
/* Invalid candidate dates, with the reason each was refused. */
  invalidDates: RejectedDate[]
  unscheduledHours: number
/* True when the deadline came from the fallback rather than the text. */
  deadlineInferred: boolean
}

/* Turn a requirement into dated, time-slotted tasks. */
export function generatePlan(options: GenerateOptions, uid: (prefix: string) => string): GeneratedPlan {
  const { requirement, projectId, ownerId, startDate, startTime, fallbackDeadline } = options

  const { template } = matchTemplate(requirement)
  const parsed = parseDeadline(requirement)
  const deadline = parsed.date ?? fallbackDeadline

  const tasks: Task[] = []
  let day = startDate
  let cursor = Math.max(toMinutes(startTime), toMinutes(DAY_START))
  let previousId: string | null = null
  let unscheduledHours = 0

  for (const [index, step] of template.steps.entries()) {
// A deadline earlier than the day we have reached means the rest cannot be placed; keep the tasks so the user can still edit them.
    if (day > deadline) {
      unscheduledHours += step.hours
    }

    let startMin = cursor
    let endMin = clockEnd(startMin, step.hours * 60)

/* Roll to the next day when the step cannot finish before the working day ends. */
    if (endMin > toMinutes(DAY_END)) {
      day = addDays(day, 1)
      startMin = toMinutes(DAY_START)
      endMin = clockEnd(startMin, step.hours * 60)
    }
    if (endMin > toMinutes(DAY_END)) {
      startMin = toMinutes(DAY_START)
      endMin = toMinutes(DAY_END)
    }

    const id = uid('task')
    tasks.push({
      id,
      projectId,
      name: step.name,
      details: step.details,
      date: day,
      startTime: toClock(startMin),
      endTime: toClock(endMin),
      ownerId,
      status: index === 0 ? 'in_progress' : 'todo',
      dependsOn: previousId ? [previousId] : [],
      link: 'end',
      requirement,
    })

    previousId = id
    cursor = endMin
  }

  return {
    tasks,
    templateId: template.id,
    requirement,
    deadline,
    deadlinePhrase: parsed.phrase,
    invalidDates: parsed.rejected,
    unscheduledHours,
    deadlineInferred: parsed.date === null,
  }
}

export interface TaskInsight {
/* Predecessors that are not finished yet, so this task cannot start. */
  blockedBy: string[]
  affects: string[]
  isBlocked: boolean
  lateBy: number
}

export function analyseDependencies(tasks: Task[], today?: string): Map<string, TaskInsight> {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const successors = new Map<string, string[]>()
  for (const task of tasks) {
    for (const dep of task.dependsOn) {
      if (!byId.has(dep)) continue
      const list = successors.get(dep) ?? []
      list.push(task.id)
      successors.set(dep, list)
    }
  }

  const out = new Map<string, TaskInsight>()
  const reference = today ?? new Date().toISOString().slice(0, 10)

  for (const task of tasks) {
    const blockedBy = task.dependsOn.filter((id) => {
      const dep = byId.get(id)
      return dep ? dep.status !== 'done' : false
    })

    const affects: string[] = []
    const seen = new Set<string>()
    const stack = [...(successors.get(task.id) ?? [])]
    while (stack.length > 0) {
      const next = stack.pop()!
      if (seen.has(next)) continue
      seen.add(next)
      affects.push(next)
      stack.push(...(successors.get(next) ?? []))
    }

    const lateBy =
      task.status !== 'done' && task.date < reference
        ? Math.round(
            (new Date(`${reference}T00:00:00`).getTime() -
              new Date(`${task.date}T00:00:00`).getTime()) /
              86_400_000,
          )
        : 0

    out.set(task.id, { blockedBy, affects, isBlocked: blockedBy.length > 0, lateBy })
  }

  return out
}

export function topoOrder(tasks: Task[]): string[] {
  const ids = new Set(tasks.map((t) => t.id))
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const out: string[] = []
  const state = new Map<string, 'visiting' | 'done'>()

  const visit = (id: string) => {
    if (state.get(id) === 'done') return
// A cycle is impossible through the UI (the picker disables it), but a guard here keeps a corrupt stored project from hanging the render.
    if (state.get(id) === 'visiting') return
    state.set(id, 'visiting')
    const task = byId.get(id)
    if (task) for (const dep of task.dependsOn) if (ids.has(dep)) visit(dep)
    state.set(id, 'done')
    out.push(id)
  }

  for (const task of tasks) visit(task.id)
  return out
}

export function wouldCreateCycle(tasks: Task[], taskId: string, dependsOnId: string): boolean {
  if (taskId === dependsOnId) return true
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const seen = new Set<string>()
  const stack = [dependsOnId]
  while (stack.length > 0) {
    const cur = stack.pop()!
    if (cur === taskId) return true
    if (seen.has(cur)) continue
    seen.add(cur)
    const task = byId.get(cur)
    if (task) stack.push(...task.dependsOn)
  }
  return false
}

export interface ProjectStats {
  total: number
  done: number
  inProgress: number
  atRisk: number
  blocked: number
  todo: number
  working: number
  daysRemaining: number
  progressPct: number
}

export function projectStats(project: Project, today: string): ProjectStats {
  const tasks = project.tasks
  const count = (s: TaskStatus) => tasks.filter((t) => t.status === s).length
  const daysRemaining = Math.round(
    (new Date(`${project.endDate}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) /
      86_400_000,
  )
  /*
   * "At risk" must agree with the Risks list on the same page: the list calls an
   * unfinished task past its date a risk (risk.overdue), so the count includes
   * those too. The stat card shows `atRisk + blocked`, so blocked work is left
   * out here to avoid counting a late-and-blocked task twice.
   */
  const atRiskIds = new Set(
    tasks
      .filter((t) => t.status !== 'blocked' && t.status !== 'done' && (t.status === 'at_risk' || t.date < today))
      .map((t) => t.id),
  )

  return {
    total: tasks.length,
    done: count('done'),
    inProgress: count('in_progress'),
    atRisk: atRiskIds.size,
    blocked: count('blocked'),
    todo: count('todo'),
    working: new Set(tasks.filter((t) => t.status !== 'done').map((t) => t.ownerId)).size,
    daysRemaining,
// Guard the division: an empty project is 0% done, not NaN.
    progressPct: tasks.length === 0 ? 0 : Math.round((count('done') / tasks.length) * 100),
  }
}

export interface Risk {
  taskId: string
  taskName: string
  severity: 'high' | 'medium'
  key: string
  params: Record<string, string | number>
}

/* Which tasks need attention, and what to do about them. */
export function risksAndAdvice(project: Project, today: string): Risk[] {
  const insights = analyseDependencies(project.tasks, today)
  const risks: Risk[] = []

  for (const task of project.tasks) {
    const insight = insights.get(task.id)
    if (!insight) continue

    if (task.status === 'blocked') {
      risks.push({
        taskId: task.id,
        taskName: task.name,
        severity: 'high',
        key: 'risk.blocked',
        params: { task: task.name, n: insight.affects.length },
      })
      continue
    }

    if (task.status === 'at_risk') {
      risks.push({
        taskId: task.id,
        taskName: task.name,
        severity: 'high',
        key: 'risk.atRisk',
        params: { task: task.name, date: task.date, n: insight.affects.length },
      })
      continue
    }

    if (insight.lateBy > 0) {
      risks.push({
        taskId: task.id,
        taskName: task.name,
        severity: 'high',
        key: 'risk.overdue',
        params: { task: task.name, days: insight.lateBy, n: insight.affects.length },
      })
      continue
    }

    if (insight.affects.length >= 3 && task.status !== 'done') {
      risks.push({
        taskId: task.id,
        taskName: task.name,
        severity: 'medium',
        key: 'risk.bottleneck',
        params: { task: task.name, n: insight.affects.length },
      })
    }
  }

  const stats = projectStats(project, today)
  if (stats.daysRemaining >= 0 && stats.daysRemaining <= 2 && stats.progressPct < 100) {
    risks.push({
      taskId: '',
      taskName: '',
      severity: 'medium',
      key: 'risk.tightEnd',
      params: { days: stats.daysRemaining, pct: stats.progressPct },
    })
  }

  return risks.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'high' ? -1 : 1))
}

export interface TaskAnalysis {
  taskCount: number
  totalHours: number
  spanDays: number
  bottleneck: { id: string; name: string; affects: number } | null
  slackHours: number
  summaryKey: string
  summaryParams: Record<string, string | number>
}

export function taskAnalysis(project: Project): TaskAnalysis {
  const tasks = project.tasks
  const totalHours = tasks.reduce(
    (sum, t) => sum + (toMinutes(t.endTime) - toMinutes(t.startTime)) / 60,
    0,
  )

  const dates = [...new Set(tasks.map((t) => t.date))].filter(isRealIsoDate).sort()
  const spanDays = dates.length === 0 ? 0 : dates.length

  const insights = analyseDependencies(tasks)
  const doneIds = new Set(tasks.filter((t) => t.status === 'done').map((t) => t.id))
  let bottleneck: TaskAnalysis['bottleneck'] = null
  for (const task of tasks) {
    if (task.status === 'done') continue
// A finished successor cannot slip, so it must not inflate the count.
    const affects = (insights.get(task.id)?.affects ?? []).filter((id) => !doneIds.has(id)).length
    if (!bottleneck || affects > bottleneck.affects) {
      bottleneck = { id: task.id, name: task.name, affects }
    }
  }
  if (bottleneck && bottleneck.affects === 0) bottleneck = null

  const capacityHours = Math.max(0, spanDays) * 6
  const slackHours = Math.round((capacityHours - totalHours) * 10) / 10

  const summaryKey =
    slackHours < 0 ? 'analysis.overloaded' : slackHours <= 3 ? 'analysis.tight' : 'analysis.roomy'

  return {
    taskCount: tasks.length,
    totalHours: Math.round(totalHours * 10) / 10,
    spanDays,
    bottleneck,
    slackHours,
    summaryKey,
    summaryParams: { hours: Math.round(totalHours), days: spanDays, slack: Math.abs(slackHours) },
  }
}

export const DAILY_CAPACITY_HOURS = 6

export interface Feasibility {
  requiredHours: number
  availableHours: number
  gapHours: number
  windowDays: number
  state: 'ok' | 'tight' | 'over'
  reasons: Array<{ key: string; params: Record<string, string | number>; taskId?: string }>
  lateTaskIds: string[]
}

/* Does this plan fit the time available before its deadline? */
export function feasibility(plan: GeneratedPlan, today: string): Feasibility {
  const tasks = plan.tasks
  const requiredHours = Math.round(tasks.reduce((sum, t) => sum + minutesBetween(t.startTime, t.endTime) / 60, 0) * 10) / 10

  const windowDays = Math.max(1, daysBetween(today, plan.deadline) + 1)
  const availableHours = windowDays * DAILY_CAPACITY_HOURS
  const gapHours = Math.round((requiredHours - availableHours) * 10) / 10

  const lateTaskIds = tasks.filter((t) => t.date > plan.deadline).map((t) => t.id)

  const reasons: Feasibility['reasons'] = []
  if (gapHours > 0) {
    reasons.push({
      key: 'feasibility.shortfall',
      params: { required: Math.round(requiredHours), available: Math.round(availableHours), gap: Math.round(gapHours) },
    })
  }
  if (lateTaskIds.length > 0) {
    reasons.push({ key: 'feasibility.late', params: { n: lateTaskIds.length } })
  }
  if (plan.unscheduledHours > 0) {
    reasons.push({ key: 'feasibility.unscheduled', params: { n: Math.round(plan.unscheduledHours) } })
  }
  if (plan.deadlineInferred) {
    reasons.push({ key: 'feasibility.assumedDeadline', params: {} })
  }

// "tight" is a warning, not a failure: within a quarter of the budget is worth flagging, but it is not the same as a plan that cannot fit at all.
  const state: Feasibility['state'] =
    lateTaskIds.length > 0 || gapHours > availableHours * 0.25
      ? 'over'
      : gapHours > 0
        ? 'tight'
        : 'ok'

  return { requiredHours, availableHours, gapHours, windowDays, state, reasons, lateTaskIds }
}

export function rebaseFromProject(
  source: Project,
  options: { requirement: string; ownerId: string; anchorDate: string; newId: (prefix: string) => string },
): GeneratedPlan {
  const { requirement, ownerId, anchorDate, newId } = options

  const firstDate = source.tasks.reduce(
    (min, t) => (t.date < min ? t.date : min),
    source.tasks[0]?.date ?? anchorDate,
  )

  const idMap = new Map<string, string>()
  for (const task of source.tasks) idMap.set(task.id, newId('t'))

  const deadline = maxDate(source.tasks.map((t) => t.date)) ?? anchorDate
  const shift = daysBetween(firstDate, anchorDate)

  const tasks: Task[] = source.tasks.map((task) => ({
    ...task,
    id: idMap.get(task.id)!,
    projectId: 'pending',
    date: addDays(task.date, shift),
    status: 'todo' as const,
    ownerId,
    dependsOn: task.dependsOn.map((d) => idMap.get(d)).filter((d): d is string => Boolean(d)),
    requirement,
  }))

  return {
    tasks,
    templateId: matchTemplate(requirement).template.id,
    requirement,
    deadline: addDays(deadline, shift),
    deadlinePhrase: null,
    invalidDates: [],
    unscheduledHours: 0,
    deadlineInferred: false,
  }
}

const maxDate = (dates: string[]): string | null =>
  dates.length === 0 ? null : dates.reduce((max, d) => (d > max ? d : max), dates[0])
