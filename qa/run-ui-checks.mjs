/**
 * Runs the browser-based UI checks and exits non-zero if any of them fail.
 *
 * Every check script returns `{ checks, problems }`. A non-empty `problems`
 * array is a failure. This runner also starts the dev server if port 5199 is
 * not already serving, so `pnpm check:ui` works from a cold start.
 *
 *   node qa/run-ui-checks.mjs
 */
import { spawn } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const BASE = 'http://localhost:5199'

/**
 * One group per page, following the paper prototype's four screens.
 *
 * Each group is run against a fresh browser profile, so the previous group's
 * localStorage cannot leak into it. The `url` is the page the group needs; the app
 * accepts `?page=` and `?tab=` so a check can start where it means to.
 */
const CHECKS = [
  { name: 'sign-in and account separation', file: 'check-login.js', url: '/' },
  { name: 'Home + create a task (R1)', file: 'check-home.js', url: '/?page=home', login: 'jiawen' },
  { name: 'Personal projects + analysis', file: 'check-personal.js', url: '/?page=personal', login: 'jiawen' },
  { name: 'Team overview + task map (R3/R4)', file: 'check-team.js', url: '/?page=team', login: 'jiawen' },
  { name: 'History + reuse (R2)', file: 'check-history.js', url: '/?page=history', login: 'jiawen' },
  { name: 'AI email and past-task creation', file: 'check-create.js', url: '/?page=home', login: 'jiawen' },
  { name: 'cycle prevention in the task sheet', file: 'check-guards.js', url: '/?page=team&tab=tasks', login: 'jiawen' },
  { name: 'who may edit a task, and delete confirmation', file: 'check-access.js', url: '/?page=personal', login: 'jiawen' },
  { name: 'team visibility and cross-window sync', file: 'check-sync.js', url: '/?page=home', login: 'nayun' },
  { name: 'briefing flow A+B (save-and-brief, team dialog)', file: 'check-brief.js', url: '/?page=home', login: 'jiawen' },
  { name: 'history delete is creator-only with confirmation', file: 'check-hdelete.js', url: '/?page=history', login: 'jiawen' },
  { name: 'bilingual interface', file: 'check-i18n.js', url: '/?page=home', login: 'jiawen' },
]

async function reachable(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(2500) })
    return res.ok
  } catch {
    return false
  }
}

let server = null

async function ensureServer() {
  if (await reachable(BASE)) {
    console.log(`dev server already running at ${BASE}`)
    return
  }
  console.log('starting dev server…')
  server = spawn(process.execPath, [join(root, 'node_modules', 'vite', 'bin', 'vite.js')], {
    cwd: root,
    stdio: 'ignore',
  })
  for (let i = 0; i < 60; i += 1) {
    await sleep(500)
    if (await reachable(BASE)) {
      console.log(`dev server ready at ${BASE}`)
      return
    }
  }
  throw new Error(`dev server did not become ready at ${BASE}`)
}

function runCheck({ file, url, login }) {
  return new Promise((resolve) => {
    const args = [join(here, 'cdp.mjs'), `${BASE}${url}`, '--file', join(here, file)]
    if (login) args.push(`--login=${login}`)
    const child = spawn(process.execPath, args, { cwd: root })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (d) => {
      stdout += d
    })
    child.stderr.on('data', (d) => {
      stderr += d
    })
    child.on('close', () => resolve({ stdout, stderr }))
  })
}

let failed = 0

try {
  await ensureServer()

  for (const check of CHECKS) {
    console.log(`\n=== ${check.name} — ${check.file} ===`)
    const { stdout, stderr } = await runCheck(check)

    let parsed = null
    try {
      parsed = JSON.parse(stdout)
    } catch {
      console.log('  could not parse check output:')
      console.log(stdout.trim() || '(empty)')
      if (stderr.trim()) console.log(stderr.trim())
      failed += 1
      continue
    }

    const problems = parsed.problems ?? []
    /* A check may vouch for itself with ok:false even when it collected no
       named problem (a broken selector, a missing button). Honour it. */
    const selfFailed = parsed.ok === false || (parsed.checks && parsed.checks.ok === false)
    if (problems.length === 0 && !selfFailed) {
      console.log('  PASS')
    } else {
      failed += 1
      console.log(`  FAIL — ${problems.length} problem(s)${selfFailed ? ' + self-report ok:false' : ''}:`)
      for (const p of problems) console.log(`   - ${p}`)
    }

    // Print the measured values; useful evidence in the report.
    for (const [key, value] of Object.entries(parsed.checks ?? parsed)) {
      if (key === 'problems' || key === 'checks') continue
      console.log(`  ${key}: ${JSON.stringify(value)}`)
    }
  }
} catch (err) {
  console.error(`\nrunner error: ${err.message}`)
  failed += 1
} finally {
  if (server) server.kill()
}

console.log(failed === 0 ? '\nAll UI checks passed.' : `\n${failed} check group(s) failed.`)
process.exitCode = failed === 0 ? 0 : 1
