// Who may edit a task, and what Delete does before it deletes anything.
//
// Two rules from the product brief meet in the task sheet, so they are checked on
// the same screen: an organizer can rewrite a task (but must confirm a delete), and
// an executor gets the identical sheet in read-only form.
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

  /* The only way to become another person now: sign out, then sign back in. */
  const USERNAMES = {
    u_jiawen: 'jiawen',
    u_xinyu: 'xinyu',
    u_nayun: 'nayun',
    u_jiale: 'jiale',
  }
  const switchTo = async (userId) => {
    $('[data-guide="sign-out"]').click()
    await until(() => Boolean($('[data-guide="login-user"]')))
    setValue($('[data-guide="login-user"]'), USERNAMES[userId])
    setValue($('[data-guide="login-pass"]'), 'flow2026')
    $('[data-guide="login-submit"]').click()
    await until(() => !$('[data-guide="login-user"]'))
    await wait(500)
  }

  const openProject = async (name) => {
    if (!$('.project-card')) {
      $('[data-guide="toggle-projects"]')?.click()
      await until(() => Boolean($('.project-card')))
    }
    const card = $$('.project-card').find((c) => c.querySelector('.project-name')?.textContent.includes(name))
    if (!card) return false
    card.querySelector('.project-open').click()
    return until(() => Boolean($('[data-guide="personal-plan"]')))
  }

  const totalTasks = () =>
    (JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}').projects ?? []).reduce(
      (n, p) => n + p.tasks.length,
      0,
    )

  try {
    await wait(400)

    /* ---------------- the organizer: editable, but Delete asks first ---------------- */
    checks.opened = await openProject('CSI405')
    if (!checks.opened) throw new Error('could not open a project this person created')

    $('.task-row').click()
    const sheet = await until(() => Boolean($('[data-guide="task-sheet"]')))
    checks.sheetOpened = sheet
    if (!sheet) throw new Error('the task sheet did not open')

    checks.nameEnabled = !$('[data-guide="task-name"]').disabled
    checks.deletePresent = Boolean($('[data-guide="delete-task"]'))
    checks.notReadOnly = !$('[data-guide="task-readonly"]')
    if (!checks.nameEnabled) problems.push('The organizer cannot edit the name')
    if (!checks.deletePresent) problems.push('The organizer has no Delete control')
    if (!checks.notReadOnly) problems.push('The organizer was shown the read-only notice')

    const before = totalTasks()
    $('[data-guide="delete-task"]').click()
    await wait(300)
    checks.confirmAsked = Boolean($('[data-guide="confirm-delete"]'))
    checks.stillThere = totalTasks() === before
    if (!checks.confirmAsked) problems.push('Delete did not ask for confirmation')
    if (!checks.stillThere) problems.push('The task was deleted before anything was confirmed')

    const cancel = $$('.dialog-foot .btn').find((b) => /Cancel/.test(b.textContent))
    cancel?.click()
    await wait(300)
    checks.cancelled = !$('[data-guide="confirm-delete"]') && Boolean($('[data-guide="delete-task"]'))
    if (!checks.cancelled) problems.push('Cancelling the delete did not return to the sheet')

    // Close without saving, so the seed data is untouched for the next step.
    $$('.dialog-foot .btn').find((b) => /Cancel/.test(b.textContent))?.click()
    await until(() => !$('[data-guide="task-sheet"]'))

    /* ---------------- the executor: same sheet, read only ---------------- */
    // Back to the grid first: the open project would otherwise stay on screen
    // through the user switch and there would be no cards to click.
    $$('.head-main .btn').find((b) => /All projects/.test(b.textContent))?.click()
    await until(() => Boolean($('.project-grid')))

    await switchTo('u_jiale')
    await until(() => Boolean($('.project-card')))

    // FYP belongs to Jiawen and its tasks belong to Jiale: the executor's case.
    checks.openedAsExecutor = await openProject('FYP 2026')
    if (!checks.openedAsExecutor) throw new Error('the executor could not open the project')

    $('.task-row').click()
    const sheet2 = await until(() => Boolean($('[data-guide="task-sheet"]')))
    checks.sheetOpenedAsExecutor = sheet2
    if (!sheet2) throw new Error('the task sheet did not open for the executor')

    checks.readOnlyNotice = Boolean($('[data-guide="task-readonly"]'))
    checks.executorNameLocked = $('[data-guide="task-name"]').disabled
    checks.executorNoDelete = !$('[data-guide="delete-task"]')
    checks.executorNoSave = !$('[data-guide="save-task"]')
    if (!checks.readOnlyNotice) problems.push('The executor is not told why the sheet is read only')
    if (!checks.executorNameLocked) problems.push('The executor can still edit the task name')
    if (!checks.executorNoDelete) problems.push('The executor still has a Delete control')
    if (!checks.executorNoSave) problems.push('The executor still has a Save control')

    /* ---------------- the executor proposes, the organizer decides ---------------- */
    $('[data-guide="request-change"]').click()
    await wait(300)
    checks.proposalUnlocked = !$('[data-guide="task-name"]').disabled
    if (!checks.proposalUnlocked) problems.push('Requesting a change did not unlock the fields')

    const proposed = `${$('[data-guide="task-name"]').value} (via request)`
    setValue($('[data-guide="task-name"]'), proposed)
    await wait(200)
    // The per-field Save still gates the edit, proposal or not.
    $('[data-guide="save-field-name"]').click()
    await wait(250)
    $('[data-guide="submit-request"]').click()
    await until(() => !$('[data-guide="task-sheet"]'))
    await wait(300)

    const afterSend = JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')
    const request = (afterSend.requests ?? [])[0]
    checks.requestStored = Boolean(request) && request.status === 'pending'
    checks.requestHasPatch = Boolean(request?.patch?.name)
    if (!checks.requestStored) problems.push('Sending the request stored nothing')
    if (!checks.requestHasPatch) problems.push('The request did not record the proposed name')

    const taskAtSend = (afterSend.projects ?? [])
      .flatMap((p) => p.tasks)
      .find((t) => t.id === request?.taskId)
    checks.taskUntouched = !String(taskAtSend?.name ?? '').includes('(via request)')
    if (!checks.taskUntouched) problems.push('The task changed before the request was approved')

    /* ---------------- the requester sees it, but cannot decide it ---------------- */
    $('[data-guide="nav-team"]').click()
    await until(() => Boolean($('[data-guide="choose-project"]')))
    setValue($('[data-guide="choose-project"]'), request.projectId)
    await wait(500)

    checks.executorSeesRequest = Boolean($('[data-guide="change-requests"]'))
    checks.executorNoApprove = !$('[data-guide="approve-request"]')
    if (!checks.executorSeesRequest) problems.push('The requester cannot see their own request')
    if (!checks.executorNoApprove) problems.push('The requester was offered the approve button')

    /* ---------------- the organizer approves it ---------------- */
    await switchTo('u_jiawen')
    await wait(400)
    setValue($('[data-guide="choose-project"]'), request.projectId)
    await wait(500)

    checks.requestPanelShown = Boolean($('[data-guide="change-requests"]'))
    if (!checks.requestPanelShown) problems.push('The organizer is not shown the pending request')

    /* The organizer must see old vs new before deciding, not bare buttons. */
    const diffName = $('[data-guide="diff-name"]')
    checks.diffShown = Boolean(diffName)
    checks.diffOld = diffName?.querySelector('.diff-old')?.textContent ?? ''
    checks.diffNew = diffName?.querySelector('.diff-new')?.textContent ?? ''
    checks.diffCarriesBoth = checks.diffNew.includes('(via request)')
      && checks.diffOld.length > 0 && !checks.diffOld.includes('(via request)')
    if (!checks.diffShown) problems.push('The request row shows no before/after diff')
    if (!checks.diffCarriesBoth) problems.push('The diff does not carry the old and the proposed value')

    $('[data-guide="approve-request"]')?.click()
    await wait(500)

    const afterApprove = JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')
    const taskAfter = (afterApprove.projects ?? [])
      .flatMap((p) => p.tasks)
      .find((t) => t.id === request?.taskId)
    checks.approvedApplied = String(taskAfter?.name ?? '').includes('(via request)')
    checks.requestMarkedApproved = (afterApprove.requests ?? [])[0]?.status === 'approved'
    if (!checks.approvedApplied) problems.push('Approving did not change the task')
    if (!checks.requestMarkedApproved) problems.push('The request was not marked as approved')

    // Put the demo back on its usual signed-in person.
    await switchTo('u_jiawen')

    return JSON.stringify({ checks, problems }, null, 2)
  } catch (err) {
    problems.push(`script error: ${String(err && err.message ? err.message : err)}`)
    return JSON.stringify({ checks, problems }, null, 2)
  }
})()
