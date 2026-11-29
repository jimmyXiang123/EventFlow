// The briefing flow: wizard step A (merge + save + download) and the team
// dialog B (download only, never writes). Runs against the local build.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const $ = (s) => document.querySelector(s)
  const $$ = (s) => [...document.querySelectorAll(s)]
  const problems = []
  const checks = {}
  try {
    return await main()
  } catch (e) {
    problems.push('script error: ' + String(e && e.message ? e.message : e))
    return JSON.stringify({ checks, problems })
  }

  async function main() {

  const until = async (fn, ms = 6000) => {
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

  /* capture the object URL the app builds for the .doc file */
  let lastBlobText = ''
  const origCreate = URL.createObjectURL.bind(URL)
  URL.createObjectURL = (blob) => {
    blob.text().then((t) => { lastBlobText = t }).catch(() => {})
    return origCreate(blob)
  }
  const downloadNames = []
  const origClick = HTMLAnchorElement.prototype.click
  HTMLAnchorElement.prototype.click = function () {
    if (this.download) downloadNames.push(this.download)
    return origClick.apply(this, arguments)
  }

  await wait(900)

  /* ---------------- entry A: the wizard's brief step ---------------- */
  $('[data-guide="nav-home"]')?.click()
  await until(() => Boolean($('[data-guide="create-task"]')))
  $('[data-guide="create-task"]').click()
  await until(() => Boolean($('[data-guide="requirement-input"]')))
  setValue(
    $('[data-guide="requirement-input"]'),
    'Deliver the course poster by Friday. Print the final version after the tutor approves the file.',
  )
  $('[data-guide="understand-requirements"]').click()
  await until(() => Boolean($('[data-guide="generate-plan"]')))
  $('[data-guide="generate-plan"]').click()
  await until(() => Boolean($('[data-guide="go-to-confirm"]')))
  $('[data-guide="go-to-confirm"]').click()
  const hasBoth = await until(() => Boolean($('[data-guide="save-with-brief"]') && $('[data-guide="save-plan"]')))
  checks.confirmTwoButtons = hasBoth

  $('[data-guide="save-with-brief"]').click()
  const panel = await until(() => Boolean($('[data-guide="brief-panel"]')))
  checks.briefPanelShown = panel
  const previewBefore = $('[data-guide="brief-preview"]')?.textContent ?? ''
  checks.previewHasOwner = /owner:/i.test(previewBefore)

  /* the first task's owner select drives the preview text live */
  const firstRow = $$('[data-guide^="brief-owner-"]')[0]
  checks.ownerOptions = firstRow ? firstRow.options.length : 0
  const targetOwner = firstRow && firstRow.options[1] ? firstRow.options[1].value : null
  if (firstRow && targetOwner) {
    setValue(firstRow, targetOwner)
    await wait(300)
  }
  const previewAfter = $('[data-guide="brief-preview"]')?.textContent ?? ''
  checks.previewFollowsOwner = targetOwner !== null && previewAfter !== previewBefore
  const ownerLabel = firstRow && firstRow.options[1] ? firstRow.options[1].textContent.trim() : ''
  checks.previewNamesChosenOwner = previewAfter.includes(ownerLabel)

  /* tone switch restructures the preview */
  $('[data-guide="brief-tone-natural"]').click()
  await wait(250)
  const naturalParas = $$('[data-guide="brief-preview"] p').length
  checks.naturalOneParagraph = naturalParas === 1
  $('[data-guide="brief-tone-formal"]').click()
  await wait(250)

  /* confirm: the file arrives and the saved data carries the new owner */
  const projectsBefore = (stored().projects ?? []).length
  $('[data-guide="brief-confirm"]').click()
  const closed = await until(() => !$('[data-guide="brief-panel"]'), 4000)
  checks.dialogClosedAfterConfirm = closed
  await wait(300)
  checks.downloadFired = downloadNames.length === 1
  checks.downloadNameDoc = /\.doc$/.test(downloadNames[0] ?? '')
  await wait(300)
  checks.blobIsWord = lastBlobText.includes('schemas-microsoft-com:office:word')
  checks.blobHasOwner = ownerLabel.length > 0 && lastBlobText.includes(ownerLabel)

  const afterSave = stored()
  const savedTasks = (afterSave.projects ?? []).flatMap((p) => p.tasks)
  checks.mergedIntoStorage = targetOwner !== null && savedTasks.some((t) => t.ownerId === targetOwner)
  checks.oneProjectCreated = (afterSave.projects ?? []).length === projectsBefore + 1

  /* back button returns to confirm with the plan still there */
  /* saving navigates to the new project, so walk home before opening again */
  $('[data-guide="nav-home"]')?.click()
  await until(() => Boolean($('[data-guide="create-task"]')), 4000)
  $('[data-guide="create-task"]').click()
  await until(() => Boolean($('[data-guide="requirement-input"]')))
  setValue(
    $('[data-guide="requirement-input"]'),
    'Deliver the course poster by Friday. Print the final version after the tutor approves the file.',
  )
  $('[data-guide="understand-requirements"]').click()
  await until(() => Boolean($('[data-guide="generate-plan"]')))
  $('[data-guide="generate-plan"]').click()
  await until(() => Boolean($('[data-guide="go-to-confirm"]')))
  $('[data-guide="go-to-confirm"]').click()
  await until(() => Boolean($('[data-guide="save-with-brief"]')))
  $('[data-guide="save-with-brief"]').click()
  await until(() => Boolean($('[data-guide="brief-panel"]')))
  $('[data-guide="brief-back"]').click()
  checks.backKeepsPlan = await until(() => Boolean($('[data-guide="save-plan"]') && !$('[data-guide="brief-panel"]')))
  $('[data-guide="cancel-flow"]')?.click()
  await wait(250)

  /* ---------------- entry B: the team dialog, read-only over the data ---- */
  $('[data-guide="nav-team"]')?.click()
  await until(() => Boolean($('[data-guide="brief-entry"]')))
  const beforeB = JSON.stringify(stored().projects)
  $('[data-guide="brief-entry"]').click()
  checks.dialogBOpens = await until(() => Boolean($('[data-guide="brief-dialog"] [data-guide="brief-panel"]')))
  const bPreview = $('[data-guide="brief-dialog"] [data-guide="brief-preview"]')?.textContent ?? ''
  checks.dialogBPreview = bPreview.length > 20

  /* editing a field changes the preview but no request goes to storage */
  const bFirst = $('[data-guide="brief-dialog"] [data-guide^="brief-owner-"]')
  if (bFirst && bFirst.options[1]) {
    setValue(bFirst, bFirst.options[1].value)
    await wait(250)
  }
  const bPreview2 = $('[data-guide="brief-dialog"] [data-guide="brief-preview"]')?.textContent ?? ''
  checks.dialogBPreviewLive = bPreview2 !== bPreview

  const downloadsBefore = downloadNames.length
  $('[data-guide="brief-dialog"] [data-guide="brief-confirm"]').click()
  checks.dialogBCloses = await until(() => !$('[data-guide="brief-dialog"]'), 4000)
  checks.dialogBDownloaded = downloadNames.length === downloadsBefore + 1
  await wait(300)
  checks.dialogBNoWrite = JSON.stringify(stored().projects) === beforeB

  checks.problems = problems
  checks.ok = problems.length === 0
  return JSON.stringify(checks, null, 2)
  }
})()
