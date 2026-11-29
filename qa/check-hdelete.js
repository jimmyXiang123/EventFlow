// History delete: creator-only button, inline confirmation, list refresh.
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
    const stored = () => JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')
    await wait(900)
    checks.signedIn = Boolean($('.app'))

    /* rows: Jiawen created FYP/FMP/Intern/Dissertation; Nayun created Lab */
    const rowOf = (name) => $$('#history-root [data-row], tbody tr').find((tr) => tr.textContent.includes(name))
    $('[data-guide="nav-history"]')?.click()
    const onHistory = await until(() => Boolean($('[data-guide="history-table"]')))
    checks.historyPage = onHistory

    const mine = $$('tbody tr').find((tr) => tr.textContent.includes('Dissertation Reading Plan'))
    const theirs = $$('tbody tr').find((tr) => tr.textContent.includes('Lab Safety Induction'))
    checks.creatorRow = Boolean(mine)
    checks.otherRow = Boolean(theirs)

    /* the creator sees exactly one trash button in their own rows */
    checks.creatorHasDelete = Boolean(mine?.querySelector('[data-guide="history-delete"]'))
    checks.creatorDeleteLabel =
      mine?.querySelector('[data-guide="history-delete"]')?.getAttribute('aria-label') ?? null

    /* a row the user did not create carries no control at all */
    checks.otherHasDelete = Boolean(theirs?.querySelector('[data-guide="history-delete"]'))
    checks.otherHasConfirm = Boolean(theirs?.querySelector('[data-guide^="history-delete-confirm"]'))

    /* cancel path: ask, refuse, the row stays and storage is untouched */
    const before = JSON.stringify(stored())
    mine.querySelector('[data-guide="history-delete"]').click()
    checks.confirmAppears = await until(() => Boolean($('[data-guide="history-delete-yes"]')))
    checks.confirmMentionsTasks = /\d/.test(
      $('[data-guide^="history-delete-confirm-"] .danger-note')?.textContent ?? '',
    )
    $('[data-guide="history-delete-no"]').click()
    await wait(250)
    checks.cancelRemovesPrompt = !$('[data-guide="history-delete-yes"]')
    checks.cancelKeepsRow = Boolean(
      $$('tbody tr').find((tr) => tr.textContent.includes('Dissertation Reading Plan')),
    )
    checks.cancelKeepsStorage = JSON.stringify(stored()) === before

    /* confirm path: the row disappears and persistence follows */
    const rowCountBefore = $$('tbody tr').length
    $$('tbody tr')
      .find((tr) => tr.textContent.includes('Dissertation Reading Plan'))
      ?.querySelector('[data-guide="history-delete"]')
      ?.click()
    await until(() => Boolean($('[data-guide="history-delete-yes"]')))
    $('[data-guide="history-delete-yes"]').click()
    checks.rowRemoved = await until(
      () => !$$('tbody tr').find((tr) => tr.textContent.includes('Dissertation Reading Plan')),
    )
    checks.listCountDrops = $$('tbody tr').length === rowCountBefore - 1
    await wait(350)
    const after = stored()
    checks.storageDropped = !(after.projects ?? []).some((p) => p.name === 'Dissertation Reading Plan')
    checks.toastFired = Boolean($('.toast'))
    checks.toastSaysDeleted = /Deleted/.test($('.toast')?.textContent ?? '')

    /* the deleted project also leaves the team picker and recent cards */
    checks.goneFromRecent = !($('[data-guide="history-recent"]')?.textContent ?? '').includes('Dissertation')

    checks.problems = problems
    checks.ok = problems.length === 0
    return JSON.stringify(checks, null, 2)
  }
})()
