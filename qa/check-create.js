// The two prefilled creation entries: AI email reading and past-task reuse.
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

  const stored = () => JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')
  const allTasks = (doc) => (doc.projects ?? []).flatMap((p) => p.tasks)
  const openCreate = async () => {
    // Saving a personal plan lands on that project's detail page, whose button has
    // a different guide. Go back to Home so the entry is the same one each time.
    if (!$('[data-guide="create-task"]')) $('[data-guide="nav-home"]')?.click()
    await until(() => Boolean($('[data-guide="create-task"]')))
    $('[data-guide="create-task"]').click()
    return until(() => Boolean($('[data-guide="requirement-input"]')))
  }

  const reviewAllSections = async () => {
    for (const btn of $$('[data-guide^="framework-nav-"]')) {
      btn.click()
      await wait(120)
    }
    const body = document.querySelector('[data-guide="new-task-dialog"] .dialog-body')
    if (body) { body.scrollTop = body.scrollHeight; body.dispatchEvent(new Event('scroll')) }
    await wait(250)
  }

  const MIXED_EMAIL = `From: ops@example.org
Subject: 共同発表 / preparación

皆さん、以下をお願いします。
・会場の予約を確定してください
- Prepare the slide deck for the reviewers
1) Recoger los formularios antes de la reunión
締切は 2026-12-01 です。Please check the list before the deadline.`

  try {
    await wait(400)
    const before = stored()
    const beforeIds = new Set(allTasks(before).map((t) => t.id))

    /* ---------------- both entries are offered, prefilled ---------------- */
    checks.opened = await openCreate()
    if (!checks.opened) throw new Error('the create dialog did not open')
    checks.aiEntry = Boolean($('[data-guide="ai-from-email"]'))
    checks.historyEntries = $$('[data-guide="use-history-task"]').length
    if (!checks.aiEntry) problems.push('The AI email entry is missing')
    if (checks.historyEntries === 0) problems.push('No historical task was recommended')

    /*
     * Leaving the flow takes a deliberate Cancel.
     *
     * A background click, an Escape press and the header X used to dismiss the
     * dialog with whatever half-written requirement sat in it. None of them may
     * close it now; Cancel is the only exit, and it must still be present.
     */
    checks.noHeaderClose = !$('.dialog-head .icon-btn')
    if (!checks.noHeaderClose) problems.push('The create dialog still has a header close button')

    const scrim = $('.scrim')
    scrim?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await wait(250)
    checks.backdropKeepsDialog = Boolean($('[data-guide="new-task-dialog"]'))
    if (!checks.backdropKeepsDialog) problems.push('Clicking the backdrop closed the create dialog')

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wait(250)
    checks.escapeKeepsDialog = Boolean($('[data-guide="new-task-dialog"]'))
    if (!checks.escapeKeepsDialog) problems.push('Escape closed the create dialog')

    // Typing is untouched by the scrim no longer dismissing: the field still takes input.
    setValue($('[data-guide="requirement-input"]'), 'Dismiss probe text for the requirement box.')
    await wait(200)
    checks.inputStillWorks = $('[data-guide="requirement-input"]')?.value.includes('Dismiss probe')
    if (!checks.inputStillWorks) problems.push('The requirement input stopped accepting text')

    checks.cancelPresent = Boolean($('[data-guide="new-task-dialog"] .dialog-foot button')?.textContent.includes('Cancel'))
    if (!checks.cancelPresent) problems.push('The create dialog offers no Cancel button')
    $('.dialog-foot .btn.ghost')?.click()
    await wait(300)
    checks.cancelCloses = !$('.dialog-home') && !($('[data-guide="new-task-dialog"]'))
    if (!checks.cancelCloses) problems.push('Cancel did not close the create dialog')

    // Reopen for the flows below; the probe above consumed the opened dialog.
    checks.reopened = await openCreate()
    if (!checks.reopened) throw new Error('the create dialog did not reopen after Cancel')

    /* ---------------- method 1: paste an email, edit, save as new ---------------- */
    setValue($('[data-guide="requirement-input"]'), MIXED_EMAIL)
    await wait(200)
    $('[data-guide="ai-from-email"]').click()

    // Waiting must be visible: a real staged progress bar, not just a renamed button.
    checks.analysisProgress = await until(() => Boolean($('[data-guide="analysis-progress"]')), 6000)
    checks.analysisPercent = $('[data-guide="analysis-percent"]')?.textContent.trim() ?? null
    checks.analysisStages = $$('[data-guide^="analysis-stage-"]').length
    checks.analysisBarValue = $('[data-guide="analysis-bar"]')?.getAttribute('aria-valuenow') ?? null
    checks.analysisButtonBusy = $('[data-guide="ai-from-email"]')?.textContent.trim() ?? null
    if (!checks.analysisProgress) problems.push('The AI analysis shows no progress bar while working')
    if (checks.analysisStages !== 4) problems.push('The analysis progress does not list all four stages')
    if (!checks.analysisBarValue) problems.push('The progress bar has no accessible value')

    // The model (or the offline reader) must first produce an EDITABLE framework.
    checks.aiFramework = await until(() => Boolean($('[data-guide="framework-goal"]')), 45000)
    if (!checks.aiFramework) throw new Error('the framework step was not reached')
    checks.analysisCleared = !$('[data-guide="analysis-progress"]')
    if (!checks.analysisCleared) problems.push('The progress bar stayed on screen after the framework arrived')
    checks.frameworkGoal = $('[data-guide="framework-goal"]')?.value ?? ''
    checks.frameworkSteps = $$('[data-guide="framework-step"]').length
    checks.frameworkEditable = $$('[data-guide="framework-step-name"]').length > 0
    checks.frameworkSource = $('[data-guide="framework-source"] .muted')?.textContent.trim()
    if (!checks.frameworkGoal) problems.push('The framework has no goal')
    if (!checks.frameworkEditable) problems.push('The framework steps are not editable')
    if (checks.frameworkSteps === 0) problems.push('The framework has no steps')

    /*
     * The step owner must be picked from the user list, never typed. The field used
     * to be a free-text input, which let any string through and produced owners no
     * one could be matched to.
     */
    const ownerSel = $('[data-guide="framework-step-owner"]')
    checks.ownerIsSelect = ownerSel?.tagName === 'SELECT'
    checks.ownerIsNotTyped = !$('input[data-guide="framework-step-owner"]')
    if (!checks.ownerIsSelect || !checks.ownerIsNotTyped) {
      problems.push('The step owner field is not a user picker')
    }
    const storedUsers = (stored().users ?? []).map((u) => u.name).sort()
    const ownerOptions = [...(ownerSel?.options ?? [])].map((o) => o.value).filter(Boolean).sort()
    checks.ownerOptionsMatchUsers = JSON.stringify(ownerOptions) === JSON.stringify(storedUsers)
    if (!checks.ownerOptionsMatchUsers) {
      problems.push('The owner picker options do not match the user list')
    }
    /* Any owner the analyser pre-filled must stay visible even if not in the list. */
    const preOwner = ownerOptions.find((v) => !storedUsers.includes(v))
    checks.ownerPrefilledKept = preOwner === undefined ? true : Boolean(
      [...(ownerSel?.options ?? [])].some((o) => o.value === preOwner),
    )
    if (!checks.ownerPrefilledKept) {
      problems.push('A pre-filled owner that is not in the user list was dropped')
    }

    checks.frameworkNav = $$('[data-guide^="framework-nav-"]').length
    if (checks.frameworkNav !== 4) problems.push('The framework section anchors are missing')

    /* ---------------- drag a card, then pick a date visually ---------------- */
    const stepNames = () => $$('[data-guide="framework-step-name"]').map((el) => el.value)
    const grips = () => $$('[data-guide="framework-step-grip"]')
    const cards = () => $$('[data-guide="framework-step"]')
    const fireDrag = (el, type, dt) =>
      el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }))

    checks.grips = grips().length
    if (checks.grips !== checks.frameworkSteps) problems.push('Not every step card has a drag handle')

    const initialOrder = stepNames()
    const lastIndex = initialOrder.length - 1
    if (lastIndex > 0) {
      const dt = new DataTransfer()
      fireDrag(grips()[lastIndex], 'dragstart', dt)
      await wait(90)
      fireDrag(cards()[0], 'dragover', dt)
      await wait(90)
      checks.dragTargetMarked = cards()[0]?.classList.contains('is-drop-target')
      checks.dragStatus = $('[data-guide="framework-drag-status"]')?.textContent.trim() ?? null
      checks.draggingMarked = cards()[lastIndex]?.classList.contains('is-dragging')
      fireDrag(cards()[0], 'drop', dt)
      fireDrag(grips()[lastIndex], 'dragend', dt)
      await wait(220)

      const draggedOrder = stepNames()
      checks.dragReordered = draggedOrder[0] === initialOrder[lastIndex] &&
        draggedOrder.length === initialOrder.length
      checks.dragRenumbered = $$('[data-guide="framework-step"] .sheet-rail-index')
        .every((el, i) => el.textContent.trim() === String(i + 1))
      const afterRefs = $$('[data-guide="framework-step-after"]').map((el) => el.value)
      checks.dragDepsValid = afterRefs.every((raw, i) => raw.split(/[,，、]/)
        .filter((x) => x.trim())
        .every((x) => Number(x) >= 1 && Number(x) <= draggedOrder.length && Number(x) !== i + 1))
      if (!checks.dragReordered) problems.push('Dropping a card did not move it to the new position')
      if (!checks.dragTargetMarked) problems.push('The drop target is not shown while dragging')
      if (!checks.dragStatus) problems.push('Dragging shows no live position feedback')
      if (!checks.dragRenumbered) problems.push('Step numbers did not follow the new order')
      if (!checks.dragDepsValid) problems.push('Reordering left invalid prerequisite numbers')

      // The same move is reachable without a mouse.
      const beforeKey = stepNames()
      grips()[1]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
      await wait(220)
      checks.keyboardReorder = stepNames()[0] === beforeKey[1]
      if (!checks.keyboardReorder) problems.push('Arrow-up on the handle did not move the step')
    }

    /* A due date is chosen on a calendar, never typed as a string. */
    const dueTrigger = $('[data-guide="framework-step-due"]')
    checks.dueIsButton = dueTrigger?.tagName === 'BUTTON'
    checks.dueNotTyped = !$('input[data-guide="framework-step-due"]')
    if (!checks.dueIsButton || !checks.dueNotTyped) problems.push('The due date is still a typed input')

    dueTrigger?.click()
    await wait(200)
    checks.calendarOpen = Boolean($('.date-picker-pop'))
    checks.calendarDays = $$('[data-guide="date-day"]').length
    checks.calendarMonth = $('.cal-head strong')?.textContent.trim() ?? null
    if (!checks.calendarOpen) problems.push('Clicking the due date opened no calendar')
    if (checks.calendarDays !== 42) problems.push('The calendar does not show a full month grid')

    // Escape closes only the calendar, not the whole creation dialog.
    const pop = $('.date-picker-pop')
    pop?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wait(180)
    checks.escapeKeepsDialog = Boolean($('[data-guide="new-task-dialog"]')) && !$('.date-picker-pop')
    if (!checks.escapeKeepsDialog) problems.push('Escape on the calendar closed the creation dialog')

    dueTrigger?.click()
    await wait(180)
    $('[data-guide="date-clear"]')?.click()
    await wait(180)
    checks.dateCleared = dueTrigger?.textContent.includes('Due date') ?? false
    if (!checks.dateCleared) problems.push('Clear did not remove the chosen date')

    dueTrigger?.click()
    await wait(180)
    const pickable = $$('[data-guide="date-day"]').find(
      (d) => !d.disabled && !d.classList.contains('is-outside'),
    )
    checks.pickedIso = pickable?.dataset.date ?? null
    pickable?.click()
    await wait(220)
    checks.calendarClosedAfterPick = !$('.date-picker-pop')
    checks.dateShown = dueTrigger?.textContent.trim() ?? null
    if (!checks.pickedIso || !/^\d{4}-\d{2}-\d{2}$/.test(checks.pickedIso)) {
      problems.push('The calendar did not supply a real ISO date')
    }
    if (!checks.calendarClosedAfterPick) problems.push('The calendar stayed open after choosing a day')
    if (checks.dateShown === 'Due date') problems.push('The chosen date is not shown on the field')

    // Edit a step of the framework BEFORE anything is executed.
    const fwName = $('[data-guide="framework-step-name"]')
    setValue(fwName, `Reviewed: ${fwName.value}`)
    await wait(250)
    await reviewAllSections()
    checks.frameworkUnlocked = !$('[data-guide="confirm-framework"]').disabled
    if (!checks.frameworkUnlocked) problems.push('Reviewing all sections did not unlock the framework')

    /* A failed validation must point at the field, not just show a top banner. */
    const goalEl = $('[data-guide="framework-goal"]')
    const savedGoal = goalEl.value
    setValue(goalEl, '')
    await wait(180)
    $('[data-guide="confirm-framework"]').click()
    await wait(350)
    checks.goalErrorMarked = $('[data-guide="framework-goal"]')?.classList.contains('is-invalid')
    checks.goalErrorFocused = document.activeElement === $('[data-guide="framework-goal"]')
    checks.goalErrorStayed = $('[data-guide="flow-framework"]')?.classList.contains('active') ||
      Boolean($('[data-guide="framework-goal"]'))
    if (!checks.goalErrorMarked) problems.push('An empty goal is not marked on the field')
    if (!checks.goalErrorFocused) problems.push('Validation did not focus the empty goal')
    if (!checks.goalErrorStayed) problems.push('A failed validation left the framework step')
    setValue($('[data-guide="framework-goal"]'), savedGoal)
    await wait(180)

    $('[data-guide="confirm-framework"]').click()

    checks.aiBuilt = await until(() => $$('.step-row').length > 0, 10000)
    if (!checks.aiBuilt) throw new Error('confirming the framework produced no plan')

    checks.aiStepCount = $$('.step-row').length
    const localPicked = checks.pickedIso
      ? new Date(`${checks.pickedIso}T00:00:00`).toLocaleDateString('en-GB', {
          day: 'numeric', month: 'short', year: 'numeric',
        })
      : null
    checks.planKeepsPickedDate = localPicked
      ? $$('.step-row')[0]?.querySelector('.step-date')?.textContent.trim() === localPicked
      : false
    if (!checks.planKeepsPickedDate) problems.push('The calendar date was ignored when building the plan')
    checks.aiReadingShown = Boolean($('[data-guide="ai-reading"]'))
    checks.aiWarnings = $$('[data-guide="ai-reading"] .reading-warnings li').length
    checks.aiKeptEmailContent = $$('.step-name').every((e) => e.textContent.trim().length > 0)
    checks.aiUsedEditedFramework = $$('.step-name').some((e) => e.textContent.startsWith('Reviewed:'))
    if (!checks.aiReadingShown) problems.push('The framework source is not explained on the plan')
    if (!checks.aiWarnings) problems.push('No reader caveats are shown')
    if (!checks.aiKeptEmailContent) problems.push('A generated step has no name')
    if (!checks.aiUsedEditedFramework) problems.push('The plan ignored the edit made in the framework')

    /* Start over is destructive: one click must ask first, and cancel must keep the plan. */
    $('[data-guide="start-over"]').click()
    await wait(220)
    checks.startOverArmed = Boolean($('[data-guide="start-over-warning"]')) &&
      Boolean($('[data-guide="confirm-start-over"]'))
    checks.startOverKeptPlan = $$('.step-row').length === checks.aiStepCount
    checks.startOverHidesContinue = !$('[data-guide="go-to-confirm"]')
    if (!checks.startOverArmed) problems.push('Start over no longer asks for confirmation')
    if (!checks.startOverKeptPlan) problems.push('Merely clicking Start over destroyed the plan')
    $('[data-guide="cancel-start-over"]').click()
    await wait(220)
    checks.startOverCancelled = Boolean($('[data-guide="go-to-confirm"]')) &&
      $$('.step-row').length === checks.aiStepCount
    if (!checks.startOverCancelled) problems.push('Cancelling Start over did not restore the plan')

    // The plan step is still editable in place, as before.
    $('.step-row .btn').click()
    await until(() => Boolean($('[data-guide="inline-editor"]')))
    const editorName = $('[data-guide="inline-editor"] [data-guide="task-name"]')
    setValue(editorName, `${editorName.value} (checked)`)
    await wait(250)

    $('[data-guide="go-to-confirm"]').click()
    await until(() => Boolean($('[data-guide="save-plan"]')))
    checks.aiSaveLabel = $('[data-guide="save-plan"]')?.textContent.trim()
    if (!/Create project with \d+ task/.test(checks.aiSaveLabel ?? '')) {
      problems.push(`The email path save button says "${checks.aiSaveLabel}"`)
    }
    $('[data-guide="save-plan"]').click()
    await until(() => !$('[data-guide="save-plan"]'))
    await wait(300)

    const afterAi = stored()
    checks.aiNewProjects = (afterAi.projects ?? []).length - (before.projects ?? []).length
    const aiNewIds = allTasks(afterAi).filter((t) => !beforeIds.has(t.id)).map((t) => t.id)
    checks.aiNewTasks = aiNewIds.length
    checks.aiRequestedEditSaved = allTasks(afterAi).some((t) => t.name.startsWith('Reviewed:'))
    checks.aiFrameworkSaved = allTasks(afterAi).some(
      (t) => /GOAL:/.test(t.requirement ?? '') && /Recoger|slide deck|会場/.test(t.requirement ?? ''),
    )
    if (!checks.aiFrameworkSaved) problems.push('The confirmed framework and source text were not saved with the tasks')
    if (checks.aiNewProjects !== 1) problems.push('The email path did not create one new project')
    if (checks.aiNewTasks !== checks.aiStepCount) problems.push('The saved plan lost some of its steps')
    if (!checks.aiRequestedEditSaved) problems.push('The edit made before saving did not survive')

    /* ---------------- method 2: pick a past task, save as new ---------------- */
    checks.reopened = await openCreate()
    if (!checks.reopened) throw new Error('the create dialog did not reopen')

    const firstRow = $('[data-guide="use-history-task"]')
    const sourceName = firstRow?.closest('.rec-row')?.querySelector('.rec-name')?.textContent.trim()
    firstRow?.click()
    checks.historyBuilt = await until(() => $$('.step-row').length === 1)
    if (!checks.historyBuilt) throw new Error('the past task did not prefill one step')

    checks.historyPrefilled = $('.step-name')?.textContent.trim()
    checks.historySourceNote = Boolean($('[data-guide="history-source"]'))
    if (checks.historyPrefilled !== sourceName) {
      problems.push(`The past task's name was not carried in: "${checks.historyPrefilled}" vs "${sourceName}"`)
    }
    if (!checks.historySourceNote) problems.push('The copy source is not explained')

    // Edit the copy, then save it as a new task.
    $('.step-row .btn').click()
    await until(() => Boolean($('[data-guide="inline-editor"]')))
    const copyName = $('[data-guide="inline-editor"] [data-guide="task-name"]')
    setValue(copyName, `${copyName.value} (new copy)`)
    await wait(250)
    $('[data-guide="go-to-confirm"]').click()
    await until(() => Boolean($('[data-guide="save-plan"]')))
    checks.historySaveLabel = $('[data-guide="save-plan"]')?.textContent.trim()
    if (!/Create project with \d+ task/.test(checks.historySaveLabel ?? '')) {
      problems.push(`The history path save button says "${checks.historySaveLabel}"`)
    }
    $('[data-guide="save-plan"]').click()
    await until(() => !$('[data-guide="save-plan"]'))
    await wait(300)

    const afterHistory = stored()
    const original = allTasks(before).find((t) => t.name === sourceName)
    const originalNow = allTasks(afterHistory).find((t) => t.id === original?.id)
    checks.originalUntouched = Boolean(original && originalNow &&
      originalNow.name === original.name &&
      originalNow.status === original.status &&
      originalNow.date === original.date)
    checks.copyIsSeparate = allTasks(afterHistory).some((t) =>
      t.name.endsWith('(new copy)') && t.id !== original?.id)
    if (!checks.originalUntouched) problems.push('Saving the copy changed the original task')
    if (!checks.copyIsSeparate) problems.push('The copy was not saved as a separate new task')

    /* ---------------- a real pasted mail, not one of the demo samples ---------------- */
    const REAL_MAIL = `发件人：李老师 <li@example.edu>
主题：关于下周课程展示的安排

同学们好，
这学期的课程展示定在下下周三下午两点。请大家提前把展示用的 PPT 发给我。另外每组请指定一位同学负责现场计时。有问题随时回信。
祝好，
李老师
--
本邮件及其附件仅供收件人使用，未经许可请勿转发。`

    checks.realReopened = await openCreate()
    if (!checks.realReopened) throw new Error('the create dialog did not reopen for a real mail')
    setValue($('[data-guide="requirement-input"]'), REAL_MAIL)
    await wait(250)
    checks.realGateOpen = !$('[data-guide="ai-from-email"]').disabled
    $('[data-guide="ai-from-email"]').click()
    checks.realFramework = await until(() => Boolean($('[data-guide="framework-goal"]')), 45000)
    if (!checks.realFramework) throw new Error('the real mail produced no framework')
    await reviewAllSections()
    $('[data-guide="confirm-framework"]').click()
    checks.realBuilt = await until(() => $$('.step-row').length > 0, 10000)
    if (!checks.realBuilt) throw new Error('the real mail produced no steps')
    checks.realSteps = $$('.step-name').map((e) => e.textContent.trim())
    checks.realNoNoise = checks.realSteps.every((n) => !/发件人|主题：|同学们好|祝好|本邮件|未经许可|^-$|<div/.test(n))
    checks.realKeepsContent = checks.realSteps.some((n) => /PPT|计时/.test(n))
    checks.realTemplateShown = Boolean($('[data-guide="ai-template"]'))
    checks.realTemplateText = $('[data-guide="ai-template"]')?.textContent.replace(/\s+/g, ' ').trim()
    if (!checks.realGateOpen) problems.push('A real mail was refused by the input gate')
    if (!checks.realNoNoise) problems.push(`Headers/signature leaked into steps: ${checks.realSteps.join(' | ')}`)
    if (!checks.realKeepsContent) problems.push('The real mail content was lost during denoising')
    if (!checks.realTemplateShown) problems.push('Template matching is no longer visible with a real mail')

    $('[data-guide="go-to-confirm"]').click()
    await until(() => Boolean($('[data-guide="save-plan"]')))
    checks.realPlanName = $('[data-guide="plan-name"]')?.value ?? ''
    checks.realNameClean = checks.realPlanName.length > 0 && !/发件人|<|Hi/.test(checks.realPlanName)
    if (!checks.realNameClean) problems.push(`The project name came from a mail header: "${checks.realPlanName}"`)
    $('[data-guide="save-plan"]').click()
    await until(() => !$('[data-guide="save-plan"]'))
    await wait(300)
    const afterReal = stored()
    checks.realSaved = (afterReal.projects ?? []).some(
      (p) => p.name === checks.realPlanName && p.tasks.some((t) => /PPT|计时/.test(t.name)),
    )
    if (!checks.realSaved) problems.push('The plan built from a real mail was not saved and readable')

    /* ---------------- a greeting alone cannot become a project ---------------- */
    checks.shortReopened = await openCreate()
    setValue($('[data-guide="requirement-input"]'), 'Hi all, thanks!')
    await wait(250)
    checks.shortBlocked = $('[data-guide="ai-from-email"]')?.disabled
    if (!checks.shortBlocked) problems.push('A greeting alone can still start a plan')

    return JSON.stringify({ checks, problems }, null, 2)
  } catch (err) {
    problems.push(`script error: ${String(err && err.message ? err.message : err)}`)
    return JSON.stringify({ checks, problems }, null, 2)
  }
})()
