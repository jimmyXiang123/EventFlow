/*
 * Second pass: the left edge of actual text, not of the row box.
 *
 * A row that starts at the card's border and pads its own content 14px looks
 * aligned to the DOM and 2px crooked on screen. This measures the text.
 */
(() => {
  const L = (el) => Math.round(el.getBoundingClientRect().left * 10) / 10
  const out = []

  for (const card of document.querySelectorAll('.card, .project-card')) {
    const head = card.querySelector('.card-head h2')
    const row =
      card.querySelector('.mini-name, .tl-time, .status-name, .bar-name, .workload-name, .chain-name, .task-name, .step-name, .empty, td a, td button.link')
    const title = card.querySelector('.card-head h2, .project-name')
    if (!head && !row) continue
    out.push({
      card: (card.dataset.guide || card.className).slice(0, 24),
      headX: head ? L(head) : null,
      firstRowX: row ? L(row) : null,
      drift: head && row ? Math.round((L(row) - L(head)) * 10) / 10 : null,
    })
  }

  /* Text baselines inside one row should sit on one line: compare the top of the
     first text line of each child. */
  const rows = []
  for (const sel of ['.tl-row', '.mini-row', '.status-row', '.side-project', '.workload-list > li', '.chain-row', '.project-card header']) {
    const els = [...document.querySelectorAll(sel)].slice(0, 3)
    for (const row of els) {
      const kids = [...row.children].filter((k) => k.getBoundingClientRect().height > 0)
      if (kids.length < 2) continue
      const cs = kids.map((k) => {
        const style = getComputedStyle(k)
        return Math.round(parseFloat(style.fontSize) * 10) / 10
      })
      const heights = kids.map((k) => Math.round(k.getBoundingClientRect().height * 10) / 10)
      rows.push({ sel, fontSizes: cs, heights })
      break
    }
  }

  return JSON.stringify({ textColumns: out, sampleRows: rows }, null, 1)
})()
