// Sign-in, sign-out and account separation.
//
// Run WITHOUT the runner's --login step: this group needs to see the login screen.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const $ = (s) => document.querySelector(s)
  const $$ = (s) => [...document.querySelectorAll(s)]
  const problems = []
  const checks = {}

  const until = async (fn, ms = 5000) => {
    const end = Date.now() + ms
    while (Date.now() < end) {
      if (fn()) return true
      await wait(70)
    }
    return false
  }
  const setValue = (el, value) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }
  const signIn = async (user, pass) => {
    setValue($('[data-guide="login-user"]'), user)
    setValue($('[data-guide="login-pass"]'), pass)
    $('[data-guide="login-submit"]').click()
    await wait(400)
  }

  try {
    await wait(500)

    /* ---------------- no app before signing in ---------------- */
    checks.loginShown = Boolean($('[data-guide="login-screen"]'))
    checks.appHidden = !$('.app')
    checks.demoList = $$('[data-guide="login-accounts"] tbody tr').length
    if (!checks.loginShown) problems.push('The login screen is not shown on a fresh visit')
    if (!checks.appHidden) problems.push('The app is reachable before signing in')
    if (checks.demoList < 2) problems.push('The demo account list is missing')

    /* ---------------- wrong credentials are refused ---------------- */
    await signIn('jiawen', 'wrong-password')
    checks.rejected = Boolean($('[data-guide="login-error"]')) && !$('.app')
    if (!checks.rejected) problems.push('A wrong password was accepted')

    /* ---------------- sign in as the coordinator ---------------- */
    await signIn('jiawen', 'flow2026')
    checks.signedIn = Boolean($('.app')) && !$('[data-guide="login-screen"]')
    if (!checks.signedIn) throw new Error('valid credentials did not sign in')

    checks.noSwitcher = !$('.user-switch select') && !$('[data-guide="user-switch"]')
    checks.nameOnly = ($('[data-guide="user-card"]')?.innerText ?? '').trim()
    if (!checks.noSwitcher) problems.push('A member switch control is still present')
    if (!checks.nameOnly.includes('Jiawen')) problems.push('The signed-in name is not shown')
    if (/Coordinator|Organizer|Executor/i.test(checks.nameOnly)) {
      problems.push('An identity label is shown next to the name')
    }

    const first = JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')
    checks.sessionStored = first.sessionUserId
    checks.firstVisibleProjects = $$('[data-guide="side-projects"] li').length

    /* ---------------- sign out, then a different account ---------------- */
    $('[data-guide="sign-out"]').click()
    await until(() => Boolean($('[data-guide="login-screen"]')))
    checks.backToLogin = Boolean($('[data-guide="login-screen"]')) && !$('.app')
    if (!checks.backToLogin) problems.push('Signing out did not return to the login screen')

    await signIn('xinyu', 'flow2026')
    checks.secondName = ($('[data-guide="user-card"]')?.innerText ?? '').trim()
    checks.secondVisibleProjects = $$('[data-guide="side-projects"] li').length
    const second = JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')
    checks.secondSession = second.sessionUserId
    if (!checks.secondName.includes('Xinyu')) problems.push('The second account did not sign in')
    if (checks.secondSession === checks.sessionStored) problems.push('The session did not change')
    if (!(checks.secondVisibleProjects < checks.firstVisibleProjects)) {
      problems.push(
        `The second account still sees ${checks.secondVisibleProjects} projects, the first saw ${checks.firstVisibleProjects}`,
      )
    }

    return JSON.stringify({ checks, problems }, null, 2)
  } catch (err) {
    problems.push(`script error: ${String(err && err.message ? err.message : err)}`)
    return JSON.stringify({ checks, problems }, null, 2)
  }
})()
