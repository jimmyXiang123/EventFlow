/**
 * Self-checking tests for EventFlow's pure logic.
 *
 * Plain assertions with no test-runner dependency, so they run offline with the
 * bundled Node:
 *
 *   node --experimental-strip-types qa/logic.test.mjs
 *
 * They cover the parts a marker is most likely to probe: deadline extraction from
 * prose, calendar-safe dates, requirement-to-plan generation, the working-day
 * packer, dependency analysis, cycle refusal, project statistics and the risks
 * list. Everything here is a pure function, so a failure points at the logic rather
 * than at React.
 */

import assert from 'node:assert/strict'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const srcDir = join(here, '..', 'src')
/** Windows needs real file:// URLs for dynamic import. */
const srcFile = (rel) => pathToFileURL(join(srcDir, rel)).href

/* ------------------------------------------------------------------ *
 * Load the TypeScript sources by stripping types at runtime.
 *
 * Node erases type annotations natively (`--experimental-strip-types`), so the
 * real `src/*.ts` files are imported directly — no bundler, no test framework, and
 * no risk of the tests drifting from the shipped logic. The only thing Node needs
 * help with is the extensionless relative imports the bundler resolves for us.
 * ------------------------------------------------------------------ */

const { register } = await import('node:module')
register(pathToFileURL(join(here, 'ts-resolve.mjs')).href)
// Give the loader a tick to attach before the dynamic imports below.
await new Promise((resolve) => setTimeout(resolve, 0))

const dates = await import(srcFile('lib/sourceAnalyser.ts'))
const planner = await import(srcFile('lib/planner.ts'))
const types = await import(srcFile('domain/types.ts'))
const sim = await import(srcFile('lib/similarity.ts'))
const seedMod = await import(srcFile('lib/seed.ts'))
const access = await import(srcFile('lib/access.ts'))
const requestsMod = await import(srcFile('lib/requests.ts'))
const emailMod = await import(srcFile('lib/emailAnalysis.ts'))
const recMod = await import(srcFile('lib/taskRecommendations.ts'))
const nameMod = await import(srcFile('lib/displayName.ts'))
const modelClient = await import(srcFile('lib/modelClient.ts'))
const brief = await import(srcFile('lib/briefComposer.ts'))

const { parseDeadline, isRealDate, isRealIsoDate, addDays, daysBetween } = dates
const {
  generatePlan,
  matchTemplate,
  analyseDependencies,
  topoOrder,
  wouldCreateCycle,
  projectStats,
  risksAndAdvice,
  taskAnalysis,
  feasibility,
  rebaseFromProject,
  DAILY_CAPACITY_HOURS,
  PLAN_TEMPLATES,
  DAY_START,
  DAY_END,
} = planner
const { findSimilarProjects, DEFAULT_THRESHOLD, contentWords } = sim
const { STATUS_LABEL, GROUP_HOME } = types

let passed = 0
let failed = 0
const failures = []

function test(name, fn) {
  try {
    fn()
    passed += 1
    console.log(`  ok   ${name}`)
  } catch (err) {
    failed += 1
    failures.push({ name, message: err.message })
    console.log(`  FAIL ${name}`)
  }
}

/** Stable ids so generated plans are comparable between runs. */
function makeUid() {
  let n = 0
  return (prefix) => {
    n += 1
    return `${prefix}_${n}`
  }
}

const REF = new Date('2026-10-16T09:00:00')

const BRIEF =
  'Deliver a 12-minute presentation plus 5 minutes of questions. Submit the slide deck as ' +
  'PDF by 27 October 2026 before 17:00. The presentation should cover the motivation, the ' +
  'related work, the target users and a walkthrough of the design.'

/* ------------------------------------------------------------------ *
 * Calendar-safe dates
 *
 * These exist because `new Date(2026, 1, 31)` does not throw: it rolls over to
 * 3 March, so an impossible date would otherwise become a plausible-looking one.
 * ------------------------------------------------------------------ */

console.log('\ncalendar-safe dates')

test('the validator rejects dates that do not exist', () => {
  assert.equal(isRealDate(2026, 2, 31), false, '31 February must be refused')
  assert.equal(isRealDate(2026, 4, 31), false, '31 April must be refused')
  assert.equal(isRealDate(2026, 6, 31), false, '31 June must be refused')
  assert.equal(isRealDate(2026, 13, 1), false, 'month 13 must be refused')
  assert.equal(isRealDate(2026, 0, 10), false, 'month 0 must be refused')
  assert.equal(isRealDate(2026, 5, 0), false, 'day 0 must be refused')
})

test('the validator accepts real dates including leap years', () => {
  assert.equal(isRealDate(2026, 2, 28), true)
  assert.equal(isRealDate(2026, 12, 31), true)
  assert.equal(isRealDate(2024, 2, 29), true, '2024 is a leap year')
  assert.equal(isRealDate(2026, 2, 29), false, '2026 is not a leap year')
})

test('isRealIsoDate validates the string form used by the date inputs', () => {
  assert.equal(isRealIsoDate('2026-10-27'), true)
  assert.equal(isRealIsoDate('2026-02-31'), false)
  assert.equal(isRealIsoDate('2026-2-3'), false, 'must be zero-padded')
  assert.equal(isRealIsoDate('not a date'), false)
  assert.equal(isRealIsoDate(''), false)
})

test('addDays and daysBetween agree with each other', () => {
  assert.equal(addDays('2026-10-16', 11), '2026-10-27')
  assert.equal(addDays('2026-12-31', 1), '2027-01-01', 'must cross a year boundary')
  assert.equal(addDays('2026-03-01', -1), '2026-02-28')
  assert.equal(daysBetween('2026-10-16', '2026-10-27'), 11)
  assert.equal(daysBetween('2026-10-27', '2026-10-16'), -11)
})

/* ------------------------------------------------------------------ *
 * Deadline extraction
 * ------------------------------------------------------------------ */

console.log('\ndeadline extraction')

test('a stated deadline is found and its phrase reported', () => {
  const r = parseDeadline(BRIEF, REF)
  assert.equal(r.date, '2026-10-27')
  assert.match(r.phrase, /27 October 2026/)
  assert.equal(r.rejected.length, 0)
})

test('"5 minutes" is not mistaken for a date', () => {
  // The brief contains "5 minutes of questions" before the real deadline. Taking
  // the first regex hit would have produced a May date instead of October.
  const r = parseDeadline(BRIEF, REF)
  assert.equal(r.date, '2026-10-27', 'must not match the "5 minutes" phrase')
})

test('an impossible date is skipped and reported, not rolled over', () => {
  const text = 'The pack is due on 31 February, but the hand-in is 20 December 2026.'
  const r = parseDeadline(text, REF)
  assert.equal(r.date, '2026-12-20', 'must fall through to the next valid date')
  assert.equal(r.rejected.length, 1)
  assert.match(r.rejected[0].phrase, /31 February/)
  assert.match(r.rejected[0].wouldBe, /^\d{4}-02-31$/)
})

test('Chinese dates parse with and without spaces', () => {
  assert.equal(parseDeadline('请在 10 月 27 日之前提交。', REF).date, '2026-10-27')
  assert.equal(parseDeadline('请在 10月27日之前提交。', REF).date, '2026-10-27')
  assert.equal(parseDeadline('提交时间 2026 年 12 月 20 日。', REF).date, '2026-12-20')
  assert.equal(parseDeadline('十一月五日交。', REF).date, '2026-11-05')
})

test('a spaced impossible Chinese date is reported rather than missed', () => {
  const r = parseDeadline('材料原定 2 月 31 日交，但最终提交时间是 2026 年 12 月 20 日。', REF)
  assert.equal(r.date, '2026-12-20')
  assert.equal(r.rejected.length, 1)
  assert.match(r.rejected[0].phrase, /2 月 31 日/)
})

test('a text with no date returns nothing usable', () => {
  const r = parseDeadline('Please finish the report soon.', REF)
  assert.equal(r.date, null)
  assert.equal(r.phrase, null)
})

/* ------------------------------------------------------------------ *
 * R1 — requirement to plan
 * ------------------------------------------------------------------ */

console.log('\nR1 requirement to plan')

test('the template matcher picks the right process for a brief', () => {
  assert.equal(matchTemplate(BRIEF).template.id, 'presentation')
  assert.equal(matchTemplate('Write a literature review of twenty papers.').template.id, 'report')
  assert.equal(matchTemplate('Prepare a research proposal with a method section.').template.id, 'research')
  assert.equal(matchTemplate('整理一下报销材料').template.id, 'generic')
})

test('a generated plan is dated, timed and editable', () => {
  const plan = generatePlan(
    {
      requirement: BRIEF,
      projectId: 'p1',
      ownerId: 'u1',
      startDate: '2026-10-16',
      startTime: '09:00',
      fallbackDeadline: '2026-10-30',
    },
    makeUid(),
  )
  assert.ok(plan.tasks.length >= 4, `expected several steps, got ${plan.tasks.length}`)
  assert.equal(plan.deadline, '2026-10-27', 'the deadline must come from the text')

  for (const task of plan.tasks) {
    assert.match(task.date, /^\d{4}-\d{2}-\d{2}$/, `${task.name} has no ISO date`)
    assert.match(task.startTime, /^\d{2}:\d{2}$/, `${task.name} has no start time`)
    assert.ok(
      task.endTime > task.startTime,
      `${task.name} ends at or before it starts: ${task.startTime}–${task.endTime}`,
    )
    assert.equal(task.ownerId, 'u1')
    assert.ok(task.name.length > 0)
    assert.ok(task.details.length > 0, `${task.name} has no details line`)
  }
})

test('every step except the first waits for the step before it', () => {
  const plan = generatePlan(
    {
      requirement: BRIEF,
      projectId: 'p1',
      ownerId: 'u1',
      startDate: '2026-10-16',
      startTime: '09:00',
      fallbackDeadline: '2026-10-30',
    },
    makeUid(),
  )
  assert.deepEqual(plan.tasks[0].dependsOn, [], 'the first step must be startable')
  for (let i = 1; i < plan.tasks.length; i += 1) {
    assert.deepEqual(
      plan.tasks[i].dependsOn,
      [plan.tasks[i - 1].id],
      `step ${i + 1} does not wait for step ${i}`,
    )
  }
})

test('the packer keeps work inside the working day', () => {
  const plan = generatePlan(
    {
      requirement: 'Write a report with many sections.',
      projectId: 'p1',
      ownerId: 'u1',
      startDate: '2026-10-16',
      startTime: '09:00',
      fallbackDeadline: '2026-11-30',
    },
    makeUid(),
  )
  for (const task of plan.tasks) {
    assert.ok(
      task.startTime >= DAY_START,
      `${task.name} starts before the working day: ${task.startTime}`,
    )
    assert.ok(task.endTime <= DAY_END, `${task.name} runs past the day: ${task.endTime}`)
  }
})

test('no time slot starts or ends inside the lunch break', () => {
  /*
   * A long step legitimately spans lunch: its estimate is hours of *work*, so a
   * six-hour step from 09:00 occupies the day until 16:00 with the break inside
   * that span. What must never happen is a slot that begins at 12:30 or ends at
   * 12:30, because then the calendar is claiming work happens over lunch.
   */
  const plan = generatePlan(
    {
      requirement: 'Write a report.',
      projectId: 'p1',
      ownerId: 'u1',
      startDate: '2026-10-16',
      startTime: '09:00',
      fallbackDeadline: '2026-11-30',
    },
    makeUid(),
  )
  const inLunch = (t) => t >= '12:00' && t < '13:00'
  for (const task of plan.tasks) {
    assert.equal(
      inLunch(task.startTime),
      false,
      `${task.name} starts at ${task.startTime}, inside the lunch break`,
    )
    assert.equal(
      inLunch(task.endTime),
      false,
      `${task.name} ends at ${task.endTime}, inside the lunch break`,
    )
  }
})

test('a requirement with no date still produces a plan with a deadline', () => {
  const plan = generatePlan(
    {
      requirement: 'Sort the filing cabinet.',
      projectId: 'p1',
      ownerId: 'u1',
      startDate: '2026-10-16',
      startTime: '09:00',
      fallbackDeadline: '2026-10-30',
    },
    makeUid(),
  )
  assert.equal(plan.deadlineInferred, true, 'the caller must know the date was assumed')
  assert.equal(plan.deadline, '2026-10-30')
  assert.ok(plan.tasks.length > 0)
})

test('an impossible date in the requirement is surfaced, not used', () => {
  const plan = generatePlan(
    {
      requirement: 'Submit the pack on 31 February.',
      projectId: 'p1',
      ownerId: 'u1',
      startDate: '2026-10-16',
      startTime: '09:00',
      fallbackDeadline: '2026-10-30',
    },
    makeUid(),
  )
  assert.equal(plan.invalidDates.length, 1, 'the impossible date must be reported')
  assert.notEqual(plan.deadline, '2026-02-31')
})

/* ------------------------------------------------------------------ *
 * R3 — dependencies
 * ------------------------------------------------------------------ */

console.log('\nR3 dependencies')

/** A -> B -> D and A -> C -> D, so D joins two chains. */
function chainTasks() {
  return [
    { id: 'a', name: 'A', date: '2026-10-10', startTime: '09:00', endTime: '10:00', dependsOn: [], status: 'done', ownerId: 'u1', projectId: 'p', details: '', link: 'end' },
    { id: 'b', name: 'B', date: '2026-10-11', startTime: '09:00', endTime: '10:00', dependsOn: ['a'], status: 'done', ownerId: 'u1', projectId: 'p', details: '', link: 'end' },
    { id: 'c', name: 'C', date: '2026-10-11', startTime: '10:00', endTime: '11:00', dependsOn: ['a'], status: 'in_progress', ownerId: 'u2', projectId: 'p', details: '', link: 'end' },
    { id: 'd', name: 'D', date: '2026-10-12', startTime: '09:00', endTime: '11:00', dependsOn: ['b', 'c'], status: 'todo', ownerId: 'u1', projectId: 'p', details: '', link: 'end' },
  ]
}

test('blockedBy lists only predecessors that are not finished', () => {
  const insights = analyseDependencies(chainTasks(), '2026-10-12')
  assert.deepEqual(insights.get('d').blockedBy, ['c'], 'b is done, c is not')
  assert.equal(insights.get('d').isBlocked, true)
  assert.deepEqual(insights.get('b').blockedBy, [], 'a is done, so b is free')
})

test('affects is the full downstream cascade, not just the next task', () => {
  const insights = analyseDependencies(chainTasks(), '2026-10-12')
  assert.deepEqual(insights.get('a').affects.sort(), ['b', 'c', 'd'])
  assert.deepEqual(insights.get('b').affects, ['d'])
  assert.deepEqual(insights.get('d').affects, [], 'the last task holds nothing up')
})

test('a task past its own date reports how late it is', () => {
  const insights = analyseDependencies(chainTasks(), '2026-10-15')
  assert.equal(insights.get('c').lateBy, 4, 'C was due on the 11th')
  assert.equal(insights.get('a').lateBy, 0, 'done tasks are never late')
})

test('topological order puts every predecessor first', () => {
  const order = topoOrder(chainTasks())
  const index = new Map(order.map((id, i) => [id, i]))
  for (const task of chainTasks()) {
    for (const dep of task.dependsOn) {
      assert.ok(index.get(dep) < index.get(task.id), `${dep} must come before ${task.id}`)
    }
  }
})

test('a cycle is refused before it is created', () => {
  const tasks = chainTasks()
  assert.equal(wouldCreateCycle(tasks, 'a', 'd'), true, 'a waiting for d closes the loop')
  assert.equal(wouldCreateCycle(tasks, 'a', 'a'), true, 'a task cannot wait for itself')
  assert.equal(wouldCreateCycle(tasks, 'c', 'b'), false, 'c and b are siblings')
})

test('topological order survives a corrupt cycle instead of hanging', () => {
  const tasks = chainTasks()
  tasks[0].dependsOn = ['d'] // corrupt: a now waits for d
  const order = topoOrder(tasks)
  assert.equal(order.length, tasks.length, 'every task must still appear once')
})

/* ------------------------------------------------------------------ *
 * R4 — statistics and risk
 * ------------------------------------------------------------------ */

console.log('\nR4 statistics and risk')

function projectOf(tasks, endDate = '2026-10-24') {
  return {
    id: 'p',
    name: 'P',
    kind: 'team',
    createdBy: 'u_jiawen',
    startDate: '2026-10-10',
    endDate,
    favourite: false,
    lastOpened: '',
    tasks,
  }
}

test('statistics count each status and compute progress', () => {
  const stats = projectStats(projectOf(chainTasks()), '2026-10-12')
  assert.equal(stats.total, 4)
  assert.equal(stats.done, 2)
  assert.equal(stats.inProgress, 1)
  assert.equal(stats.todo, 1)
  assert.equal(stats.working, 2, 'two distinct people still have open work')
  assert.equal(stats.progressPct, 50, 'two of four are done')
  assert.equal(stats.daysRemaining, 12)
})

test('the at-risk count matches the overdue work the risks list names', () => {
  /*
   * The trial report caught the team page showing "0 at risk" while the Risks
   * list named three late tasks: the stat counted a status label, the list
   * computed lateness. Both are keyed to the same predicate now, so a project
   * whose open tasks are all past due must agree between the two.
   */
  const tasks = chainTasks().map((t) => (t.status === 'done' ? t : { ...t, date: '2026-10-11' }))
  const stats = projectStats(projectOf(tasks), '2026-10-13')
  const risks = risksAndAdvice(projectOf(tasks), '2026-10-13')
  const overdue = risks.filter((r) => r.key === 'risk.overdue').length
  assert.equal(overdue, 2, 'the two open tasks are both late')
  assert.equal(stats.atRisk + stats.blocked, overdue + stats.blocked, 'count and list agree')
})

test('an empty project is 0% done rather than NaN', () => {
  const stats = projectStats(projectOf([]), '2026-10-12')
  assert.equal(stats.total, 0)
  assert.equal(stats.progressPct, 0)
  assert.ok(Number.isFinite(stats.progressPct))
})

test('a finished project does not report a risk', () => {
  const tasks = chainTasks().map((t) => ({ ...t, status: 'done' }))
  const risks = risksAndAdvice(projectOf(tasks), '2026-10-12')
  assert.equal(risks.length, 0)
})

test('a blocked task becomes a high risk naming what it holds up', () => {
  const tasks = chainTasks()
  tasks[2].status = 'blocked'
  const risks = risksAndAdvice(projectOf(tasks), '2026-10-12')
  const blocked = risks.find((r) => r.taskId === 'c')
  assert.ok(blocked, 'the blocked task must appear')
  assert.equal(blocked.severity, 'high')
  assert.equal(blocked.key, 'risk.blocked')
  assert.equal(blocked.params.n, 1, 'C holds up D')
})

test('risks lead with the most severe item', () => {
  const tasks = chainTasks()
  tasks[2].status = 'blocked'
  tasks[1].status = 'at_risk'
  const risks = risksAndAdvice(projectOf(tasks), '2026-10-12')
  assert.ok(risks.length >= 2)
  assert.equal(risks[0].severity, 'high')
})

test('a project near its end with work left is itself a risk', () => {
  const tasks = chainTasks()
  const risks = risksAndAdvice(projectOf(tasks, '2026-10-13'), '2026-10-12')
  assert.ok(
    risks.some((r) => r.key === 'risk.tightEnd'),
    'one day left and half the work open must be flagged',
  )
})

/* ------------------------------------------------------------------ *
 * Personal analysis panel
 * ------------------------------------------------------------------ */

console.log('\nanalysis panel')

test('the analysis adds up hours and days from the tasks', () => {
  const analysis = taskAnalysis(projectOf(chainTasks()))
  assert.equal(analysis.taskCount, 4)
  assert.equal(analysis.totalHours, 5, '1 + 1 + 1 + 2 hours')
  assert.equal(analysis.spanDays, 3, '10, 11 and 12 October')
})

test('only unfinished work can be the bottleneck', () => {
  const analysis = taskAnalysis(projectOf(chainTasks()))
  // a and b are done in this fixture. Reporting `a` as the thing everything is
  // waiting behind was misleading: a finished task cannot slip any more.
  assert.ok(analysis.bottleneck, 'C holds up D, so there is still a bottleneck')
  assert.equal(analysis.bottleneck.id, 'c')
  assert.equal(analysis.bottleneck.affects, 1, 'only unfinished successors count')
})

test('a fully finished chain reports no bottleneck', () => {
  const done = chainTasks().map((t) => ({ ...t, status: 'done' }))
  assert.equal(taskAnalysis(projectOf(done)).bottleneck, null)
})

test('a flat plan reports no bottleneck', () => {
  const flat = [
    { id: 'x', name: 'X', date: '2026-10-10', startTime: '09:00', endTime: '10:00', dependsOn: [], status: 'todo', ownerId: 'u1', projectId: 'p', details: '', link: 'end' },
    { id: 'y', name: 'Y', date: '2026-10-10', startTime: '11:00', endTime: '12:00', dependsOn: [], status: 'todo', ownerId: 'u1', projectId: 'p', details: '', link: 'end' },
  ]
  assert.equal(taskAnalysis(projectOf(flat)).bottleneck, null)
})

/* ------------------------------------------------------------------ *
 * Static data sanity
 * ------------------------------------------------------------------ */

console.log('\nmodel sanity')

test('every template has steps with names, details and positive hours', () => {
  for (const template of PLAN_TEMPLATES) {
    assert.ok(template.steps.length > 0, `${template.id} has no steps`)
    for (const step of template.steps) {
      assert.ok(step.name.length > 0, `${template.id} has a step with no name`)
      assert.ok(step.details.length > 0, `${template.id}/${step.name} has no details`)
      assert.ok(step.hours > 0, `${template.id}/${step.name} has non-positive hours`)
    }
  }
})

test('every status has a display label', () => {
  for (const status of ['todo', 'in_progress', 'at_risk', 'blocked', 'done']) {
    assert.ok(STATUS_LABEL[status], `status ${status} has no label`)
  }
})

test('all four CW1 groups have a landing page that exists', () => {
  const groups = ['individual_executor', 'individual_optimizer', 'collab_member', 'collab_coordinator']
  const pages = new Set(['home', 'personal', 'team', 'history'])
  for (const group of groups) {
    const home = GROUP_HOME[group]
    assert.ok(home, `${group} has no landing page`)
    assert.ok(pages.has(home.page), `${group} points at unknown page ${home.page}`)
  }
})

/* ------------------------------------------------------------------ *
 * Reusing a past plan
 * ------------------------------------------------------------------ */

const seeded = seedMod.seedProjects()
const ANCHOR = '2026-10-23'

/** A past project whose dates are well in the past, which is the case that broke. */
const oldProject = (() => {
  const base = seeded.find((p) => p.tasks.length >= 4)
  return {
    ...base,
    id: 'old',
    startDate: '2026-05-01',
    endDate: '2026-05-20',
    tasks: base.tasks.map((t, i) => ({
      ...t,
      id: `old-${i}`,
      projectId: 'old',
      date: addDays('2026-05-01', i * 3),
      status: i < 2 ? 'done' : 'in_progress',
      ownerId: 'someone-else',
      dependsOn: i === 0 ? [] : [`old-${i - 1}`],
    })),
  }
})()

test('reuse re-anchors the dates instead of copying the old ones', () => {
  const plan = rebaseFromProject(oldProject, {
    requirement: 'A new brief',
    ownerId: 'me',
    anchorDate: ANCHOR,
    newId: makeUid(),
  })
  const earliest = plan.tasks.reduce((min, t) => (t.date < min ? t.date : min), plan.tasks[0].date)
  assert.equal(earliest, ANCHOR, 'the reused plan must start on the anchor date')
  for (const task of plan.tasks) {
    assert.ok(
      task.date >= ANCHOR,
      `reused task ${task.name} kept a date in the past (${task.date})`,
    )
  }
})

test('reuse preserves the spacing between steps', () => {
  const plan = rebaseFromProject(oldProject, {
    requirement: 'A new brief',
    ownerId: 'me',
    anchorDate: ANCHOR,
    newId: makeUid(),
  })
  const sourceGaps = oldProject.tasks.slice(1).map((t, i) => daysBetween(oldProject.tasks[i].date, t.date))
  const copiedGaps = plan.tasks.slice(1).map((t, i) => daysBetween(plan.tasks[i].date, t.date))
  assert.deepEqual(copiedGaps, sourceGaps, 'the shape of the plan is what is worth keeping')
})

test('reuse resets progress and ownership', () => {
  const plan = rebaseFromProject(oldProject, {
    requirement: 'A new brief',
    ownerId: 'me',
    anchorDate: ANCHOR,
    newId: makeUid(),
  })
  for (const task of plan.tasks) {
    assert.equal(task.status, 'todo', 'last time’s progress is not this time’s progress')
    assert.equal(task.ownerId, 'me', 'the previous owner must not be inherited')
  }
})

test('reuse keeps the dependency chain intact and remapped', () => {
  const plan = rebaseFromProject(oldProject, {
    requirement: 'A new brief',
    ownerId: 'me',
    anchorDate: ANCHOR,
    newId: makeUid(),
  })
  const ids = new Set(plan.tasks.map((t) => t.id))
  for (const task of plan.tasks) {
    for (const dep of task.dependsOn) {
      assert.ok(ids.has(dep), `dependency ${dep} points at a task that does not exist`)
    }
  }
  // Same number of edges as the original: the chain was not silently dropped.
  const edges = (p) => p.tasks.reduce((n, t) => n + t.dependsOn.length, 0)
  assert.equal(edges(plan), edges(oldProject))
})

test('reuse carries the new requirement, not the old project name', () => {
  const plan = rebaseFromProject(oldProject, {
    requirement: 'Submit the ADS401 portfolio by 4 December',
    ownerId: 'me',
    anchorDate: ANCHOR,
    newId: makeUid(),
  })
  assert.equal(plan.requirement, 'Submit the ADS401 portfolio by 4 December')
  assert.ok(!/Reused from/.test(plan.requirement), 'the requirement must not be overwritten')
  for (const task of plan.tasks) {
    assert.equal(task.requirement, plan.requirement)
  }
})

test('reuse never modifies the project it read', () => {
  const before = JSON.stringify(oldProject)
  rebaseFromProject(oldProject, {
    requirement: 'Anything',
    ownerId: 'me',
    anchorDate: ANCHOR,
    newId: makeUid(),
  })
  assert.equal(JSON.stringify(oldProject), before)
})

test('a reused plan is still a valid plan for analysis', () => {
  const plan = rebaseFromProject(oldProject, {
    requirement: 'A new brief',
    ownerId: 'me',
    anchorDate: ANCHOR,
    newId: makeUid(),
  })
  const insights = analyseDependencies(plan.tasks, ANCHOR)
  assert.equal(insights.size, plan.tasks.length)
  // Rewriting the ids must not have introduced a cycle.
  const order = topoOrder(plan.tasks)
  assert.equal(order.length, plan.tasks.length, 'the reused dependency graph has a cycle')
})

/* ------------------------------------------------------------------ *
 * Feasibility
 * ------------------------------------------------------------------ */

/** A minimal plan of `n` one-hour steps, due `days` after the anchor. */
function planOf(n, days, hoursEach = 1) {
  const tasks = []
  for (let i = 0; i < n; i += 1) {
    tasks.push({
      id: `t${i}`,
      projectId: 'p',
      name: `Step ${i}`,
      details: '',
      date: addDays(ANCHOR, i),
      startTime: DAY_START,
      endTime: `${String(9 + hoursEach).padStart(2, '0')}:00`,
      ownerId: 'me',
      status: 'todo',
      dependsOn: [],
      link: 'end',
    })
  }
  return {
    tasks,
    templateId: 'generic',
    requirement: 'test',
    deadline: addDays(ANCHOR, days),
    deadlinePhrase: null,
    invalidDates: [],
    unscheduledHours: 0,
    deadlineInferred: false,
  }
}

test('a plan that fits reports no gap', () => {
  const fit = feasibility(planOf(3, 10), ANCHOR)
  assert.equal(fit.state, 'ok')
  assert.ok(fit.gapHours <= 0, `expected no gap, got ${fit.gapHours}`)
  assert.equal(fit.availableHours, 11 * DAILY_CAPACITY_HOURS)
})

test('a plan that does not fit reports the shortfall and says why', () => {
  // 20 steps of 6 h = 120 h required, but a 5-day window offers 36 h.
  const fit = feasibility(planOf(20, 4, 6), ANCHOR)
  assert.equal(fit.state, 'over')
  assert.ok(fit.gapHours > 0, 'an overloaded plan must report a positive gap')
  assert.ok(
    fit.reasons.some((r) => r.key === 'feasibility.shortfall'),
    'the panel must state its reasoning, not just a colour',
  )
})

test('feasibility counts only the hours the steps ask for', () => {
  const fit = feasibility(planOf(4, 30, 2), ANCHOR)
  assert.equal(fit.requiredHours, 8)
})

test('steps that fall after the deadline are reported as late', () => {
  // Five steps on consecutive days from the anchor, deadline two days out: the last
  // two sit beyond it, and no amount of effort moves them back.
  const plan = planOf(5, 2)
  const fit = feasibility(plan, ANCHOR)
  assert.equal(fit.state, 'over')
  assert.deepEqual(fit.lateTaskIds, ['t3', 't4'])
  assert.ok(fit.reasons.some((r) => r.key === 'feasibility.late'))
})

test('an assumed deadline is disclosed rather than hidden', () => {
  const plan = { ...planOf(2, 5), deadlineInferred: true }
  const fit = feasibility(plan, ANCHOR)
  assert.ok(fit.reasons.some((r) => r.key === 'feasibility.assumedDeadline'))
})

/* ------------------------------------------------------------------ *
 * History suggestions
 * ------------------------------------------------------------------ */

test('a brief finds the past project that actually resembles it', () => {
  const internship = seedMod.SAMPLE_REQUIREMENTS.find((s) =>
    /internship/i.test(s.label.en),
  )
  const matches = findSimilarProjects(internship.text, seeded)
  assert.ok(matches.length > 0, 'the internship brief should find its past project')
  assert.match(matches[0].project.name, /Internship/i)
})

test('an unrelated brief is offered nothing rather than the least bad match', () => {
  const unrelated = 'Buy a birthday present for my sister and book a restaurant for six people.'
  const matches = findSimilarProjects(unrelated, seeded)
  assert.equal(matches.length, 0, `offered ${matches.map((m) => m.project.name).join(', ')}`)
})

test('at most two projects are suggested', () => {
  for (const sample of seedMod.SAMPLE_REQUIREMENTS) {
    const matches = findSimilarProjects(sample.text, seeded)
    assert.ok(matches.length <= 2, `${matches.length} suggestions for "${sample.label.en}"`)
  }
})

test('the suggestion threshold is a real filter, not decoration', () => {
  const internship = seedMod.SAMPLE_REQUIREMENTS.find((s) => /internship/i.test(s.label.en))
  const scored = findSimilarProjects(internship.text, seeded, { threshold: 0, limit: 99 })
  const above = scored.filter((m) => m.score >= DEFAULT_THRESHOLD)
  assert.ok(above.length < scored.length, 'every project passed the threshold — it filters nothing')
  for (const m of above) assert.ok(m.score >= DEFAULT_THRESHOLD)
})

test('a project with no steps is never suggested', () => {
  const empty = [{ ...seeded[0], id: 'empty', tasks: [] }]
  const matches = findSimilarProjects('Write the ADS401 presentation and rehearse it', empty)
  assert.equal(matches.length, 0, 'an empty project has no structure to reuse')
})

test('suggestions explain themselves', () => {
  const internship = seedMod.SAMPLE_REQUIREMENTS.find((s) => /internship/i.test(s.label.en))
  const [best] = findSimilarProjects(internship.text, seeded)
  assert.ok(best, 'expected a match to inspect')
  assert.ok(best.reasons.length > 0, 'a suggestion must say why it was made')
  for (const r of best.reasons) assert.match(r.key, /^similar\./)
})

test('one shared word is not enough to suggest a project', () => {
  // "book" appears in the seeded Lab Safety Induction ("Book the induction room").
  const matches = findSimilarProjects('Book a restaurant for six people.', seeded)
  assert.equal(matches.length, 0, 'a single accidental overlap must not produce a suggestion')
})

test('content words survive plurals and drop filler', () => {
  const words = contentWords('The presentations and the slides are due with the reports')
  assert.ok(words.has('presentation'), 'plurals should fold to the singular')
  assert.ok(words.has('slide'))
  assert.ok(!words.has('the'), 'filler words carry no signal')
  assert.ok(!words.has('with'))
})

/* ------------------------------------------------------------------ *
 * Access — who is who, decided per project
 * ------------------------------------------------------------------ */

console.log('\nAccess')

const ownedBy = (who, taskOwners, kind = 'team') => ({
  id: 'p',
  name: 'P',
  kind,
  createdBy: who,
  startDate: '2026-10-10',
  endDate: '2026-10-24',
  favourite: false,
  lastOpened: '',
  tasks: taskOwners.map((owner, i) => ({ id: `t${i}`, ownerId: owner })),
})

test('the creator organizes, an assignee executes, a teammate is a member', () => {
  const project = ownedBy('u_jiawen', ['u_jiale'])
  assert.equal(access.relationOf('u_jiawen', project), 'organizer')
  assert.equal(access.relationOf('u_jiale', project), 'executor')
  // A team project belongs to the team even before a task names anyone.
  assert.equal(access.relationOf('u_nayun', project), 'member')
})

test('a personal project stays hidden from strangers', () => {
  const project = ownedBy('u_jiawen', ['u_jiale'], 'personal')
  assert.equal(access.relationOf('u_jiawen', project), 'organizer')
  assert.equal(access.relationOf('u_jiale', project), 'executor')
  assert.equal(access.relationOf('u_nayun', project), null)
  assert.equal(access.relationOf('u_xinyu', project), null)
})

test('organizing outranks being assigned inside your own project', () => {
  const project = ownedBy('u_jiawen', ['u_jiawen'])
  assert.equal(access.relationOf('u_jiawen', project), 'organizer')
})

test('a project with no tasks still has an organizer', () => {
  assert.equal(access.relationOf('u_jiawen', ownedBy('u_jiawen', [])), 'organizer')
})

test('a new team project is visible to every account, a new personal one only to its creator', () => {
  const newTeam = ownedBy('u_jiawen', [], 'team')
  const newPersonal = ownedBy('u_jiawen', [], 'personal')
  for (const other of ['u_xinyu', 'u_nayun', 'u_jiale']) {
    assert.ok(access.projectsFor(other, [newTeam]).length === 1, `${other} sees the new team project`)
    assert.equal(access.projectsFor(other, [newPersonal]).length, 0, `${other} cannot see a private plan`)
  }
  assert.equal(access.projectsFor('u_jiawen', [newPersonal]).length, 1)
})

test('visible projects: team projects are shared, personal ones stay scoped', () => {
  const mine = ownedBy('u_jiawen', [], 'personal')
  const shared = ownedBy('u_nayun', ['u_jiawen'], 'team')
  const theirs = ownedBy('u_xinyu', ['u_nayun'], 'personal')
  const all = [mine, shared, theirs]

  assert.equal(access.projectsFor('u_jiawen', all).length, 2, 'own private plan plus the shared team project')
  assert.deepEqual(
    access.projectsWithMyTasks('u_jiawen', all),
    [shared],
    'the project I only run is not personal work',
  )
  assert.equal(access.projectsFor('u_nayun', all).length, 2, 'creator sees their two; Jiawen private one stays hidden')
})


/* ------------------------------------------------------------------ *
 * Change requests — what a proposal may contain
 * ------------------------------------------------------------------ */

console.log('\nChange requests')

const taskOf = (over = {}) => ({
  id: 't1',
  projectId: 'p',
  name: 'Write draft',
  details: 'Two pages',
  date: '2026-11-10',
  startTime: '09:00',
  endTime: '11:00',
  ownerId: 'u_jiale',
  status: 'todo',
  dependsOn: [],
  link: 'end',
  ...over,
})

test('a draft identical to the task produces no request', () => {
  assert.equal(requestsMod.diffTask(taskOf(), taskOf()), null)
})

test('only the fields that differ are recorded, with what they replaced', () => {
  const change = requestsMod.diffTask(
    taskOf(),
    taskOf({ startTime: '10:00', name: 'Write the draft' }),
  )
  assert.deepEqual(change.patch, { name: 'Write the draft', startTime: '10:00' })
  assert.deepEqual(change.base, { name: 'Write draft', startTime: '09:00' })
})

test('status, assignment and dependencies cannot be proposed', () => {
  const change = requestsMod.diffTask(
    taskOf(),
    taskOf({ status: 'done', ownerId: 'u_xinyu', dependsOn: ['t2'] }),
  )
  assert.equal(change, null, 'a proposal must not carry decisions that are the organizer’s')
})

test('a request goes stale when someone edits the same field', () => {
  const change = requestsMod.diffTask(taskOf(), taskOf({ name: 'Write the draft' }))
  const request = { base: change.base, patch: change.patch }
  assert.equal(requestsMod.isStale(request, taskOf()), false)
  assert.equal(requestsMod.isStale(request, taskOf({ name: 'Write the draft v2' })), true)
  assert.equal(requestsMod.isStale(request, taskOf({ details: 'Three pages' })), false, 'an untouched field must not matter')
})

/* ------------------------------------------------------------------ *
 * Ownership — the field every permission rule will read
 * ------------------------------------------------------------------ */

console.log('\nProject ownership')

const seededProjects = seedMod.seedProjects()
const userIds = new Set(seedMod.USERS.map((u) => u.id))

test('every seeded project records a creator who exists', () => {
  for (const p of seededProjects) {
    assert.ok(p.createdBy, `${p.name} has no creator`)
    assert.ok(userIds.has(p.createdBy), `${p.name} is owned by unknown user ${p.createdBy}`)
  }
})

test('the seed shows one person owning a project while executing in another', () => {
  const both = seedMod.USERS.some(
    (u) =>
      seededProjects.some((p) => p.createdBy === u.id) &&
      seededProjects.some((p) => p.createdBy !== u.id && p.tasks.some((t) => t.ownerId === u.id)),
  )
  assert.ok(both, "no one both owns a project and takes part in someone else's")
})


/* ------------------------------------------------------------------ *
 * Email analysis and past-task recommendations
 * ------------------------------------------------------------------ */

console.log('\nEmail analysis and recommendations')

const sample = (label) => seedMod.SAMPLE_REQUIREMENTS.find((s) => s.label.en === label).text
const messy = sample('Messy email')
const mixed = sample('Mixed-language email')
const TODAY_FOR_TEST = '2026-11-10'

test('a messy email keeps its own list items and drops headers and quotes', () => {
  const reading = emailMod.DEFAULT_EMAIL_ANALYSER.analyse(messy, TODAY_FOR_TEST)
  const names = reading.steps.map((s) => s.name).join(' | ')
  assert.equal(reading.steps.length, 3)
  assert.match(names, /Confirm the room booking/)
  assert.match(names, /Ask two speakers/)
  assert.doesNotMatch(names, /From:|room list is still being checked/)
})

test('mixed scripts still produce steps, with an explicit warning', () => {
  const reading = emailMod.DEFAULT_EMAIL_ANALYSER.analyse(mixed, TODAY_FOR_TEST)
  assert.equal(reading.language, 'mixed')
  assert.ok(reading.warnings.includes('ai.warn.mixed'))
  assert.equal(reading.steps.length, 3)
  assert.match(reading.steps.map((s) => s.name).join(' | '), /Recoger los formularios/)
})

test('a deadline cue in another language still yields a real ISO date', () => {
  // A literal date, not the seed sample: sample dates are relative to today, and
  // this assertion must not start failing next week.
  const reading = emailMod.DEFAULT_EMAIL_ANALYSER.analyse(
    '締切は 2026-12-01 です。Please send the pack before the deadline.',
    TODAY_FOR_TEST,
  )
  assert.equal(reading.deadline, '2026-12-01')
  assert.ok(dates.isRealIsoDate(reading.deadline))
})

test('prose without a list falls back to sentences and says so', () => {
  const reading = emailMod.DEFAULT_EMAIL_ANALYSER.analyse(
    'Please tidy the shared drive. Then archive last term. Finally tell the office.',
    TODAY_FOR_TEST,
  )
  assert.ok(reading.steps.length > 0)
  assert.ok(reading.warnings.includes('ai.warn.noList'))
})

test('structural reading keeps content that template matching would discard', () => {
  const matched = planner.matchTemplate(mixed).template
  const fromEmail = emailMod.DEFAULT_EMAIL_ANALYSER.analyse(mixed, TODAY_FOR_TEST)
  const canned = matched.steps.map((s) => s.name).join(' | ')
  assert.doesNotMatch(canned, /Recoger los formularios/)
  assert.match(fromEmail.steps.map((s) => s.name).join(' | '), /Recoger los formularios/)
})

test('recommendations stay inside the account and are capped', () => {
  const projects = seedMod.seedProjects()
  const recs = recMod.recommendTasks('presentation slide deck', projects, 'u_xinyu')
  assert.ok(recs.length > 0 && recs.length <= 3)
  const visible = new Set(access.projectsFor('u_xinyu', projects).map((p) => p.id))
  assert.ok(recs.every((r) => visible.has(r.project.id)))
  const recent = recMod.recommendTasks('', projects, 'u_xinyu')
  assert.ok(recent.every((r) => r.reason === 'recent'))
})


/* ------------------------------------------------------------------ *
 * Real pasted text — denoising is the part that actually improves recognition
 * ------------------------------------------------------------------ */

console.log('\nReal-text denoising and model seam')

const REAL_CN = `发件人：李老师 <li@example.edu>
主题：关于下周课程展示的安排

同学们好，
这学期的课程展示定在下下周三下午两点。请大家提前把展示用的 PPT 发给我。另外每组请指定一位同学负责现场计时。有问题随时回信。
祝好，
李老师
--
本邮件及其附件仅供收件人使用，未经许可请勿转发。`

const REAL_EN = `Hi team,
Just a quick note following yesterday's catch-up. We need to get the demo environment ready before the client visit on 2026-11-25. Could someone refresh the staging data and check that the export still works?
Thanks a lot,
Priya`

test('HTML pasted from a mail client is stripped before reading', () => {
  const clean = emailMod.normaliseForReading('<div>Hi,</div><p>Please <b>book the room</b>.</p>')
  assert.doesNotMatch(clean, /<div|<p|<b|<\//)
  assert.match(clean, /book the room/)
})

test('a real Chinese mail loses headers, greeting, signature and disclaimer', () => {
  const lines = emailMod.cleanedLines(REAL_CN).join(' | ')
  assert.doesNotMatch(lines, /发件人|主题：|同学们好|祝好|本邮件|未经许可/)
  const names = emailMod.DEFAULT_EMAIL_ANALYSER.analyse(REAL_CN, TODAY_FOR_TEST).steps.map((s) => s.name).join(' | ')
  assert.ok(names.length > 0)
  assert.doesNotMatch(names, /发件人|祝好|本邮件|^-\$|免责/)
  assert.match(names, /PPT/)
})

test('a signature separator no longer produces a task named "-"', () => {
  const names = emailMod.DEFAULT_EMAIL_ANALYSER.analyse(REAL_CN, TODAY_FOR_TEST).steps.map((s) => s.name)
  assert.ok(names.every((n) => n.trim().length >= 4))
  assert.ok(names.length >= 3)
})

test('hard-wrapped English lines are joined before sentences are split', () => {
  const reading = emailMod.DEFAULT_EMAIL_ANALYSER.analyse(REAL_EN, TODAY_FOR_TEST)
  const names = reading.steps.map((s) => s.name).join(' | ')
  assert.doesNotMatch(names, /Hi team|Thanks a lot|Priya/)
  assert.match(names, /demo environment ready before the client visit/)
})

test('a past date in a quoted thread is never chosen as the deadline', () => {
  const reading = emailMod.DEFAULT_EMAIL_ANALYSER.analyse(
    'Finish the draft by 2026-10-01. Then submit the final pack before 2026-12-15.',
    TODAY_FOR_TEST,
  )
  assert.equal(reading.deadline, '2026-12-15')
})

test('repeated sentences collapse into one step', () => {
  const reading = emailMod.DEFAULT_EMAIL_ANALYSER.analyse(
    'Check the figures. Check the figures. Check the figures. Please also archive the pack.',
    TODAY_FOR_TEST,
  )
  assert.equal(reading.steps.filter((s) => s.name === 'Check the figures').length, 1)
})

test('a greeting alone is not readable input, but a short real instruction is', () => {
  assert.equal(emailMod.isReadableText('Hi all, thanks!'), false)
  assert.equal(emailMod.isReadableText(''), false)
  assert.equal(emailMod.isReadableText('明天交报告'), true)
})

test('when nothing usable remains the built-in template still supplies steps', () => {
  const reading = emailMod.DEFAULT_EMAIL_ANALYSER.analyse('Hi all, thanks!', TODAY_FOR_TEST)
  assert.equal(reading.source, 'template')
  assert.ok(reading.steps.length > 0)
  assert.ok(reading.warnings.includes('ai.warn.template'))
})

test('template matching still runs on a real mail, regardless of a model', () => {
  const reading = emailMod.DEFAULT_EMAIL_ANALYSER.analyse(REAL_CN, TODAY_FOR_TEST)
  assert.equal(reading.templateId, 'presentation')
  assert.ok(reading.templateHit.includes('ppt'))
})

test('model replies wrapped in a code fence still parse', () => {
  const parsed = modelClient.parseModelJson('```json\n{"steps":[{"name":"Book the room"}]}\n```')
  assert.ok(parsed && Array.isArray(parsed.steps))
  assert.equal(modelClient.parseModelJson('not json at all'), null)
})

test('framework owner names resolve to user ids, case and spaces tolerant', () => {
  const users = [{ id: 'u1', name: 'Jiawen Cai' }, { id: 'u2', name: 'Xinyu Wan' }]
  assert.equal(emailMod.resolveStepOwner('Jiawen Cai', users, 'me'), 'u1')
  assert.equal(emailMod.resolveStepOwner(' jiawen  CAI ', users, 'me'), 'u1')
  assert.equal(emailMod.resolveStepOwner('', users, 'me'), 'me')
  /* a name from the mail that matches nobody keeps a valid fallback owner */
  assert.equal(emailMod.resolveStepOwner('Prof. Lee', users, 'me'), 'me')
})

test('cloud model selection prefers free, then GLM, then non-reasoning', () => {
  const list = [
    { id: 'hy4flash', enabled: true, onlyReasoning: true, credits: 'x0.00' },
    { id: 'glm-4.6', enabled: true },
    { id: 'deepseek-v4-flash', enabled: true },
  ]
  /* A declared-free model wins even over the preferred GLM family. */
  assert.equal(modelClient.pickCloudModel(list).id, 'hy4flash')

  // A disabled model is never chosen, even if it would win on score.
  assert.equal(
    modelClient.pickCloudModel([{ id: 'glm-4.6', enabled: true, disabled: true }, { id: 'hy4flash', enabled: true }]).id,
    'hy4flash',
  )
  assert.equal(modelClient.pickCloudModel([{ id: 'glm-4.6', enabled: false }]), null)
  assert.equal(modelClient.pickCloudModel([]), null)

  // No free model: GLM wins; among equals the non-reasoning one answers faster.
  const noGlm = [
    { id: 'reason-a', enabled: true, onlyReasoning: true, credits: 'x0.03' },
    { id: 'work-a', enabled: true, credits: 'x0.03' },
  ]
  assert.equal(modelClient.pickCloudModel(noGlm).id, 'work-a')
  const glmPaid = [
    { id: 'glm-4.7', enabled: true, credits: 'x0.23 credits' },
    { id: 'hy3.5', enabled: true, credits: 'x0.08' },
  ]
  assert.equal(modelClient.pickCloudModel(glmPaid).id, 'glm-4.7')
})


/* ------------------------------------------------------------------ *
 * Editable framework — understanding before execution
 * ------------------------------------------------------------------ */

console.log('\nEditable task framework')

test('the offline framework exposes all four editable parts', () => {
  const f = emailMod.offlineFramework(REAL_CN, TODAY_FOR_TEST)
  assert.equal(typeof f.goal, 'string')
  assert.ok(f.steps.length >= 3)
  assert.ok(Array.isArray(f.outcomes))
  assert.ok(Array.isArray(f.openQuestions))
  assert.equal(f.source, 'offline')
})

test('the offline framework takes its goal from the subject, not a header', () => {
  const f = emailMod.offlineFramework(REAL_CN, TODAY_FOR_TEST)
  assert.equal(f.goal, '关于下周课程展示的安排')
  assert.doesNotMatch(f.goal, /发件人|</)
})

test('offline reading never invents expected results or open questions', () => {
  const f = emailMod.offlineFramework(REAL_CN, TODAY_FOR_TEST)
  assert.deepEqual(f.outcomes, [])
  assert.deepEqual(f.openQuestions, [])
})

test('a malformed model reply is rejected before reaching the framework', () => {
  assert.equal(modelClient.parseModelJson('no json here'), null)
  const parsed = modelClient.parseModelJson(
    '```json\n{"goal":"g","steps":[],"outcomes":[],"openQuestions":[],"deadline":null}\n```',
  )
  assert.equal(parsed?.goal, 'g')
})

/* ------------------------------------------------------------------ *
 * Dragging a card changes its position, not the step a dependency
 * refers to. The date picker only ever produces real ISO dates.
 * ------------------------------------------------------------------ */

console.log('\nFramework reordering')

test('a dragged card moves and every dependency is renumbered by identity', () => {
  const steps = [
    { name: 'A', dependsOn: [] },
    { name: 'B', dependsOn: [0] },
    { name: 'C', dependsOn: [0] },
    { name: 'D', dependsOn: [1, 2] },
  ]
  const moved = emailMod.reorderFrameworkSteps(steps, 3, 1)
  assert.deepEqual(moved.map((s) => s.name), ['A', 'D', 'B', 'C'])
  // D still waits for the same two steps, now numbered 3 and 4.
  assert.deepEqual(moved[1].dependsOn, [2, 3])
  assert.deepEqual(moved[2].dependsOn, [0])
  assert.deepEqual(moved[3].dependsOn, [0])
  assert.deepEqual(steps[3].dependsOn, [1, 2], 'the input must not be mutated')
})

test('a dependency may point at a later card after a drag', () => {
  const steps = [
    { name: 'A', dependsOn: [] },
    { name: 'B', dependsOn: [0] },
    { name: 'C', dependsOn: [0, 1] },
  ]
  const moved = emailMod.reorderFrameworkSteps(steps, 0, 2)
  assert.deepEqual(moved.map((s) => s.name), ['B', 'C', 'A'])
  assert.deepEqual([...moved[0].dependsOn].sort(), [2])
  assert.deepEqual([...moved[1].dependsOn].sort(), [0, 2])
  assert.equal(emailMod.frameworkHasCycle(moved), false, 'renumbering cannot create a cycle')
})

test('an out-of-range or no-op drag changes nothing', () => {
  const steps = [{ name: 'A', dependsOn: [] }, { name: 'B', dependsOn: [0] }]
  assert.equal(emailMod.reorderFrameworkSteps(steps, 1, 1), steps)
  assert.equal(emailMod.reorderFrameworkSteps(steps, -1, 0), steps)
  assert.equal(emailMod.reorderFrameworkSteps(steps, 0, 9), steps)
})

test('removing a step drops references to it and shifts the rest', () => {
  const steps = [
    { name: 'A', dependsOn: [] },
    { name: 'B', dependsOn: [0] },
    { name: 'C', dependsOn: [0] },
    { name: 'D', dependsOn: [1, 2] },
  ]
  const left = emailMod.removeFrameworkStepAt(steps, 1)
  assert.deepEqual(left.map((s) => s.name), ['A', 'C', 'D'])
  assert.deepEqual(left[1].dependsOn, [0])
  assert.deepEqual(left[2].dependsOn, [1], 'only the surviving predecessor remains')
})

test('a manual prerequisite loop is detected before it can be saved', () => {
  assert.equal(emailMod.frameworkHasCycle([{ dependsOn: [1] }, { dependsOn: [0] }]), true)
  assert.equal(emailMod.frameworkHasCycle([{ dependsOn: [] }, { dependsOn: [0] }]), false)
  assert.equal(
    emailMod.frameworkHasCycle([{ dependsOn: [1] }, { dependsOn: [] }, { dependsOn: [0, 1] }]),
    false,
    'a forward reference is not a loop',
  )
})



/* ------------------------------------------------------------------ *
 * Analysis progress — real stages, never a fabricated percentage
 * ------------------------------------------------------------------ */

console.log('\nAnalysis progress reporting')

async function asyncTest(name, fn) {
  try {
    await fn()
    passed += 1
    console.log(`  ok   ${name}`)
  } catch (err) {
    failed += 1
    failures.push({ name, message: err.message })
    console.log(`  FAIL ${name}`)
  }
}

const MOCK_REPLY = '```json\n' + JSON.stringify({
  goal: 'Get the demo ready',
  steps: [{ name: 'Refresh staging data', details: 'Refresh the staging data', hours: 2 }],
  outcomes: [], openQuestions: [], deadline: null,
}) + '\n```'

const okResponse = () => ({
  status: 200,
  ok: true,
  headers: { get: () => 'application/json' },
  json: async () => ({ choices: [{ message: { content: MOCK_REPLY } }] }),
})

await asyncTest('progress reports the four real stages in order and finishes at 100%', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => okResponse()
  try {
    const seen = []
    const framework = await emailMod.analyseToFramework(
      REAL_EN, TODAY_FOR_TEST, (progress) => seen.push({ ...progress }),
    )
    assert.deepEqual(seen.map((p) => p.stage), ['clean', 'template', 'offline', 'model', 'done'])
    assert.deepEqual(seen.map((p) => p.completed), [0, 1, 2, 3, 4])
    assert.equal(seen[0].total, 4)
    assert.equal(typeof seen[2].detail, 'string', 'the matched template is reported')
    assert.equal(seen[4].degraded, false)
    assert.equal(framework.source, 'model')
  } finally {
    globalThis.fetch = originalFetch
  }
})

await asyncTest('a failed model still reaches 100% and is labelled as degraded', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => { throw new Error('offline') }
  try {
    const seen = []
    const framework = await emailMod.analyseToFramework(
      REAL_EN, TODAY_FOR_TEST, (progress) => seen.push({ ...progress }),
    )
    assert.equal(seen.at(-1).stage, 'done')
    assert.equal(seen.at(-1).completed, 4)
    assert.equal(seen.at(-1).degraded, true)
    assert.equal(framework.modelFallback, true)
  } finally {
    globalThis.fetch = originalFetch
  }
})

await asyncTest('no model configured is also a completed, degraded run', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => ({ status: 503, ok: false, headers: { get: () => 'application/json' } })
  try {
    const seen = []
    const framework = await emailMod.analyseToFramework(
      REAL_EN, TODAY_FOR_TEST, (progress) => seen.push({ ...progress }),
    )
    assert.equal(seen.at(-1).stage, 'done')
    assert.equal(seen.at(-1).degraded, true)
    assert.ok(framework.warnings.includes('ai.warn.noModel'))
  } finally {
    globalThis.fetch = originalFetch
  }
})

/* ------------------------------------------------------------------ */


await asyncTest('a model deadline earlier than the latest date in the mail is corrected', async () => {
  const originalFetch = globalThis.fetch
  const reply = {
    goal: 'Deliver the guide and pass client acceptance.',
    flow: 'Draft the guide first, then hand it to the client for acceptance.',
    steps: [
      { name: 'Draft the guide', details: 'Draft it', owner: 'Li', due: '2026-12-09', dependsOn: [], branch: '', hours: 2 },
      { name: 'Client acceptance', details: 'Meet the client', owner: 'Zhou', due: '2026-12-10', dependsOn: [1], branch: '', hours: 2 },
    ],
    outcomes: ['Guide'], openQuestions: [],
    deadline: '2026-12-09', deadlineSource: 'prepare materials by 2026-12-09', warnings: [],
  }
  globalThis.fetch = async () => ({
    status: 200, ok: true,
    headers: { get: () => 'application/json' },
    json: async () => ({ choices: [{ message: { content: '```json\n' + JSON.stringify(reply) + '\n```' } }] }),
  })
  try {
    const f = await emailMod.analyseToFramework(
      'Please finish the guide by 2026-12-09. The client acceptance day is 2026-12-10.',
      TODAY_FOR_TEST,
    )
    assert.equal(f.deadline, '2026-12-10')
    assert.ok(f.warnings.includes('ai.warn.deadlineCorrected'))
    assert.match(f.deadlineSource, /2026-12-10/)
    // A step pointing at itself is repaired to its predecessor, not dropped.
    assert.deepEqual(f.steps[1].dependsOn, [0])
    assert.equal(f.steps[1].owner, 'Zhou')
    assert.equal(f.flow.length > 0, true)
  } finally {
    globalThis.fetch = originalFetch
  }
})

/* ------------------------------------------------------------------ *
 * Display-name rules — the two doors must agree, and uniqueness is a
 * directory-wide rule, so it belongs in a pure, testable function.
 * ------------------------------------------------------------------ */

console.log('\nDisplay names')

test('a display name is trimmed, collapsed and length-checked', () => {
  assert.deepEqual(nameMod.validateDisplayName('  Jiale   Xiang '), { ok: true, name: 'Jiale Xiang' })
  assert.equal(nameMod.validateDisplayName('A').error, 'name.tooShort')
  assert.equal(nameMod.validateDisplayName('   ').error, 'name.tooShort')
  assert.equal(nameMod.validateDisplayName('x'.repeat(41)).error, 'name.tooLong')
  assert.equal(nameMod.validateDisplayName('···').error, 'name.noLetters')
  // CJK counts as letters, and the 40-char ceiling is on the cleaned value.
  assert.equal(nameMod.validateDisplayName('项嘉乐').ok, true)
  assert.equal(nameMod.validateDisplayName('  ' + '项'.repeat(40) + '  ').ok, true)
})

test('name uniqueness ignores case but not the account itself', () => {
  const taken = [
    { id: 'a', name: 'Jiale Xiang' },
    { id: 'b', name: 'Xinyu Wan' },
  ]
  assert.equal(nameMod.isNameTaken(taken, 'jiale XIANG'), true)
  assert.equal(nameMod.isNameTaken(taken, '  jiale xiang  '), true)
  assert.equal(nameMod.isNameTaken(taken, 'Jiale Xiang', 'a'), false)
  assert.equal(nameMod.isNameTaken(taken, 'Fresh Name'), false)
})

test('placeholder names are the ones a person never chose', () => {
  const id = '2125125879540482048'
  assert.equal(nameMod.isPlaceholderName('', id), true)
  assert.equal(nameMod.isPlaceholderName(null, id), true)
  assert.equal(nameMod.isPlaceholderName(id.slice(0, 12), id), true) // derived fallback
  assert.equal(nameMod.isPlaceholderName('212512587954', id), true) // pure long digits
  assert.equal(nameMod.isPlaceholderName('Jiale Xiang', id), false)
  assert.equal(nameMod.isPlaceholderName('项嘉乐', id), false)
  // A short all-digit handle a person typed is theirs, not a placeholder.
  assert.equal(nameMod.isPlaceholderName('12345', id), false)
})

/* ------------------------------------------------------------------ *
 * Brief composer: the preview text follows the panel fields.
 * ------------------------------------------------------------------ */

const briefCtx = {
  ownerName: (oid) => ({ u1: 'Ann', u2: 'Bo' })[oid] ?? '',
  dateLabel: (iso) => iso,
  labels: {
    subject: 'Subject',
    greeting: 'Hi all — here is the plan for Demo.',
    closing: 'Please reply if anything changes.',
    owner: 'owner:',
    due: 'due',
    depends: 'after',
    joiner: '; ',
  },
}
const briefTasks = [
  { id: 'a', name: 'Poster', details: 'A3 size', ownerId: 'u1', date: '2026-12-01', dependsOn: [] },
  { id: 'b', name: 'Booth', details: '', ownerId: 'u2', date: '2026-12-03', dependsOn: ['a'] },
]

test('brief snapshot keeps only the two editable fields plus structure', () => {
  const snap = brief.briefTasksFrom([
    { ...briefTasks[0], status: 'done', startTime: '09:00', link: 'end', projectId: 'p1' },
  ])
  assert.deepEqual(Object.keys(snap[0]).sort(), ['date', 'dependsOn', 'details', 'id', 'name', 'ownerId'])
})

test('formal brief wraps tasks in email furniture and names owners and dates', () => {
  const out = brief.buildBriefParagraphs(
    { source: 'plan', projectId: null, projectName: 'Demo', tone: 'formal', tasks: briefTasks },
    briefCtx,
  )
  assert.match(out[0], /^Subject: Demo$/)
  assert.match(out[1], /^Hi all/)
  assert.match(out[2], /owner: Ann/)
  assert.match(out[2], /due 2026-12-01/)
  assert.match(out[3], /after "Poster"/)
  assert.match(out[4], /^Please reply/)
})

test('changing owner or date changes the preview lines', () => {
  const moved = briefTasks.map((t) => (t.id === 'a' ? { ...t, ownerId: 'u2', date: '2026-12-09' } : t))
  const p1 = brief.buildBriefParagraphs({ source: 'plan', projectId: null, projectName: 'Demo', tone: 'formal', tasks: briefTasks }, briefCtx)
  const p2 = brief.buildBriefParagraphs({ source: 'plan', projectId: null, projectName: 'Demo', tone: 'formal', tasks: moved }, briefCtx)
  assert.notEqual(p1[2], p2[2])
  assert.match(p2[2], /owner: Bo/)
  assert.match(p2[2], /due 2026-12-09/)
})

test('natural tone returns one joined paragraph without email shell', () => {
  const out = brief.buildBriefParagraphs({ source: 'project', projectId: 'p9', projectName: 'Demo', tone: 'natural', tasks: briefTasks }, briefCtx)
  assert.equal(out.length, 1)
  assert.ok(!out[0].includes('Subject'))
  assert.ok(out[0].includes('Poster') && out[0].includes('Booth'))
})

test('brief document is a word container with escaped content', () => {
  const evil = { ...briefTasks[0], name: '<b>Trick</b>' }
  const doc = brief.buildBriefDocument({ source: 'plan', projectId: null, projectName: 'Demo & Co', tone: 'formal', tasks: [evil, briefTasks[1]] }, briefCtx)
  assert.ok(doc.includes('urn:schemas-microsoft-com:office:word'))
  assert.ok(doc.includes('&lt;b&gt;Trick&lt;/b&gt;'))
  assert.ok(doc.includes('Demo &amp; Co'))
  assert.ok(!doc.includes('<b>Trick</b>'))
})

test('brief file name strips windows-illegal characters', () => {
  const name = brief.briefFileName('My / Project: One', '2026-11-27')
  assert.ok(!/[\\/:*?"<>|]/.test(name), name)
  assert.ok(name.endsWith('-brief-20261127.doc'), name)
  assert.equal(brief.briefFileName('   ', '2026-11-27'), 'brief-20261127.doc')
})

console.log(`\n${passed} passed, ${failed} failed`)
if (failed > 0) {
  console.log('\nFailures:')
  for (const f of failures) console.log(` - ${f.name}: ${f.message}`)
  process.exitCode = 1
}
