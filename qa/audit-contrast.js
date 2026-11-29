/*
 * Contrast + touch-target audit, measured from the rendered page.
 *
 * Pairs are taken from the live DOM: the text colour of each leaf element and the
 * first opaque background behind it. Ratios follow WCAG 2.x (relative luminance),
 * with the 3:1 threshold for large text (>=24px, or >=18.66px bold).
 */
(() => {
  const srgb = (c) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  }
  const lum = ([r, g, b]) => 0.2126 * srgb(r) + 0.7152 * srgb(g) + 0.0722 * srgb(b)
  const parse = (s) => {
    const m = s.match(/rgba?\(([^)]+)\)/)
    if (!m) return null
    const p = m[1].split(',').map((x) => parseFloat(x))
    return { rgb: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }
  }
  const ratio = (fg, bg) => {
    const a = lum(fg)
    const b = lum(bg)
    return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100
  }
  /* Walk ancestors until an opaque background is found; composite any translucent
     layers on the way up so a chip on a tinted card is measured against what the
     eye actually sees. */
  const bgOf = (el) => {
    const stack = []
    let node = el
    while (node && node !== document.documentElement) {
      const c = parse(getComputedStyle(node).backgroundColor)
      if (c && c.a > 0) {
        stack.push(c)
        if (c.a >= 1) break
      }
      node = node.parentElement
    }
    let out = [255, 255, 255]
    for (let i = stack.length - 1; i >= 0; i -= 1) {
      const { rgb, a } = stack[i]
      out = out.map((v, k) => v * (1 - a) + rgb[k] * a)
    }
    return out
  }

  const results = []
  const seen = new Set()
  for (const el of document.querySelectorAll('body *')) {
    const text = [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent.trim())
      .join(' ')
      .trim()
    if (!text) continue
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) continue
    const r = el.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) continue
    const fg = parse(cs.color)
    if (!fg) continue
    const bg = bgOf(el)
    const flat = fg.rgb.map((v, k) => v * fg.a + bg[k] * (1 - fg.a))
    const size = parseFloat(cs.fontSize)
    const weight = parseInt(cs.fontWeight, 10) || 400
    const large = size >= 24 || (size >= 18.66 && weight >= 700)
    const need = large ? 3 : 4.5
    const got = ratio(flat, bg)
    if (got >= need) continue
    const key = `${el.className}|${cs.color}|${Math.round(size)}`
    if (seen.has(key)) continue
    seen.add(key)
    results.push({
      cls: (el.className || el.tagName).toString().slice(0, 28),
      sample: text.slice(0, 22),
      size: Math.round(size * 10) / 10,
      color: cs.color,
      need,
      got,
    })
  }

  /* Touch targets below the 24px WCAG 2.5.8 floor, with the spacing exception
     evaluated: a 24px circle centred on the target must not overlap another
     target's circle. */
  const small = []
  const targets = [...document.querySelectorAll('button, select, a, input, [role="button"]')].filter(
    (el) => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    },
  )
  for (const el of targets) {
    const r = el.getBoundingClientRect()
    if (r.width >= 24 && r.height >= 24) continue
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    let crowded = false
    for (const other of targets) {
      if (other === el) continue
      const o = other.getBoundingClientRect()
      const d = Math.hypot(o.left + o.width / 2 - cx, o.top + o.height / 2 - cy)
      if (d < 24) crowded = true
    }
    small.push({
      cls: (el.className || el.tagName).toString().slice(0, 24),
      w: Math.round(r.width),
      h: Math.round(r.height * 10) / 10,
      spacingExceptionApplies: !crowded,
    })
  }

  return JSON.stringify(
    {
      failingText: results.sort((a, b) => a.got - b.got),
      smallTargets: small,
    },
    null,
    1,
  )
})()
