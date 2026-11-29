/** Six interaction effects; all springs use the literal stiffness/damping values. */

import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/projectStore'
import { useT } from '../i18n/useT'
import { animateSpring, SpringValue } from '../lib/spring'

const PRESS = { stiffness: 260, damping: 12, durationMs: 700 }
const SWITCH = { stiffness: 200, damping: 14, durationMs: 700 }
const LIKE = { stiffness: 300, damping: 10, durationMs: 700 }
const CHECK = { stiffness: 260, damping: 18, durationMs: 520 }
const MAGNET = { stiffness: 150, damping: 15 }

const isButton = (target: EventTarget | null): HTMLElement | null => {
  const el = target instanceof Element ? target.closest('.btn, .elastic-switch, .like-btn') : null
  if (!(el instanceof HTMLElement)) return null
  return (el as HTMLButtonElement).disabled ? null : el
}

/** Press bounce, coordinate ripple, checkbox tick and magnetic pull. */
export function useGlobalInteractions(): void {
  useEffect(() => {
    const pressed = new Set<HTMLElement>()
    const pressAnims = new WeakMap<HTMLElement, Animation>()
    const magnets = new Map<HTMLElement, { x: SpringValue; y: SpringValue }>()
    let raf = 0

    const release = () => {
      pressed.forEach((el) => {
        el.classList.remove('is-pressed')
        el.getAnimations().forEach((a) => a.cancel())
        animateSpring(el, 0.94, 1, PRESS, (v) => ({ transform: `scale(${v})` }))
      })
      pressed.clear()
    }

    const onDown = (e: PointerEvent) => {
      const el = isButton(e.target)
      if (!el) return
      pressed.add(el)
      el.classList.add('is-pressed')
      pressAnims.get(el)?.cancel()
      pressAnims.set(
        el,
        el.animate(
          [{ transform: 'scale(1)' }, { transform: 'scale(0.94)' }],
          { duration: 90, easing: 'ease-out', fill: 'forwards' },
        ),
      )
    }

    const onClick = (e: MouseEvent) => {
      const el = isButton(e.target)
      if (!el || e.detail === 0) return
      const rect = el.getBoundingClientRect()
      const size = el.offsetWidth * 2.4
      const ripple = document.createElement('span')
      ripple.className = 'btn-ripple'
      ripple.style.width = `${size}px`
      ripple.style.height = `${size}px`
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`
      el.appendChild(ripple)
      ripple.animate(
        [
          { transform: 'scale(0)', opacity: 0.28 },
          { transform: 'scale(1)', opacity: 0 },
        ],
        { duration: 450, easing: 'ease-out' },
      )
      window.setTimeout(() => ripple.remove(), 470)
    }

    const onChange = (e: Event) => {
      const input = e.target
      if (!(input instanceof HTMLInputElement) || input.type !== 'checkbox' || !input.checked) return
      animateSpring(input, 0.8, 1, CHECK, (v) => ({ transform: `scale(${v})` }))
    }

    const tick = () => {
      let moving = false
      magnets.forEach((spring, el) => {
        const movingX = spring.x.step(1 / 60)
        const movingY = spring.y.step(1 / 60)
        el.style.translate = `${spring.x.value.toFixed(2)}px ${spring.y.value.toFixed(2)}px`
        if (movingX || movingY) moving = true
      })
      raf = moving ? requestAnimationFrame(tick) : 0
    }

    const onMove = (e: PointerEvent) => {
      document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
        let spring = magnets.get(el)
        if (!spring) {
          spring = { x: new SpringValue(0, MAGNET), y: new SpringValue(0, MAGNET) }
          magnets.set(el, spring)
        }
        const rect = el.getBoundingClientRect()
        const dx = e.clientX - (rect.left + rect.width / 2)
        const dy = e.clientY - (rect.top + rect.height / 2)
        const inside = Math.hypot(dx, dy) < 120
        spring.x.setTarget(inside ? dx * 0.35 : 0)
        spring.y.setTarget(inside ? dy * 0.35 : 0)
      })
      if (!raf) raf = requestAnimationFrame(tick)
    }

    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('pointerup', release, true)
    document.addEventListener('pointercancel', release, true)
    document.addEventListener('click', onClick, true)
    document.addEventListener('change', onChange, true)
    document.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('pointerup', release, true)
      document.removeEventListener('pointercancel', release, true)
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('change', onChange, true)
      document.removeEventListener('pointermove', onMove)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])
}

/** Language switch with a stretching thumb and a 280ms green transition. */
export function ElasticSwitch() {
  const lang = useStore((s) => s.lang)
  const setLang = useStore((s) => s.setLang)
  const { t } = useT()
  const thumb = useRef<HTMLSpanElement>(null)
  const timer = useRef(0)
  const on = lang === 'zh'

  const toggle = () => {
    window.clearTimeout(timer.current)
    const el = thumb.current
    if (el) {
      el.getAnimations().forEach((a) => a.cancel())
      el.style.transform = 'scaleX(1.35)'
    }
    setLang(on ? 'en' : 'zh')
    if (!el) return
    timer.current = window.setTimeout(() => {
      el.style.transform = ''
      animateSpring(el, 1.35, 1, SWITCH, (v) => ({ transform: `scaleX(${v})` }))
    }, 280)
  }

  return (
    <button
      className={`elastic-switch btn xs${on ? ' on' : ''}`}
      role="switch"
      aria-checked={on}
      onClick={toggle}
      title={t('lang.title')}
      data-guide="lang"
    >
      <span className="elastic-switch-track" aria-hidden="true">
        <span className="elastic-switch-thumb" ref={thumb} />
      </span>
      <span>{t('lang.switch')}</span>
    </button>
  )
}

/** Heart burst with eight particles and a rolling +1 counter. */
export function LikeButton() {
  const { t } = useT()
  const [count, setCount] = useState(12)
  const heart = useRef<HTMLSpanElement>(null)
  const burst = useRef<HTMLSpanElement>(null)

  const like = () => {
    setCount((c) => c + 1)
    const h = heart.current
    if (h) {
      h.getAnimations().forEach((a) => a.cancel())
      h.style.transform = 'scale(1.3)'
      animateSpring(h, 1.3, 1, LIKE, (v) => ({ transform: `scale(${v})` }))
    }
    const box = burst.current
    if (!box) return
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2
      const dot = document.createElement('span')
      dot.className = 'like-particle'
      box.appendChild(dot)
      dot.animate(
        [
          { transform: 'translate(0, 0) scale(1)', opacity: 0.9 },
          {
            transform: `translate(${Math.cos(angle) * 26}px, ${Math.sin(angle) * 26}px) scale(0)`,
            opacity: 0,
          },
        ],
        { duration: 600, easing: 'ease-out' },
      )
      window.setTimeout(() => dot.remove(), 620)
    }
  }

  return (
    <div className="plan-feedback">
      <span className="muted small">{t('feedback.like')}</span>
      <button className="like-btn" onClick={like} aria-label={t('feedback.like')} data-guide="like-button">
        <span className="like-icon" ref={burst}>
          <span className="like-heart" ref={heart}>
            ♥
          </span>
        </span>
        <span className="like-count">
          <span className="like-count-value" key={count}>
            {count}
          </span>
        </span>
      </button>
    </div>
  )
}
