// Team: the Overview figures and the Tasks map, plus the member's own list.
//
// The report says the overview numbers are computed from the tasks rather than
// written by hand, so these checks compare the panel against the task data instead
// of just asserting that the panel exists.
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
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, value)
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }

  try {
    await wait(400)
    // The detailed breakdown is collapsed until asked for.
    $('[data-guide="toggle-details"]')?.click()
    await wait(350)

    /* ---------------- Overview ---------------- */
    checks.overviewActive = $('[data-guide="team-tabs"] .tab.active')?.textContent.trim()
    if (!/Overview/.test(checks.overviewActive ?? '')) {
      problems.push(`Team should open on Overview, saw "${checks.overviewActive}"`)
    }

    const stats = $$('[data-guide="team-overview"] .stat')
    checks.statBoxes = stats.length
    if (stats.length !== 5) problems.push(`Expected 5 stat boxes like the paper prototype, saw ${stats.length}`)

    const values = stats.map((s) => Number(s.querySelector('.stat-value').textContent.trim()))
    checks.statValues = values
    if (values.some((v) => !Number.isFinite(v))) problems.push('A stat box does not show a number')

    // Read the project straight from storage and recompute independently.
    const stored = JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')
    const teamId = $('[data-guide="choose-project"]').value
    const project = (stored.projects ?? []).find((p) => p.id === teamId)
    checks.projectName = project?.name
    const total = project?.tasks.length ?? -1
    checks.storedTotal = total
    if (values[0] !== total) problems.push(`Total shows ${values[0]}, the project has ${total} tasks`)

    const done = (project?.tasks ?? []).filter((t) => t.status === 'done').length
    const expectedPct = total > 0 ? Math.round((done / total) * 100) : 0
    checks.expectedPct = expectedPct
    /* The overview completion ring: the arc carries the share as stroke-dasharray. */
    checks.ringArc = $('[data-guide="progress-fill"]')?.getAttribute('stroke-dasharray')
    checks.pctLabel = $('.progress-value')?.textContent.trim()
    if (checks.pctLabel !== `${expectedPct}%`) {
      problems.push(`Progress reads ${checks.pctLabel}, expected ${expectedPct}%`)
    }
    if (checks.ringArc !== `${expectedPct} ${100 - expectedPct}`) {
      problems.push(`Progress ring arc is "${checks.ringArc}", expected "${expectedPct} ${100 - expectedPct}"`)
    }

    /* ---------------- task status list ---------------- */
    checks.statusRows = $$('.status-row').length
    if (checks.statusRows !== total) {
      problems.push(`Task status lists ${checks.statusRows} rows, project has ${total}`)
    }
    checks.statusListHasStatuses = ['Done', 'Blocked', 'In progress', 'To do', 'At risk'].some((s) =>
      /Done|Blocked|In progress|To do|At risk/.test($('[data-guide="task-status-list"]').innerText),
    )
    if (!checks.statusListHasStatuses) problems.push('The task status list shows no status labels')

    /* ---------------- risks ---------------- */
    const risks = $('[data-guide="risks"]')
    checks.risksPresent = Boolean(risks)
    const blockedCount = (project?.tasks ?? []).filter((t) => t.status === 'blocked').length
    checks.projectBlocked = blockedCount
    if (blockedCount > 0) {
      checks.riskNamesBlocked = /blocked/i.test(risks.innerText)
      if (!checks.riskNamesBlocked) {
        problems.push('The project has a blocked task but the risks panel does not mention it')
      }
      checks.riskHasEdit = Boolean(risks.querySelector('button'))
      if (!checks.riskHasEdit) problems.push('A risk gives no way to act on it')
    }

    /* ---------------- the two supporting panels ---------------- */
    // Workload bars read done/total, so the badges must add up to the finished
    // tasks, and the fullest bar must belong to the most finished person.
    const workloadRows = $$('[data-guide="workload"] .workload-list li').map((li) => ({
      name: li.querySelector('.workload-name')?.textContent.trim(),
      badge: li.querySelector('.badge')?.textContent.trim(),
      fill: li.querySelector('.bar-track i')?.getBoundingClientRect().width ?? 0,
    }))
    checks.workloadRows = workloadRows.map((w) => `${w.name}=${w.badge}`)
    if (workloadRows.length !== 4) {
      problems.push(`Workload lists ${workloadRows.length} people, expected 4`)
    }

    const doneTotal = workloadRows.reduce((sum, w) => sum + Number((w.badge ?? '0/0').split('/')[0]), 0)
    const expectedDone = (project?.tasks ?? []).filter((t) => t.status === 'done').length
    checks.workloadDoneTotal = doneTotal
    if (doneTotal !== expectedDone) {
      problems.push(`Workload adds up to ${doneTotal} finished tasks, the project has ${expectedDone} done`)
    }
    const ratio = (w) => {
      const [d, t] = (w.badge ?? '0/0').split('/').map(Number)
      return t > 0 ? d / t : -1 /* an empty owner has no bar to rank */
    }
    const mostDone = [...workloadRows].sort((a, b) => ratio(b) - ratio(a))[0]
    const longestBar = [...workloadRows].filter((w) => ratio(w) >= 0).sort((a, b) => b.fill - a.fill)[0]
    if (mostDone && longestBar && mostDone.fill !== longestBar.fill) {
      problems.push('Workload bars are not ordered by finished share')
    }

    // Deadlines must be real rows, and none may be a finished task.
    const deadlineRows = $$('[data-guide="deadlines"] .mini-row').length
    checks.deadlineRows = deadlineRows
    if (deadlineRows === 0) {
      problems.push('No deadlines listed for a project with unfinished dated tasks')
    }
    const deadlineDone = $$('[data-guide="deadlines"] .badge').filter((e) =>
      /^Done$/.test(e.textContent.trim()),
    ).length
    checks.deadlineDone = deadlineDone
    if (deadlineDone > 0) problems.push('A finished task appears in the deadlines panel')

    /* ---------------- switching project recomputes ---------------- */
    const select = $('[data-guide="choose-project"]')
    const other = [...select.options].find((o) => o.value !== teamId)
    if (other) {
      setValue(select, other.value)
      await until(() => $('[data-guide="choose-project"]').value === other.value)
      await wait(500)
      const newValues = $$('[data-guide="team-overview"] .stat').map((s) =>
        Number(s.querySelector('.stat-value').textContent.trim()),
      )
      checks.switchedTotal = newValues[0]
      const otherProject = (stored.projects ?? []).find((p) => p.id === other.value)
      if (newValues[0] !== (otherProject?.tasks.length ?? -1)) {
        problems.push('Switching project did not recompute the overview')
      }

      /*
       * Put it back. The rest of this check inspects the project we started on —
       * the Tasks tab below needs one with a branching chain and tasks of mine. The
       * list now includes projects I only organize, so "any other project" is no
       * longer a safe place to leave the page.
       */
      setValue($('[data-guide="choose-project"]'), teamId)
      await until(() => $('[data-guide="choose-project"]').value === teamId)
      await wait(300)
    }

    /* ---------------- Tasks tab ---------------- */
    $$('[data-guide="team-tabs"] .tab').find((b) => /Tasks/.test(b.textContent)).click()
    await until(() => Boolean($('[data-guide="task-map"]')))
    checks.tasksTabOpened = Boolean($('[data-guide="task-map"]'))
    if (!checks.tasksTabOpened) throw new Error('the Tasks tab did not open the map')

    const activeId = $('[data-guide="choose-project"]').value
    const activeProject = (stored.projects ?? []).find((p) => p.id === activeId)
    checks.mapNodes = $$('.node').length
    checks.mapEdges = $$('.edge').length
    checks.expectedEdges = (activeProject?.tasks ?? []).reduce((n, t) => n + t.dependsOn.length, 0)
    if (checks.mapNodes !== (activeProject?.tasks.length ?? -1)) {
      problems.push(`Map has ${checks.mapNodes} nodes, project has ${activeProject?.tasks.length} tasks`)
    }
    if (checks.mapEdges !== checks.expectedEdges) {
      problems.push(`Map has ${checks.mapEdges} edges, expected ${checks.expectedEdges}`)
    }

    /* ---------------- tracing ---------------- */
    /* The dependency mark is drawn as SVG now, not typed as `⛓`, so the hook is the
       attribute that carries the same fact rather than the glyph inside the text. */
    const withDeps = $$('.node').find((n) => n.hasAttribute('data-deps'))
    checks.tracedNode = Boolean(withDeps)
    if (!withDeps) {
      problems.push('No node advertises its dependency count')
    } else {
      withDeps.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await wait(400)
      const opacity = (el) => Number(getComputedStyle(el).opacity)
      const nodes = $$('.node')
      checks.dimmed = nodes.filter((n) => opacity(n) < 0.5).length
      checks.lit = nodes.filter((n) => opacity(n) >= 0.9).length
      if (checks.lit < 2) problems.push('Tracing a task lit up fewer than two nodes')
      if (checks.dimmed === 0) problems.push('Tracing a task dimmed nothing, so the chain is not shown')
    }

    /* ---------------- My task ---------------- */
    const myTask = $('[data-guide="my-task"]')
    checks.myTaskPresent = Boolean(myTask)
    if (!myTask) {
      problems.push('The My Task panel is missing')
    } else {
      checks.myTaskRows = $$('[data-guide="my-task"] .task-row').length
      const me = stored.currentUserId
      checks.myExpected = (activeProject?.tasks ?? []).filter((t) => t.ownerId === me).length
      if (checks.myTaskRows !== checks.myExpected) {
        problems.push(`My Task lists ${checks.myTaskRows} tasks, ${checks.myExpected} belong to me`)
      }
      // It must offer the status control, not just display the status.
      checks.myTaskHasStatusControl = Boolean($('[data-guide="my-task"] select'))
      if (!checks.myTaskHasStatusControl) problems.push('My Task offers no way to update a status')
    }

    /* ---------------- waiting list and critical chain ---------------- */
    checks.waitingRows = $$('[data-guide="waiting-list"] .mini-row').length
    checks.chainRows = $$('[data-guide="critical-chain"] .chain-row').length
    if (checks.chainRows < 2) {
      problems.push('The longest chain has fewer than two steps, so it is not a chain')
    }
    if (checks.waitingRows === 0) {
      problems.push('Nothing is listed as waiting in a project with blocked and dependent tasks')
    }

    /*
     * A blocked task must never be advertised as ready to start.
     *
     * The chip used to count any task whose predecessors were done, so a task the
     * owner had marked blocked showed up as startable. This recomputes the number
     * from the stored data and compares.
     */
    const chipText = $('[data-guide="task-map"] .chip')?.textContent ?? ''
    const readyN = Number((chipText.match(/(\d+)/) ?? [])[1] ?? -1)
    checks.readyChip = chipText.trim()
    const startable = (activeProject?.tasks ?? []).filter((t) => {
      if (t.status === 'done' || t.status === 'blocked') return false
      return t.dependsOn.every(
        (d) => activeProject?.tasks.find((x) => x.id === d)?.status === 'done',
      )
    }).length
    if (readyN !== startable) {
      problems.push(`"Ready to start" says ${readyN}, but ${startable} tasks can actually start`)
    }

    // Nothing may appear in both the waiting list and the startable set.
    const waitingNames = $$('[data-guide="waiting-list"] .mini-name').map((e) => e.textContent.trim())
    const startableNames = (activeProject?.tasks ?? [])
      .filter((t) => {
        if (t.status === 'done' || t.status === 'blocked') return false
        return t.dependsOn.every(
          (d) => activeProject?.tasks.find((x) => x.id === d)?.status === 'done',
        )
      })
      .map((t) => t.name)
    const overlap = waitingNames.filter((n) => startableNames.includes(n))
    checks.waitingOverlap = overlap
    if (overlap.length > 0) {
      problems.push(`These appear as both waiting and startable: ${overlap.join(', ')}`)
    }

    return JSON.stringify({ checks, problems }, null, 2)
  } catch (err) {
    problems.push(`script error: ${String(err && err.message ? err.message : err)}`)
    return JSON.stringify({ checks, problems }, null, 2)
  }
})()
