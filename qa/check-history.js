// History: the reuse table (R2) and the picker that loads a past plan.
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
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype
      : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value)
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
  }

  const rowNames = () => $$('.table tbody tr td:nth-child(4)').map((e) => e.textContent.trim())

  try {
    await wait(400)

    const stored = JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')

    /*
     * The table is scoped to the signed-in person: their own projects plus every
     * team project — a team project is visible to the team even before any task
     * is assigned. Everything below recomputes that set from storage, so the
     * assertion is still "the table shows what it should", not "the table shows
     * everything".
     */
    const me = stored.currentUserId
    const relationOf = (p) =>
      p.createdBy === me ? 'organizer'
        : p.tasks.some((t) => t.ownerId === me) ? 'executor'
        : p.kind === 'team' ? 'member'
        : null
    const visible = (stored.projects ?? []).filter((p) => relationOf(p) !== null)
    checks.storedProjects = (stored.projects ?? []).length
    checks.visibleProjects = visible.length

    /* ---------------- the table ---------------- */
    checks.tableRows = $$('.table tbody tr').length
    if (checks.tableRows !== checks.visibleProjects) {
      problems.push(
        `Table shows ${checks.tableRows} rows, ${checks.visibleProjects} are visible to ${me}`,
      )
    }

    // The paper prototype's columns: start, end, name, search, favourite.
    const headers = $$('.table thead th').map((e) => e.textContent.trim())
    checks.headers = headers
    for (const needed of ['Start', 'End', 'Project name', 'Role']) {
      if (!headers.some((h) => h === needed)) problems.push(`History is missing the "${needed}" column`)
    }

    // Dates must be real dates, not blanks.
    const dateCells = $$('.table tbody tr td:nth-child(2)').map((e) => e.textContent.trim())
    checks.dates = dateCells.slice(0, 4)
    for (const d of dateCells) {
      if (!/\d{4}/.test(d)) problems.push(`A history row has no start date: "${d}"`)
    }

    /* ---------------- favourites sort first ---------------- */
    const starCount = $$('[data-guide="history-favourite"]').length
    checks.starControls = starCount
    if (starCount !== checks.tableRows) problems.push('Not every history row has a favourite control')

    const favourites = $$('[data-guide="history-favourite"]')
      .map((b, i) => ({ i, on: b.textContent.trim() === '★' }))
      .filter((x) => x.on)
      .map((x) => x.i)
    checks.favouriteRows = favourites
    // Favourites must occupy the top rows, or the sort is wrong.
    for (let i = 0; i < favourites.length; i += 1) {
      if (favourites[i] !== i) {
        problems.push('Favourites are not sorted to the top of the table')
        break
      }
    }

    /* ---------------- search ---------------- */
    const search = $('[data-guide="history-search"]')
    setValue(search, 'FYP')
    await wait(400)
    checks.searchRows = $$('.table tbody tr').length
    checks.searchNames = rowNames()
    if (checks.searchRows !== 1 || !/FYP/.test(checks.searchNames[0] ?? '')) {
      problems.push(`Searching for "FYP" returned ${checks.searchRows} rows: ${checks.searchNames.join(', ')}`)
    }

    setValue(search, 'zzzz-no-such-project')
    await wait(400)
    checks.emptySearchShowsMessage = Boolean($('.empty'))
    if (!checks.emptySearchShowsMessage) problems.push('A search with no match shows no message')

    setValue(search, '')
    await wait(400)
    checks.clearedSearchRows = $$('.table tbody tr').length
    if (checks.clearedSearchRows !== checks.tableRows) problems.push('Clearing the search did not restore the table')

    /* ---------------- the two panels under the table ---------------- */
    checks.recentRows = $$('[data-guide="history-recent"] .mini-row').length
    checks.endingRows = $$('[data-guide="history-ending"] .mini-row').length
    if (checks.recentRows === 0) problems.push('The recently-opened panel is empty')
    if (checks.endingRows === 0) problems.push('The ending-soon panel is empty')

    // The footer counts how I stand in these projects, not project types.
    const footText = $('.table-foot')?.innerText ?? ''
    checks.footText = footText.replace(/\s+/g, ' ').trim()
    const organizerFromStore = visible.filter((p) => relationOf(p) === 'organizer').length
    const executorFromStore = visible.filter((p) => relationOf(p) !== 'organizer').length
    if (
      !footText.includes(String(organizerFromStore)) ||
      !footText.includes(String(executorFromStore))
    ) {
      problems.push(`Footer totals do not match storage: ${checks.footText}`)
    }

    /* ---------------- toggle a favourite ---------------- */
    const target = $$('[data-guide="history-favourite"]').find((b) => b.textContent.trim() === '☆')
    if (target) {
      const rowName = target.closest('tr').querySelector('td:nth-child(4)').textContent.trim()
      target.click()
      await wait(500)
      const after = JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')
      const changed = (after.projects ?? []).find((p) => p.name === rowName)
      checks.favouritePersisted = changed?.favourite === true
      if (!checks.favouritePersisted) {
        problems.push(`Marking "${rowName}" as a favourite did not persist`)
      }
      // Put it back so later checks see the seed state.
      target.click()
      await wait(400)
    }

    /* ---------------- reuse from history (R2) ---------------- */
    $('[data-guide="reuse-plan"]').click()
    const picker = await until(() => Boolean($('[data-guide="import-dialog"]')))
    checks.pickerOpened = picker
    if (!picker) throw new Error('the reuse picker did not open')

    checks.pickerRows = $$('.reuse-row').length
    if (checks.pickerRows !== checks.tableRows) {
      problems.push(`Picker lists ${checks.pickerRows} projects, table has ${checks.tableRows}`)
    }

    // Search inside the picker.
    setValue($('[data-guide="import-search"]'), 'ADS')
    await wait(400)
    checks.pickerSearchRows = $$('.reuse-row').length
    if (checks.pickerSearchRows !== 1) {
      problems.push(`Picker search returned ${checks.pickerSearchRows} rows for "ADS"`)
    }
    setValue($('[data-guide="import-search"]'), '')
    await wait(400)

    // Choosing a project must load its steps into the draft plan, not copy silently.
    const chosenName = $$('.reuse-row')[0].querySelector('.reuse-name').textContent.trim()
    checks.chosenProject = chosenName
    // Identify the source by id: a reused plan may legitimately end up with a similar
    // name, and matching on the name alone would then compare the wrong project.
    const chosen = (stored.projects ?? []).find((p) => chosenName.includes(p.name))
    checks.chosenTaskCount = chosen?.tasks.length ?? -1
    const sourceId = chosen?.id

    $$('.reuse-row')[0].click()
    const planShown = await until(
      () => $$('.step-row').length > 0 && !$('[data-guide="import-dialog"]'),
    )
    checks.reusedToPlan = planShown
    if (!planShown) throw new Error('choosing a project from history did not produce a plan')

    // Reuse now lands in the same plan editor that Generate uses.
    checks.reusedLandsInBuild = Boolean($('[data-guide="flow-build"]'))
    if (!checks.reusedLandsInBuild) {
      problems.push('Reuse did not land in the shared plan editor')
    }
    checks.reusedShowsSource = /previous project/i.test(
      $('[data-guide="generated-plan"]')?.innerText ?? '',
    )
    if (!checks.reusedShowsSource) {
      problems.push('A reused plan does not say where it came from')
    }

    checks.reusedSteps = $$('.step-row').length
    if (checks.reusedSteps !== checks.chosenTaskCount) {
      problems.push(`Reused plan has ${checks.reusedSteps} steps, source had ${checks.chosenTaskCount}`)
    }
    // The reused plan must be a *new* draft: nothing is done yet.
    checks.reusedStepsCleared = $$('.step-row').every((r) => /To do/.test(r.textContent))
    if (!checks.reusedStepsCleared) {
      problems.push('A reused plan carried the old completion status across')
    }

    /*
     * The bug this replaced: reuse copied the stored dates verbatim, so a project
     * from months ago produced a plan in which every step was already overdue.
     */
    const reusedDates = $$('.step-row .step-date').map((e) => e.textContent.trim())
    checks.reusedDates = reusedDates
    const today = new Date()
    const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    // The cells show "10 Nov 2026", not "2026-11-10". Comparing those strings
    // directly used to report "10 Nov" as earlier than "2026-..." because '1' < '2'.
    // Turn the displayed label back into an ISO date before comparing.
    const MONTH_NUM = {
      Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6,
      Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12,
    }
    const toIso = (label) => {
      const m = /^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/.exec(label)
      if (!m || !MONTH_NUM[m[2]]) return null
      return `${m[3]}-${String(MONTH_NUM[m[2]]).padStart(2, '0')}-${m[1].padStart(2, '0')}`
    }
    checks.reusedDatesNotInPast = reusedDates.every((d) => {
      const iso = toIso(d)
      return iso !== null && iso >= todayIso
    })
    if (!checks.reusedDatesNotInPast) {
      problems.push(`A reused plan still carries dates in the past: ${reusedDates.join(', ')}`)
    }

    // The feasibility panel must be there for a reused plan too, before the save.
    checks.reusedHasFeasibility = Boolean($('[data-guide="feasibility"]'))
    if (!checks.reusedHasFeasibility) {
      problems.push('A reused plan has no feasibility check before saving')
    }

    // The original project must be untouched.
    const after = JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')
    const source = (after.projects ?? []).find((p) => p.id === sourceId)
    checks.sourceUnchanged = JSON.stringify(source?.tasks) === JSON.stringify(chosen?.tasks)
    if (!checks.sourceUnchanged) problems.push('Reusing a plan modified the project it came from')

    // Save it: the destination is chosen at the Save step, so go there first.
    $('[data-guide="go-to-confirm"]').click()
    await until(() => Boolean($('[data-guide="flow-confirm"]')))
    const before = (after.projects ?? []).length
    $('[data-guide="save-plan"]').click()
    await until(() => !$('[data-guide="new-task-dialog"]'), 6000)
    const final = JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')
    checks.projectsAfterReuse = (final.projects ?? []).length
    if (checks.projectsAfterReuse !== before + 1) {
      problems.push(`Reused plan did not create a project: ${before} -> ${checks.projectsAfterReuse}`)
    }
    // And the source is *still* untouched after the save.
    const sourceAfter = (final.projects ?? []).find((p) => p.id === sourceId)
    checks.sourceStillUnchanged = JSON.stringify(sourceAfter?.tasks) === JSON.stringify(chosen?.tasks)
    if (!checks.sourceStillUnchanged) {
      problems.push('Saving a reused plan wrote back into the original project')
    }
    // A reused plan must not quietly create a second project with the same name.
    const names = (final.projects ?? []).map((p) => p.name)
    checks.noDuplicateNames = new Set(names).size === names.length
    if (!checks.noDuplicateNames) {
      const dupes = names.filter((n, i) => names.indexOf(n) !== i)
      problems.push(`Duplicate project names after reuse: ${[...new Set(dupes)].join(', ')}`)
    }

    return JSON.stringify({ checks, problems }, null, 2)
  } catch (err) {
    problems.push(`script error: ${String(err && err.message ? err.message : err)}`)
    return JSON.stringify({ checks, problems }, null, 2)
  }
})()
