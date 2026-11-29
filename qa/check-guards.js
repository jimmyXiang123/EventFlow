// Error prevention: the dependency cycle guard in the task sheet, and the
// persistent banner shown when the browser refuses to save.
//
// Both are cases where an earlier version either refused silently or failed
// silently. A guard that only rejects *after* the click reads as a bug, so the
// option must be disabled and explain itself; a failed write must not be swallowed.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const $ = (s) => document.querySelector(s)
  const $$ = (s) => [...document.querySelectorAll(s)]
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

  const closeSheet = async () => {
    const cancel = $$('[data-guide="task-sheet"] .dialog-foot .btn').find((b) =>
      /Cancel/.test(b.textContent),
    )
    cancel?.click()
    await until(() => !$('[data-guide="task-sheet"]'), 2500)
  }

  try {
    await wait(400)

    /* ---------------- open a task that has dependants ---------------- */
    // Only a task in the middle of a chain has a refused option: its own successor
    // would close a loop. So the map is walked until one is found.
    let found = false
    for (const node of $$('.node')) {
      node.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
      const opened = await until(() => Boolean($('[data-guide="task-sheet"]')), 2500)
      if (!opened) continue
      if ($('.dep-option.unavailable')) {
        found = true
        checks.openedTask = $('[data-guide="task-name"]')?.value
        break
      }
      await closeSheet()
    }

    checks.cyclePreventionFound = found
    if (!found) {
      problems.push('No task offered a disabled dependency option, so the guard is not observable')
    } else {
      const disabled = $$('.dep-option.unavailable input[type=checkbox]')
      checks.disabledOptions = disabled.length
      if (disabled.length === 0) {
        problems.push('The banner appeared but no option was actually disabled')
      } else {
        // The reason must be reachable on the option itself.
        const withoutReason = disabled.filter(
          (i) => !i.closest('.dep-option')?.getAttribute('title'),
        )
        checks.disabledWithoutReason = withoutReason.length
        if (withoutReason.length > 0) {
          problems.push(`${withoutReason.length} disabled option(s) give no reason`)
        }

        // A disabled checkbox cannot be ticked: that is the prevention working.
        const was = disabled[0].checked
        disabled[0].click()
        await wait(250)
        checks.disabledStaysUnticked = disabled[0].checked === was && was === false
        if (!checks.disabledStaysUnticked) {
          problems.push('A disabled dependency option could still be ticked')
        }
      }

      checks.cycleBannerShown = Boolean($('[data-guide="cycle-prevention"]'))
      if (!checks.cycleBannerShown) {
        problems.push('No explanation above the list says why options are greyed out')
      }

      await closeSheet()
    }

    /* ---------------- a refused save raises a persistent banner ---------------- */
    // The write is made to fail for real; the condition cannot be triggered from
    // the interface, so patching setItem is the only honest way to reach this path.
    const realSetItem = Storage.prototype.setItem
    Storage.prototype.setItem = function () {
      throw new DOMException('QuotaExceededError', 'QuotaExceededError')
    }
    try {
      // Any mutation goes through commit(), so a status change is enough.
      const statusSelect = $('[data-guide="my-task"] select')
      if (!statusSelect) {
        problems.push('Could not find a status control to mutate')
      } else {
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(
          statusSelect,
          'in_progress',
        )
        statusSelect.dispatchEvent(new Event('change', { bubbles: true }))
      }

      const bannerShown = await until(() => Boolean($('[data-guide="guard-storage"]')), 5000)
      checks.storageBannerShown = bannerShown
      if (!bannerShown) {
        problems.push('A refused localStorage write did not raise the storage banner')
      } else {
        const head = $('[data-guide="guard-storage"]').innerText
        checks.storageBannerText = head.slice(0, 120)
        if (!/not being saved/i.test(head)) {
          problems.push('The banner does not say that changes are not being saved')
        }
        if (!/Private browsing|full disk|blocked site data/i.test(head)) {
          problems.push('The banner offers no remedy')
        }
      }

      // It must survive navigation, unlike a toast that disappears.
      $$('.nav-item').find((b) => /History/.test(b.textContent)).click()
      await wait(1200)
      checks.bannerPersists = Boolean($('[data-guide="guard-storage"]'))
      if (!checks.bannerPersists) {
        problems.push('The storage banner did not persist, so it behaves like a toast')
      }
    } finally {
      Storage.prototype.setItem = realSetItem
    }

    return JSON.stringify({ checks, problems }, null, 2)
  } catch (err) {
    problems.push(`script error: ${String(err && err.message ? err.message : err)}`)
    return JSON.stringify({ checks, problems }, null, 2)
  }
})()
