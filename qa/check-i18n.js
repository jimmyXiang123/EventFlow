// The bilingual interface: the language control switches every visible label, the
// choice is remembered, and no interpolated object leaks into the page.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const $ = (s) => document.querySelector(s)
  const $$ = (s) => [...document.querySelectorAll(s)]
  const text = () => document.body.innerText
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

  const langButton = () => $('[data-guide="lang"]')
  /**
   * Nav labels, read from the text span rather than the button.
   *
   * The button also holds its icon, so `textContent` is "⌂Home". Reading the span
   * makes the assertion about the word, which is what changes with the language.
   */
  const navLabels = () => $$('.nav-item .nav-text').map((b) => b.textContent.trim())

  const setLang = async (lang) => {
    for (let i = 0; i < 6; i += 1) {
      const isZh = navLabels()[0] === '首页'
      if ((lang === 'zh' && isZh) || (lang === 'en' && !isZh)) break
      langButton()?.click()
      await wait(450)
    }
    await wait(250)
  }

  try {
    await wait(400)
    checks.shipsInEnglish = navLabels()[0]

    /* ---------------- Chinese ---------------- */
    await setLang('zh')
    checks.zh = {
      nav: navLabels(),
      title: $('.head-main h1')?.textContent.trim(),
      hasChinese: /[\u4e00-\u9fff]/.test(text()),
      untranslatedNav: navLabels().filter((l) => /^[A-Za-z ]+$/.test(l)),
    }
    if (checks.zh.nav[0] !== '首页') problems.push(`Chinese nav is wrong: ${checks.zh.nav.join(', ')}`)
    if (checks.zh.untranslatedNav.length > 0) {
      problems.push(`Untranslated nav labels in Chinese: ${checks.zh.untranslatedNav.join(', ')}`)
    }
    if (!checks.zh.hasChinese) problems.push('Chinese mode shows no Chinese text at all')

    /* ---------------- back to English ---------------- */
    await setLang('en')
    checks.en = { nav: navLabels(), title: $('.head-main h1')?.textContent.trim() }
    if (checks.en.nav[0] !== 'Home') problems.push(`English nav is wrong: ${checks.en.nav.join(', ')}`)

    /* ---------------- no interpolated object, no identity label ---------------- */
    // A Bilingual `{ zh, en }` interpolated into a template string renders as
    // "[object Object]". The sidebar now shows only a name: no member switcher and
    // no role text, because a person's role changes from project to project.
    checks.userCard = ($('[data-guide="user-card"]')?.innerText ?? '').replace(/\s+/g, ' ').trim()
    checks.noSwitchControl = !$('.user-switch select') && !$('[data-guide="user-switch"]')
    if (!checks.userCard) problems.push('The signed-in person is not shown')
    if (!checks.noSwitchControl) problems.push('The member switch control is still on screen')
    checks.objectLeak = (text().match(/\[object Object\]/g) ?? []).length
    if (checks.objectLeak > 0) {
      problems.push(`"[object Object]" is visible in the page (account card was: ${checks.userCard})`)
    }
    $('.toast button')?.click()
    await wait(300)

    /* ---------------- the choice is persisted ---------------- */
    await setLang('zh')
    const stored = JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')
    checks.persistedLang = stored.lang
    if (stored.lang !== 'zh') problems.push(`Language choice was not persisted (stored: ${stored.lang})`)

    /* ---------------- statuses translate, stored values do not ---------------- */
    // Only presentation text changes; the stored status stays `in_progress`.
    $$('.nav-item').find((b) => /团队/.test(b.textContent)).click()
    await until(() => Boolean($('[data-guide="team-overview"]')), 5000)
    // The breakdown is collapsed until asked for.
    $('[data-guide="toggle-details"]')?.click()
    await until(() => Boolean($('[data-guide="task-status-list"]')))
    checks.zhStatusLabels = $$('[data-guide="task-status-list"] .badge').map((b) => b.textContent.trim())
    checks.zhHasTranslatedStatus = checks.zhStatusLabels.some((l) =>
      /已完成|进行中|待办|被阻塞|有风险/.test(l),
    )
    if (!checks.zhHasTranslatedStatus) {
      problems.push(`Status labels did not translate: ${checks.zhStatusLabels.join(', ')}`)
    }
    const after = JSON.parse(localStorage.getItem('eventflow.v4') ?? '{}')
    const statuses = [...new Set((after.projects ?? []).flatMap((p) => p.tasks.map((t) => t.status)))]
    checks.storedStatuses = statuses
    if (!statuses.every((s) => /^[a-z_]+$/.test(s))) {
      problems.push('Switching language changed the stored status values')
    }

    await setLang('en')
    return JSON.stringify({ checks, problems }, null, 2)
  } catch (err) {
    problems.push(`script error: ${String(err && err.message ? err.message : err)}`)
    return JSON.stringify({ checks, problems }, null, 2)
  }
})()
