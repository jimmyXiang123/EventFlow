// Team visibility and cross-window sync.
//
// Two failure modes this group guards, seen from Nayun's account:
//  1. A team project she neither created nor holds a task in (Lab Safety
//     Induction, owned by Xinyu) must still appear for her — team projects
//     belong to the team, not just to their assignees.
//  2. A project another window saves must appear here without a reload. The
//     browser fires `storage` in the *other* window when one writes; the check
//     reproduces exactly that signal by writing to localStorage and dispatching
//     the event, which is what a second tab would deliver.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const $ = (s) => document.querySelector(s)
  const $$ = (s) => [...document.querySelectorAll(s)]
  const problems = []
  const checks = {}

  const until = async (fn, ms = 8000) => {
    const end = Date.now() + ms
    while (Date.now() < end) {
      if (fn()) return true
      await wait(70)
    }
    return false
  }

  const KEY = 'eventflow.v4'
  const stored = () => JSON.parse(localStorage.getItem(KEY) ?? '{}')

  /* Act as the other window: write shared data, then fire the event the
     browser would deliver to this window. */
  const otherWindowWrites = (mutate) => {
    const doc = stored()
    mutate(doc)
    const json = JSON.stringify(doc)
    localStorage.setItem(KEY, json)
    window.dispatchEvent(new StorageEvent('storage', { key: KEY, newValue: json }))
  }

  const sidebarNames = () =>
    $$('[data-guide="side-projects"] li').map((li) => li.textContent.trim())

  try {
    await wait(500)

    /* ---------------- 1. a team project with no task of mine is visible ---------------- */
    checks.signedIn = Boolean($('.app'))
    if (!checks.signedIn) throw new Error('not signed in')
    checks.notCreatorOfLab = !stored().projects
      .find((p) => p.name.includes('Lab Safety'))?.createdBy?.includes('u_nayun')

    const names = sidebarNames()
    checks.labVisible = names.some((n) => n.includes('Lab Safety'))
    checks.sidebarCount = names.length
    if (!checks.labVisible) {
      problems.push('A team project with no task assigned to me is missing from my sidebar')
    }

    // The Team header names my relation to the open project; for Lab it must be the new one.
    $('[data-guide="nav-team"]')?.click()
    await until(() => Boolean($('[data-guide="choose-project"]')))
    const lab = stored().projects.find((p) => p.name.includes('Lab Safety'))
    const opts = $$('[data-guide="choose-project"] option').map((o) => o.value)
    checks.labInTeamPicker = opts.includes(lab.id)
    if (!checks.labInTeamPicker) problems.push('The Team picker does not offer the shared team project')
    $('[data-guide="choose-project"]').value = lab.id
    $('[data-guide="choose-project"]').dispatchEvent(new Event('change', { bubbles: true }))
    await wait(500)
    checks.relationBadge = $('.head-main .badge')?.textContent.trim() ?? ''
    if (!/team member|团队成员/i.test(checks.relationBadge)) {
      problems.push(`The relation badge for a shared team project says "${checks.relationBadge}"`)
    }

    /* ---------------- 2. a project saved in another window appears without reload ---------------- */
    const beforeCount = sidebarNames().length
    const newId = 'p_sync_check'
    otherWindowWrites((doc) => {
      doc.projects.unshift({
        id: newId,
        name: 'Sync Check Project',
        kind: 'team',
        createdBy: 'u_jiawen',
        startDate: '2026-11-20',
        endDate: '2026-12-04',
        favourite: false,
        lastOpened: new Date().toISOString(),
        tasks: [],
      })
    })

    checks.syncedIntoSidebar = await until(
      () => sidebarNames().some((n) => n.includes('Sync Check Project')),
    )
    if (!checks.syncedIntoSidebar) {
      problems.push('A team project saved by another window did not appear without a reload')
    }
    checks.sidebarCountAfter = sidebarNames().length
    if (checks.sidebarCountAfter !== beforeCount + 1) {
      problems.push(`Sidebar grew from ${beforeCount} to ${checks.sidebarCountAfter}, expected +1`)
    }

    /* A personal project from another window must stay invisible to me. */
    otherWindowWrites((doc) => {
      doc.projects.unshift({
        id: 'p_sync_private',
        name: 'Sync Private Plan',
        kind: 'personal',
        createdBy: 'u_jiawen',
        startDate: '2026-11-20',
        endDate: '2026-12-04',
        favourite: false,
        lastOpened: new Date().toISOString(),
        tasks: [],
      })
    })
    await wait(600)
    checks.privateHidden = !sidebarNames().some((n) => n.includes('Sync Private Plan'))
    if (!checks.privateHidden) problems.push('Another account’s personal project leaked into my sidebar')

    /* The other window signed in as Jiawen; my window must still be me. */
    checks.identityKept = ($('[data-guide="user-card"]')?.innerText ?? '').includes('Nayun')
    if (!checks.identityKept) problems.push('Syncing another window’s write changed my signed-in identity')

    /* ---------------- 3. a deletion in another window is reflected here ---------------- */
    otherWindowWrites((doc) => {
      doc.projects = doc.projects.filter((p) => p.id !== lab.id)
    })
    checks.labGoneFromSidebar = await until(
      () => !sidebarNames().some((n) => n.includes('Lab Safety')),
    )
    if (!checks.labGoneFromSidebar) problems.push('A project deleted in another window is still listed here')
    await wait(400)
    const stillOpen = $('[data-guide="choose-project"]')?.value
    checks.selectionReassigned = Boolean(stillOpen) && stillOpen !== lab.id
    if (!checks.selectionReassigned) {
      problems.push('The Team view kept a deleted project selected instead of falling back')
    }

    return JSON.stringify({ checks, problems }, null, 2)
  } catch (err) {
    problems.push(`script error: ${String(err && err.message ? err.message : err)}`)
    return JSON.stringify({ checks, problems }, null, 2)
  }
})()
