/*
 * Optical-alignment audit.
 *
 * Measures the rendered page instead of guessing from a screenshot: control
 * heights, the inner gutter of every card, how far each child of a row sits from
 * the row's vertical centre, and which spacing values are in use at all.
 *
 *   node qa/cdp.mjs "http://localhost:5199/?page=home" --file qa/audit-optical.js
 */
(() => {
  const box = (el) => el.getBoundingClientRect()
  const r1 = (n) => Math.round(n * 10) / 10

  /** Tally helper: value -> count. */
  const tally = (arr) => {
    const out = {}
    for (const v of arr) out[v] = (out[v] || 0) + 1
    return Object.fromEntries(
      Object.entries(out).sort((a, b) => b[1] - a[1]),
    )
  }

  /* ---- 1. every spacing value in use, to see whether there is a scale ---- */
  const space = []
  for (const el of document.querySelectorAll('*')) {
    const cs = getComputedStyle(el)
    for (const prop of ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft']) {
      const v = cs[prop]
      if (v && v !== '0px') space.push(prop.replace('padding', '').toLowerCase()[0] + v.replace('px', ''))
    }
  }

  /* ---- 2. control heights: same component, same height? ---- */
  const HEIGHT_SELECTORS = [
    '.btn',
    '.chip',
    '.badge',
    '.badge.tiny',
    '.status-select',
    '.icon-btn',
    '.nav-item',
    '.tab',
    '.tabs',
    '.search',
    '.avatar',
    '.flow-step',
    '.dep-chip',
  ]
  const heights = {}
  for (const sel of HEIGHT_SELECTORS) {
    const els = [...document.querySelectorAll(sel)]
    if (!els.length) continue
    heights[sel] = tally(els.map((el) => r1(box(el).height)))
  }

  /* ---- 3. row children should share one vertical centre ---- */
  const ROW_SELECTORS = ['.tl-row', '.mini-row', '.side-project', '.task-row', '.status-row', '.chain-row', '.plan-row', '.step-line', '.reuse-row', '.suggest-card', '.workload-list > li']
  const rowCentres = {}
  for (const sel of ROW_SELECTORS) {
    const rows = [...document.querySelectorAll(sel)].slice(0, 12)
    if (!rows.length) continue
    const deviations = []
    for (const row of rows) {
      const kids = [...row.children].filter((k) => box(k).height > 0)
      if (kids.length < 2) continue
      let minC = Infinity
      let maxC = -Infinity
      for (const k of kids) {
        const b = box(k)
        const c = b.top + b.height / 2
        minC = Math.min(minC, c)
        maxC = Math.max(maxC, c)
      }
      deviations.push(r1(maxC - minC))
    }
    if (deviations.length) {
      rowCentres[sel] = { worstDeviation: Math.max(...deviations), deviations }
    }
  }

  /* ---- 4. inner gutter of every card: head vs body vs footer ---- */
  const gutters = []
  for (const card of document.querySelectorAll('.card, .project-card, .rail-card')) {
    const cb = box(card)
    const lefts = {}
    const pick = (sel) => {
      const el = card.querySelector(sel)
      if (!el) return
      lefts[sel] = r1(box(el).left - cb.left)
    }
    pick('.card-head')
    pick('.card-head h2')
    pick('.mini-row')
    pick('.tl-open')
    pick('.task-row')
    pick('.status-row')
    pick('.chain-row')
    pick('.empty')
    const pad = getComputedStyle(card).paddingLeft
    gutters.push({ cls: card.className.split(' ')[0], pad, ...lefts })
  }

  /* ---- 5. stat cells: value / label rhythm ---- */
  const stats = []
  for (const cell of document.querySelectorAll('.summary-strip > div, .rail-stats > div, .stat')) {
    const kids = [...cell.children]
    if (kids.length < 2) continue
    const a = box(kids[0])
    const b = box(kids[1])
    stats.push({
      cls: cell.parentElement.className,
      valueH: r1(a.height),
      labelH: r1(b.height),
      gap: r1(b.top - a.bottom),
    })
  }

  /* ---- 6. clipped content (text wider than its box) ---- */
  const clipped = []
  for (const el of document.querySelectorAll('button, .chip, .btn, .badge, .tab, .nav-item')) {
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') {
      clipped.push({ cls: el.className, text: (el.textContent || '').slice(0, 18), sw: el.scrollWidth, cw: el.clientWidth })
    }
  }

  /* ---- 7. icon columns: does the text after an icon start at one x? ---- */
  const iconRows = {}
  for (const sel of ['.nav-item', '.side-project', '.flow-step']) {
    const els = [...document.querySelectorAll(sel)]
    if (!els.length) continue
    const xs = new Set()
    for (const el of els) {
      const icon = el.querySelector('.nav-icon, .side-dot, .flow-index')
      const label = el.querySelector('.nav-text, .side-project-name, .flow-index + *')
      if (!icon || !label) continue
      xs.add(r1(box(label).left - box(icon).right))
    }
    iconRows[sel] = [...xs].sort((a, b) => a - b)
  }

  return JSON.stringify(
    {
      page: location.search || '/',
      viewport: [innerWidth, innerHeight],
      paddingScale: tally(space),
      heights,
      rowCentres,
      gutters,
      stats,
      clipped,
      iconGaps: iconRows,
    },
    null,
    1,
  )
})()
