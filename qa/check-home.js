// Home: the day plan, the day switcher, and the whole create-a-task flow (R1).
//
// The flow is the one the report's Table 2 walks through, so it is checked end to
// end: open the dialog, paste a requirement, generate, edit a step, save, and
// confirm a project appears.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const $ = (s) => document.querySelector(s)
  const $$ = (s) => [...document.querySelectorAll(s)]
  const text = () => document.body.innerText
  const problems = []
  const checks = {}

  const until = async (fn, ms = 6000) => {
    const end = Date.now() + ms
    while (Date.now() < end) {
      if (fn()) return true
      await wait(70)
    }
    return false
  }

  /** Set a React-controlled field the way a user would. */
  const setValue = (el, value) => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype
      : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value)
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
  }

  try {
    await wait(400)

    /* ---------------- the day plan ---------------- */
    checks.timelineRows = $$('.timeline li').length
    if (checks.timelineRows === 0) problems.push('Home timeline shows no tasks on the demo day')

    const times = $$('.tl-time').map((e) => e.textContent.trim())
    checks.times = times
    for (const t of times) {
      if (!/^\d{1,2}:\d{2} – \d{1,2}:\d{2}$/.test(t)) {
        problems.push(`A timeline row has no time range: "${t}"`)
      }
    }

    // Each row names the project it came from; that is what makes it a day plan
    // across projects rather than a list.
    checks.rowsFromProjects = $$('.tl-meta').every((e) => /from /.test(e.textContent))
    if (!checks.rowsFromProjects) problems.push('A timeline row does not name its project')

    /* ---------------- the side rail ---------------- */
    // The rail turns the day into a summary, so its figures must agree with the list
    // beside it rather than being decorative.
    checks.railCards = $$('[data-guide="day-rail"] .rail-card').length
    if (checks.railCards !== 3) problems.push(`Expected 3 rail cards, saw ${checks.railCards}`)

    const railValues = $$('.rail-value').map((e) => e.textContent.trim())
    checks.railValues = railValues
    if (Number(railValues[0]) !== checks.timelineRows) {
      problems.push(`Rail says ${railValues[0]} scheduled, the timeline shows ${checks.timelineRows}`)
    }

    // Hours by project: one bar per project the day touches, and the bars must be
    // proportional to the hours printed beside them.
    const hourBars = $$('[data-guide="day-rail"] .bar-list li').map((li) => ({
      name: li.querySelector('.bar-name')?.textContent.trim(),
      track: li.querySelector('.bar-track')?.getBoundingClientRect().width ?? 0,
      fill: li.querySelector('.bar-track i')?.getBoundingClientRect().width ?? 0,
      label: parseFloat(li.querySelector('.bar-value')?.textContent ?? '0'),
    }))
    checks.hourBars = hourBars.map((b) => `${b.name}:${b.label}h`)
    if (hourBars.length === 0) problems.push('Hours by project is empty on a day that has tasks')
    for (const bar of hourBars) {
      if (bar.track > 0 && bar.fill <= 0) {
        problems.push(`The bar for "${bar.name}" has no fill, so the hours are not drawn`)
      }
    }
    // Longest bar must belong to the project with the most hours.
    const busiest = [...hourBars].sort((a, b) => b.label - a.label)[0]
    const longest = [...hourBars].sort((a, b) => b.fill - a.fill)[0]
    checks.busiestProject = busiest?.name
    if (busiest && longest && busiest.name !== longest.name) {
      problems.push(`Bar lengths disagree with the hours: longest is "${longest.name}"`)
    }

    // The attention list must actually be a filtered list, not the whole day.
    const attentionRows = $$('[data-guide="attention"] .mini-row').length
    checks.attentionRows = attentionRows
    checks.attentionNames = $$('[data-guide="attention"] .mini-name').map((e) => e.textContent.trim())
    if (attentionRows > 0) {
      const flagged = $$('[data-guide="attention"] .badge').map((e) => e.textContent.trim())
      checks.attentionBadges = flagged
      const looksFlagged = flagged.some((b) => /Blocked|At risk|overdue/i.test(b))
      if (!looksFlagged) {
        problems.push('The attention list has rows but none is marked overdue, blocked or at risk')
      }
    }

    /* ---------------- the frame must not overflow ---------------- */
    /*
     * The sidebar once stretched to 1207px inside a 952px window: the content column
     * grew the grid row instead of scrolling, which pushed the sidebar footer below
     * the fold. The page still "worked", so nothing caught it.
     */
    const sidebar = $('[data-guide="sidebar"]')
    checks.viewportHeight = window.innerHeight
    checks.sidebarHeight = Math.round(sidebar?.getBoundingClientRect().height ?? 0)
    if (checks.sidebarHeight > checks.viewportHeight + 1) {
      problems.push(
        `The sidebar is ${checks.sidebarHeight}px tall in a ${checks.viewportHeight}px window, so its footer is off-screen`,
      )
    }
    const foot = $('.nav-foot')?.getBoundingClientRect()
    checks.footerVisible = Boolean(foot) && foot.bottom <= checks.viewportHeight + 1
    if (!checks.footerVisible) problems.push('The sidebar footer is below the fold')

    /* ---------------- the sidebar carries live, current information ---------------- */
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
      'August', 'September', 'October', 'November', 'December']
    const now = new Date()
    const expectedToday = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`
    checks.expectedToday = expectedToday
    checks.sideToday = ($('[data-guide="side-today"]')?.innerText ?? '').replace(/\s+/g, ' ').trim()
    if (!checks.sideToday.includes(expectedToday)) {
      problems.push(
        `The sidebar shows "${checks.sideToday}", which does not contain today (${expectedToday})`,
      )
    }
    // The heading on the page must agree with the sidebar.
    checks.homeHeading = $('[data-guide="day-title"]')?.textContent.trim() ?? ''
    if (!checks.homeHeading.includes(expectedToday)) {
      problems.push(`Home opens on "${checks.homeHeading}" rather than today (${expectedToday})`)
    }
    checks.sideProjectRows = $$('.side-project').length
    if (checks.sideProjectRows === 0) problems.push('The sidebar lists no projects')

    /* ---------------- the "waits for" list must be readable ---------------- */
    /*
     * It once rendered as a column of empty rows with a tick floating in the middle,
     * because a global `input { width: 100% }` stretched each checkbox to the full
     * width and squeezed the task name beside it to zero.
     */
    // `.tl-row` is now a container so the status control can sit inside it; the part
    // that opens the task is `.tl-open`.
    $('.tl-open').click()
    const sheetOpened = await until(() => Boolean($('[data-guide="task-sheet"]')))
    if (!sheetOpened) throw new Error('could not open a task sheet from the timeline')

    // The sheet shows one section at a time; "waits for" is section 4.
    ;($$('.sheet-rail-item')[3])?.click()
    await wait(300)

    const depOptions = $$('.dep-option')
    checks.depOptionCount = depOptions.length
    if (depOptions.length === 0) {
      problems.push('The task sheet offers no "waits for" options for a task in a multi-task project')
    } else {
      checks.depBlank = depOptions.filter(
        (el) => (el.querySelector('.dep-name')?.textContent ?? '').trim() === '',
      ).length
      if (checks.depBlank > 0) problems.push(`${checks.depBlank} "waits for" row(s) have no task name`)

      checks.depCollapsed = depOptions.filter((el) => {
        const name = el.querySelector('.dep-name')
        return name ? name.getBoundingClientRect().width < 40 : false
      }).length
      if (checks.depCollapsed > 0) {
        problems.push(`${checks.depCollapsed} "waits for" row(s) are too narrow to read`)
      }

      checks.depWideBoxes = depOptions.filter(
        (el) => (el.querySelector('input[type=checkbox]')?.getBoundingClientRect().width ?? 0) > 40,
      ).length
      if (checks.depWideBoxes > 0) {
        problems.push(`${checks.depWideBoxes} checkbox(es) are stretched across the row`)
      }

      // Dependencies live inside one project, so the list must not be the whole app.
      const taskName = $('[data-guide="task-name"]')?.value ?? ''
      const stored = JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')
      const owner = (stored.projects ?? []).find((p) => p.tasks.some((t) => t.name === taskName))
      if (owner) {
        const expected = owner.tasks.length - 1
        checks.depExpected = expected
        checks.depOwnerProject = owner.name
        if (depOptions.length !== expected) {
          problems.push(
            `"Waits for" lists ${depOptions.length} options, but "${owner.name}" has ${owner.tasks.length} tasks so it should list ${expected}`,
          )
        }
      }
    }

    const cancelBtn = $$('[data-guide="task-sheet"] .dialog-foot .btn').find((b) =>
      /Cancel/.test(b.textContent),
    )
    cancelBtn?.click()
    await until(() => !$('[data-guide="task-sheet"]'), 2500)

    /* ---------------- day switching ---------------- */
    const headingBefore = $('[data-guide="day-title"]').textContent.trim()
    const nextBtn = $('[aria-label="Next day"]')
    nextBtn.click()
    await until(() => $('[data-guide="day-title"]').textContent.trim() !== headingBefore)
    checks.dayChanged = $('[data-guide="day-title"]').textContent.trim() !== headingBefore
    checks.emptyDayShown = Boolean($('.empty'))
    if (!checks.dayChanged) problems.push('The next-day control did not change the date')

    $('[aria-label="Previous day"]').click()
    await until(() => $('[data-guide="day-title"]').textContent.trim() === headingBefore)
    await wait(300)
    checks.dayRestored = $$('.timeline li').length === checks.timelineRows
    if (!checks.dayRestored) problems.push('Going back a day did not restore the same tasks')

    /* ---------------- the four-step creation flow ---------------- */
    /*
     * The order is the product requirement, so it is asserted rather than assumed:
     * the destination must NOT be asked for while the user is still describing the
     * work, the reading must arrive before the plan, reuse must be offered from the
     * reading rather than as a route chosen in advance, and feasibility must be
     * visible before the save rather than after it.
     */
    $('[data-guide="create-task"]').click()
    const dialogOpen = await until(() => Boolean($('[data-guide="new-task-dialog"]')))
    checks.dialogOpened = dialogOpen
    if (!dialogOpen) throw new Error('the create-task dialog did not open')

    checks.startsAtCapture = Boolean($('[data-guide="flow-capture"]'))
    if (!checks.startsAtCapture) problems.push('The flow does not start at the Describe step')

    checks.targetAskedTooEarly = Boolean($('[data-guide="plan-target"]'))
    if (checks.targetAskedTooEarly) {
      problems.push('The save destination is asked for before the user has seen a plan')
    }
    checks.planShownTooEarly = Boolean($('[data-guide="generated-plan"]'))
    if (checks.planShownTooEarly) problems.push('A plan is shown before the requirement is read')

    checks.nextDisabledWhenEmpty = $('[data-guide="understand-requirements"]').disabled
    if (!checks.nextDisabledWhenEmpty) {
      problems.push('The flow can be advanced with an empty requirement')
    }

    $('[data-guide="sample-requirement"]').click()
    await until(() => $('[data-guide="requirement-input"]').value.length > 40)

    /* ---------------- 2. Review: the reading arrives before the plan ---------------- */
    $('[data-guide="understand-requirements"]').click()
    const reviewed = await until(() => Boolean($('[data-guide="flow-understand"]')))
    checks.reachedReview = reviewed
    if (!reviewed) throw new Error('the flow did not reach the Review step')

    checks.deadlineBeforePlan = Boolean($('[data-guide="deadline-readout"]'))
    if (!checks.deadlineBeforePlan) {
      problems.push('The deadline is not shown before the plan is generated')
    }
    checks.readingDeadline = $('[data-guide="reading-deadline"]')?.value ?? null
    if (!checks.readingDeadline) problems.push('The detected deadline is not editable')
    if (Boolean($('[data-guide="generated-plan"]'))) {
      problems.push('The plan exists before the user has confirmed the reading')
    }

    checks.suggestions = $$('[data-guide="history-suggestions"] .suggest-card').length
    if (checks.suggestions > 2) {
      problems.push(`${checks.suggestions} history suggestions shown, the cap is 2`)
    }

    /* ---------------- 3. Plan: feasibility before the save ---------------- */
    $('[data-guide="generate-plan"]').click()
    const generated = await until(() => Boolean($('[data-guide="generated-plan"]')))
    checks.planGenerated = generated
    if (!generated) throw new Error('generating a plan produced no steps')

    checks.planSteps = $$('.step-row').length
    if (checks.planSteps < 4) problems.push(`Expected at least 4 steps, got ${checks.planSteps}`)

    checks.feasibilityBeforeSave = Boolean($('[data-guide="feasibility"]'))
    if (!checks.feasibilityBeforeSave) problems.push('Feasibility is not shown before the save')
    checks.fitFigures = $$('[data-guide="feasibility"] .fit-figures span').length
    if (checks.fitFigures !== 3) {
      problems.push(`Feasibility should report 3 figures, reported ${checks.fitFigures}`)
    }
    checks.fitState = ($('[data-guide="feasibility"]')?.className ?? '').match(/fit-(ok|tight|over)/)?.[1] ?? null
    if (!checks.fitState) problems.push('The feasibility panel reports no state')

    // The deadline read in step 2 must be the one the plan was built on.
    checks.planUsesReading = ($$('.step-date').map((e) => e.textContent).join(' ') !== '')
    if (!checks.planUsesReading) problems.push('The generated steps carry no dates')

    /* ---------------- add and delete a step ---------------- */
    const rowsBefore = $$('.step-row').length
    const hoursBefore = $('[data-guide="feasibility"] .fit-figures b')?.textContent ?? ''
    $('[data-guide="add-step"]').click()
    await until(() => $$('.step-row').length === rowsBefore + 1)
    checks.addedStep = $$('.step-row').length === rowsBefore + 1
    if (!checks.addedStep) problems.push('Adding a step did not add a row')

    checks.inlineEditorOpened = Boolean($('[data-guide="inline-editor"]'))
    if (!checks.inlineEditorOpened) problems.push('The new step did not open for inline editing')
    checks.noStackedSheet = !$('[data-guide="task-sheet"]')
    if (!checks.noStackedSheet) problems.push('A task sheet is stacked on the creation dialog')

    $('[data-guide="delete-step"]').click()
    await until(() => $$('.step-row').length === rowsBefore)
    checks.deletedStep = $$('.step-row').length === rowsBefore
    if (!checks.deletedStep) problems.push('Deleting a step did not remove the row')
    checks.hoursRestored =
      ($('[data-guide="feasibility"] .fit-figures b')?.textContent ?? '') === hoursBefore
    if (!checks.hoursRestored) problems.push('Removing a step did not restore the earlier hours')

    /*
     * Inline edits must reach the plan.
     *
     * They did not: the editor called `updateDraft`, which writes to the *task
     * sheet's* working copy and does nothing when no sheet is open. Every field was
     * silently discarded, and the add/delete checks above passed anyway because those
     * use their own actions.
     */
    $$('.step-row button').find((b) => /Edit/.test(b.textContent))?.click()
    await until(() => $('[data-guide="inline-editor"]'))
    await wait(200)

    setValue($('[data-guide="task-name"]'), 'RENAMED STEP')
    await wait(350)
    checks.inlineEditApplies = /RENAMED STEP/.test($('.step-row')?.innerText ?? '')
    if (!checks.inlineEditApplies) {
      problems.push('Editing a step inline did not change the plan')
    }

    // Toggling a dependency must reach the plan too.
    const chip = $('[data-guide="task-dependencies"] .dep-chip input')
    if (chip) {
      chip.click()
      await wait(300)
      checks.inlineDependencyApplies =
        $$('[data-guide="task-dependencies"] .dep-chip.on').length > 0
      if (!checks.inlineDependencyApplies) {
        problems.push('Toggling a dependency inline did not change the plan')
      }
    }

    /*
     * A slot that runs backwards must be impossible to create, not refused later.
     *
     * The old guard lived in `saveDraft` and only produced a toast; this editor has no
     * save step, so the guard had to become prevention. It matters beyond tidiness:
     * feasibility sums (end - start), so a backwards slot contributes a *negative*
     * duration and would make an overloaded plan look like it needs less time.
     */
    const startSel = $('[data-guide="task-start"]')
    const endSel = $('[data-guide="task-end"]')
    checks.endOptionsDisabled = [...endSel.options].filter((o) => o.disabled).map((o) => o.value)
    if (checks.endOptionsDisabled.length === 0) {
      problems.push('The end-time list offers times at or before the start')
    }
    checks.earliestEndOffered = [...endSel.options].find((o) => !o.disabled)?.value ?? null
    if (checks.earliestEndOffered !== null && checks.earliestEndOffered <= startSel.value) {
      problems.push('The earliest selectable end time is not after the start')
    }

    // Forcing an invalid value must not take.
    const endBefore = endSel.value
    setValue(endSel, '08:00')
    await wait(300)
    checks.backwardsSlotRefused = endSel.value === endBefore
    if (!checks.backwardsSlotRefused) {
      problems.push('A backwards time slot was accepted')
    }

    // Extending the slot must move the hours the plan asks for.
    const hoursShort = $('[data-guide="feasibility"] .fit-figures b')?.textContent ?? ''
    setValue(endSel, '18:00')
    await wait(350)
    checks.hoursFollowEdit =
      ($('[data-guide="feasibility"] .fit-figures b')?.textContent ?? '') !== hoursShort
    if (!checks.hoursFollowEdit) {
      problems.push('Changing a step’s hours did not update the feasibility estimate')
    }
    // ...and the start list must now refuse a start at or after the new end.
    checks.startOptionsDisabled = [...startSel.options].filter((o) => o.disabled).map((o) => o.value)
    if (checks.startOptionsDisabled.length === 0) {
      problems.push('The start-time list offers times at or after the end')
    }

    // Put it back so the saved project matches the earlier count.
    setValue($('[data-guide="task-name"]'), 'Understand the brief')
    await wait(200)
    $('[data-guide="go-to-confirm"]').click()
    await until(() => Boolean($('[data-guide="flow-confirm"]')))
    $('[data-guide="back-to-build"]').click()
    await until(() => Boolean($('[data-guide="flow-build"]')))
    await wait(200)

    /* ---------------- 4. Save: the destination is asked for last ---------------- */
    $('[data-guide="go-to-confirm"]').click()
    const confirming = await until(() => Boolean($('[data-guide="flow-confirm"]')))
    checks.reachedConfirm = confirming
    if (!confirming) throw new Error('the flow did not reach the Save step')

    checks.targetAtConfirm = Boolean($('[data-guide="plan-target"]'))
    if (!checks.targetAtConfirm) problems.push('The destination is not offered at the Save step')
    checks.targetOptions = $$('[data-guide="plan-target"] .target-option').length
    if (checks.targetOptions < 3) problems.push(`Expected 3 destinations, saw ${checks.targetOptions}`)
    checks.nameEditable = Boolean($('[data-guide="plan-name"]'))
    if (!checks.nameEditable) problems.push('The project name cannot be edited before saving')
    checks.nameHasDefault = ($('[data-guide="plan-name"]')?.value ?? '').length > 0
    if (!checks.nameHasDefault) problems.push('The project name has no default')

    /*
     * Two layout faults found while building this step, both silent:
     *
     *  1. The destination options are <label>s, and they were nested inside the
     *     <label> that Field renders. A label inside a label is invalid, and the
     *     browser restructures the DOM around it.
     *  2. `.field input:not([type='checkbox']) { width: 100% }` also matched radios,
     *     so each radio stretched across its row and squeezed the text beside it.
     */
    checks.noLabelNesting = !$$('.target-option').some((o) => o.parentElement.closest('label'))
    if (!checks.noLabelNesting) {
      problems.push('The destination options are nested inside another label')
    }

    const radio = $('.target-option input[type="radio"]')
    checks.radioWidth = radio ? Math.round(radio.getBoundingClientRect().width) : null
    if (checks.radioWidth !== null && checks.radioWidth > 30) {
      problems.push(`A radio is ${checks.radioWidth}px wide — it is inheriting width:100%`)
    }

    const dialogBody = $('.dialog-body')
    checks.dialogOverflowX = dialogBody ? dialogBody.scrollWidth - dialogBody.clientWidth : 0
    if (checks.dialogOverflowX > 1) {
      problems.push(`The dialog content overflows horizontally by ${checks.dialogOverflowX}px`)
    }

    // Options must be compact rows, not stretched blocks.
    checks.optionHeights = $$('.target-option').map((o) =>
      Math.round(o.getBoundingClientRect().height),
    )
    if (checks.optionHeights.some((h) => h > 60)) {
      problems.push(`A destination option is ${Math.max(...checks.optionHeights)}px tall`)
    }

    const projectsBefore = Number(
      (JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}').projects ?? []).length,
    )
    $('[data-guide="save-plan"]').click()
    await until(() => !$('[data-guide="new-task-dialog"]'), 6000)
    checks.planSaved = !$('[data-guide="new-task-dialog"]')
    if (!checks.planSaved) problems.push('The flow did not close after saving')

    const stored = JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')
    checks.projectsBefore = projectsBefore
    checks.projectsAfter = (stored.projects ?? []).length
    if (checks.projectsAfter !== projectsBefore + 1) {
      problems.push(`Saving should add exactly one project: ${projectsBefore} -> ${checks.projectsAfter}`)
    }
    const newest = (stored.projects ?? [])[0]
    checks.savedProjectTasks = newest?.tasks?.length ?? 0
    if (checks.savedProjectTasks !== checks.planSteps) {
      problems.push(`Project has ${checks.savedProjectTasks} tasks, the plan showed ${checks.planSteps}`)
    }
    checks.noEmptyProjects = (stored.projects ?? []).every((p) => p.tasks.length > 0)
    if (!checks.noEmptyProjects) problems.push('A project with no tasks was created')
    checks.landedOnPersonal = Boolean(document.querySelector('[data-page="personal"]'))
    if (!checks.landedOnPersonal) {
      problems.push('Saving a personal plan should open the Personal page')
    }

    /* ---------------- Home: status without the sheet ---------------- */
    $$('.nav-item').find((b) => /Home/.test(b.textContent))?.click()
    await until(() => Boolean($('[data-guide="timeline"]')), 5000)
    const statusSelect = $('.tl-row select')
    checks.homeHasStatusControl = Boolean(statusSelect)
    if (!checks.homeHasStatusControl) {
      problems.push('A task row on Home offers no way to change its status')
    } else {
      const taskName = $('.tl-row .tl-name')?.textContent.trim() ?? ''
      setValue(statusSelect, 'done')
      await wait(400)
      const after = JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')
      const changed = (after.projects ?? []).flatMap((p) => p.tasks).find((t) => t.name === taskName)
      checks.homeStatusPersisted = changed?.status === 'done'
      if (!checks.homeStatusPersisted) {
        problems.push(`Changing status on Home did not persist for "${taskName}"`)
      }
      checks.statusChangeKeptFields =
        Boolean(changed?.date) && Boolean(changed?.startTime) && Boolean(changed?.ownerId)
      if (!checks.statusChangeKeptFields) {
        problems.push('Changing status cleared other fields on the task')
      }
    }

    return JSON.stringify({ checks, problems }, null, 2)
  } catch (err) {
    problems.push(`script error: ${String(err && err.message ? err.message : err)}`)
    return JSON.stringify({ checks, problems }, null, 2)
  }
})()
