// Personal: the project cards, the plan, the analysis panel and task editing.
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
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype
      : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value)
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
  }

  try {
    await wait(400)

    /* The lower blocks are collapsed by default; open them before asserting. */
    $('[data-guide="toggle-hours"]')?.click()
    $('[data-guide="toggle-projects"]')?.click()
    await wait(350)

    /* ---------------- the card grid ---------------- */
    checks.cardCount = $$('.project-card').length
    if (checks.cardCount < 2) problems.push(`Expected the seed personal projects, saw ${checks.cardCount}`)

    // The paper prototype heads each card with its end date.
    checks.cardsHaveDates = $$('.project-date').every((e) => /\d{4}/.test(e.textContent))
    if (!checks.cardsHaveDates) problems.push('A project card has no end date')

    checks.cardsListTasks = $$('.project-card .project-tasks li').length > 0
    if (!checks.cardsListTasks) problems.push('Project cards do not list their tasks')

    // Favourites are marked, and the star is a real control.
    checks.favouriteStars = $$('.star-btn').length
    if (checks.favouriteStars !== checks.cardCount) {
      problems.push(`Every card needs a favourite control: ${checks.favouriteStars} of ${checks.cardCount}`)
    }

    /* ---------------- the summary strip and the two panels ---------------- */
    const summaryValues = $$('[data-guide="personal-summary"] .summary-value').map((e) =>
      e.textContent.trim(),
    )
    checks.summaryValues = summaryValues
    if (summaryValues.length !== 4) {
      problems.push(`The summary strip should report 4 figures, has ${summaryValues.length}`)
    }
    if (Number(summaryValues[0]) !== checks.cardCount) {
      problems.push(`Summary says ${summaryValues[0]} projects, the grid has ${checks.cardCount} cards`)
    }

    /*
     * The head used to print "Choose project" as a heading that looked clickable
     * and was not. It is now a real <select>: it must exist, offer every project
     * plus the "all" option, and actually open the project it names.
     */
    const chooser = $('[data-guide="personal-project"]')
    checks.chooserPresent = Boolean(chooser)
    if (!chooser) problems.push('The page head has no project chooser')
    else {
      checks.chooserOptions = chooser.options.length
      if (chooser.options.length !== checks.cardCount + 1) {
        problems.push(
          `The chooser lists ${chooser.options.length} options for ${checks.cardCount} projects`,
        )
      }
      checks.chooserLabel = chooser.options[chooser.selectedIndex]?.textContent.trim()
      checks.chooserLabelled = Boolean(chooser.getAttribute('aria-label') || $('label[for="personal-project"]'))
      if (!checks.chooserLabelled) problems.push('The chooser has no label')
    }

    checks.taskCards = $$('[data-guide="personal-task"]').length
    checks.hoursBars = $$('[data-guide="personal-hours"] .bar-list li').length
    if (checks.taskCards === 0) problems.push('The task wall lists nothing')
    if (checks.hoursBars === 0) problems.push('The hours-by-project panel is empty')
    if (checks.hoursBars !== checks.cardCount) {
      problems.push(`Hours panel has ${checks.hoursBars} bars for ${checks.cardCount} projects`)
    }

    /* ---------------- open one project ---------------- */
    /*
     * Open a card this person created. Editing is organizer-only now, so a card
     * they merely take part in would open the sheet read only and the editing
     * assertions below would have nothing to click.
     */
    const snapshot = JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')
    const ownedNames = new Set(
      (snapshot.projects ?? [])
        .filter((p) => p.createdBy === snapshot.currentUserId)
        .map((p) => p.name),
    )
    const targetCard =
      $$('.project-card').find(
        (c) => ownedNames.has(c.querySelector('.project-name')?.textContent.trim() ?? ''),
      ) ?? $('.project-card')

    const firstName = targetCard.querySelector('.project-name').textContent.trim()
    targetCard.querySelector('.project-open').click()
    const opened = await until(() => Boolean($('[data-guide="personal-plan"]')))
    checks.openedProject = opened
    if (!opened) throw new Error('clicking a card did not open the plan')

    checks.openTitle = $('.head-main h1')?.textContent.trim()
    if (checks.openTitle !== firstName) {
      problems.push(`Opened "${checks.openTitle}" but clicked "${firstName}"`)
    }

    checks.planRows = $$('.task-row').length
    if (checks.planRows === 0) problems.push('The opened plan has no tasks')

    /* ---------------- analysis panel ---------------- */
    const panel = $('[data-guide="analysis-panel"]')
    checks.analysisPresent = Boolean(panel)
    if (!panel) {
      problems.push('The analysis panel is missing')
    } else {
      const values = $$('[data-guide="analysis-panel"] dd').map((e) => e.textContent.trim())
      checks.analysisValues = values
      if (values.length !== 3) problems.push(`Analysis should report 3 figures, has ${values.length}`)
      // Tasks and days must be whole numbers, hours may be fractional.
      if (!/^\d+$/.test(values[0] ?? '')) problems.push(`Task count is not a number: "${values[0]}"`)
      if (!/^[\d.]+ h$/.test(values[1] ?? '')) problems.push(`Planned hours look wrong: "${values[1]}"`)
      if (!/^\d+$/.test(values[2] ?? '')) problems.push(`Day count is not a number: "${values[2]}"`)
      // The figures must agree with the list beside them.
      if (Number(values[0]) !== checks.planRows) {
        problems.push(`Analysis says ${values[0]} tasks, the list shows ${checks.planRows}`)
      }
      checks.analysisSentence = $$('[data-guide="analysis-panel"] .analysis-line')[0]?.textContent ?? ''
      if (checks.analysisSentence.length < 20) {
        problems.push('The analysis panel gives no written summary')
      }
    }

    /* ---------------- edit a task ---------------- */
    $('.task-row').click()
    const sheet = await until(() => Boolean($('[data-guide="task-sheet"]')))
    checks.taskSheetOpened = sheet
    if (!sheet) throw new Error('clicking a task row did not open the sheet')

    const nameField = $('[data-guide="task-name"]')
    const originalName = nameField.value
    checks.sheetFields = {
      name: Boolean(nameField),
      date: Boolean($('[data-guide="task-date"]')),
      start: Boolean($('[data-guide="task-start"]')),
      end: Boolean($('[data-guide="task-end"]')),
      owner: Boolean($('[data-guide="task-owner"]')),
      link: Boolean($('[data-guide="task-link"]')),
    }
    if (Object.values(checks.sheetFields).some((v) => !v)) {
      problems.push('The task sheet is missing one of the paper prototype fields')
    }

    // A blank name must block Save, with a reason.
    setValue(nameField, '   ')
    await wait(250)
    checks.blockedOnEmptyName = $('[data-guide="save-task"]').disabled
    checks.nameGuardShown = Boolean($('[data-guide="guard-task-name"]'))
    if (!checks.blockedOnEmptyName) problems.push('Save was enabled with a blank task name')
    if (!checks.nameGuardShown) problems.push('No message explained why a blank name is refused')

    /*
     * Editing one free-text field locks the rest of the sheet, and the field's own
     * Save is the only way out. Both halves matter: without the lock a half-typed
     * name can be committed with a new date, and without the field Save there is no
     * point at which the edit is confirmed.
     */
    checks.fieldSavePresent = Boolean($('[data-guide="save-field-name"]'))
    checks.otherFieldsLocked = $('[data-guide="task-date"]').disabled
    if (!checks.fieldSavePresent) problems.push('The name field has no Save of its own')
    if (!checks.otherFieldsLocked) problems.push('Other fields stayed editable during a name edit')

    // Rename, confirm the field, then save the sheet; the list must show the new name.
    const newName = `${originalName} (edited)`
    setValue(nameField, newName)
    await wait(200)
    $('[data-guide="save-field-name"]').click()
    await wait(200)
    checks.unlockedAfterFieldSave = !$('[data-guide="task-date"]').disabled
    if (!checks.unlockedAfterFieldSave) problems.push('Saving the field did not unlock the rest')
    $('[data-guide="save-task"]').click()
    await until(() => !$('[data-guide="task-sheet"]'))
    await wait(300)
    checks.renamePersisted = $$('.task-name').some((e) => e.textContent.includes('(edited)'))
    if (!checks.renamePersisted) problems.push('The renamed task did not appear in the plan')

    // And it must survive a reload, which proves it reached storage.
    const stored = JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')
    checks.renameStored = JSON.stringify(stored).includes('(edited)')
    if (!checks.renameStored) problems.push('The rename was not written to localStorage')

    /* ---------------- back to the grid ---------------- */
    const back = $$('.head-main .btn').find((b) => /All projects/.test(b.textContent))
    back?.click()
    await until(() => Boolean($('.project-grid')))
    checks.backToGrid = Boolean($('.project-grid'))
    if (!checks.backToGrid) problems.push('Could not return to the project grid')

    /* ---------------- the chooser filters the wall, it does not navigate ---------------- */
    const picker = $('[data-guide="personal-project"]')
    const target = picker?.options[1]
    if (picker && target) {
      const before = $$('[data-guide="personal-task"]').length
      setValue(picker, target.value)
      await wait(400)
      checks.filteredCards = $$('[data-guide="personal-task"]').length
      checks.filteredProjects = $$('[data-guide="personal-task"] .task-card-project').map((e) =>
        e.textContent.trim(),
      )
      checks.filterStayedOnPage = !$('[data-guide="personal-plan"]')
      if (checks.filteredCards === 0) problems.push('Filtering by project left no tasks on the wall')
      if (checks.filteredCards > before) problems.push('The filter added cards instead of narrowing them')
      if (checks.filteredProjects.some((n) => n !== target.textContent.trim())) {
        problems.push('The filter left tasks from another project on the wall')
      }
      if (!checks.filterStayedOnPage) problems.push('Choosing a project navigated away instead of filtering')
    } else {
      problems.push('The head chooser has no project to choose')
    }

    return JSON.stringify({ checks, problems }, null, 2)
  } catch (err) {
    problems.push(`script error: ${String(err && err.message ? err.message : err)}`)
    return JSON.stringify({ checks, problems }, null, 2)
  }
})()
