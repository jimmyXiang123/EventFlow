/* Shared UI primitives. */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { TaskStatus } from '../domain/types'
import { isRealIsoDate } from '../lib/sourceAnalyser'
import { useT } from '../i18n/useT'
import { Icon } from './Icon'
import type { IconName } from './Icon'

/* Six person tones, read from the palette rather than hard-coded here. */
const AVATAR_TONES = [
  'var(--avatar-1)',
  'var(--avatar-2)',
  'var(--avatar-3)',
  'var(--avatar-4)',
  'var(--avatar-5)',
  'var(--avatar-6)',
]

export function avatarTone(id: string): string {
  let hash = 0
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) % 997
  return AVATAR_TONES[hash % AVATAR_TONES.length]
}

export function Avatar({
  initials,
  id,
  size = 22,
  title,
}: {
  initials: string
  id: string
  size?: number
  title?: string
}) {
  return (
    <span
      className="avatar"
      title={title}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.44),
        background: avatarTone(id),
      }}
    >
      {initials}
    </span>
  )
}

const STATUS_TONE: Record<TaskStatus, string> = {
  todo: 'neutral',
  in_progress: 'accent',
  at_risk: 'warn',
  blocked: 'danger',
  done: 'ok',
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  const { tStatus } = useT()
  return <span className={`badge ${STATUS_TONE[status]}`}>{tStatus(status)}</span>
}

export function StatusSelect({
  value,
  onChange,
  disabled,
}: {
  value: TaskStatus
  onChange: (s: TaskStatus) => void
  disabled?: boolean
}) {
  const { t, tStatus } = useT()
  const options: TaskStatus[] = ['todo', 'in_progress', 'at_risk', 'blocked', 'done']
  return (
    <select
      className={`status-select st-${value}`}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as TaskStatus)}
      aria-label={t('task.status')}
    >
      {options.map((s) => (
        <option key={s} value={s}>
          {tStatus(s)}
        </option>
      ))}
    </select>
  )
}

const ALERT_ICON: Record<'warn' | 'danger' | 'info' | 'ok', IconName> = {
  danger: 'octagon',
  warn: 'alert',
  ok: 'check',
  info: 'info',
}

export function Alert({
  tone = 'warn',
  title,
  children,
  fix,
  fixLabel,
  onDismiss,
  guide,
}: {
  tone?: 'warn' | 'danger' | 'info' | 'ok'
  title: string
  children?: ReactNode
  fix?: ReactNode
  fixLabel?: string
  onDismiss?: () => void
  guide?: string
}) {
  const { t } = useT()
  return (
    <div
      className={`alert alert-${tone}`}
      role={tone === 'danger' ? 'alert' : 'status'}
      data-guide={guide}
    >
      <span className="alert-icon">
        <Icon name={ALERT_ICON[tone]} size={15} strokeWidth={1.9} />
      </span>
      <div className="alert-body">
        <div className="alert-title">{title}</div>
        {children && <div className="alert-text">{children}</div>}
        {fix && (
          <div className="alert-fix">
            {fixLabel && <strong>{fixLabel}</strong>}
            {fix}
          </div>
        )}
      </div>
      {onDismiss && (
        <button className="alert-close" onClick={onDismiss} aria-label={t('common.close')}>
          <Icon name="x" size={13} />
        </button>
      )}
    </div>
  )
}

/*
 * Toast. Vercel-style restraint: one dark pill, the sentence, and — when
 * the raiser declares a verdict — one icon carrying it. It springs up on
 * arrival and sinks away on dismissal; the timers simply arm those two
 * motions. Work-view notices pass no kind and keep the plain pill.
 */
export function Toast({
  message,
  kind,
  onClose,
}: {
  message: string | null
  kind?: 'success' | 'danger' | 'info'
  onClose: () => void
}) {
  const { t } = useT()
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    if (!message) return
    setLeaving(false)
    const hide = window.setTimeout(() => setLeaving(true), 3800)
    const gone = window.setTimeout(onClose, 4200)
    return () => {
      window.clearTimeout(hide)
      window.clearTimeout(gone)
    }
  }, [message, onClose])

  if (!message) return null
  return (
    <div className="toast-wrap" role="status">
      <div className={`toast${kind ? ` toast-${kind}` : ''}${leaving ? ' is-leaving' : ''}`}>
        {kind && (
          <span className="toast-icon" aria-hidden="true">
            <Icon name={kind === 'danger' ? 'octagon' : kind === 'info' ? 'info' : 'check'} size={13} strokeWidth={2.2} />
          </span>
        )}
        <span>{message}</span>
        <button onClick={onClose} aria-label={t('common.close')}>
          <Icon name="x" size={13} />
        </button>
      </div>
    </div>
  )
}

export function Dialog({
  title,
  onClose,
  children,
  footer,
  wide,
  guide,
  dismissable = true,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
  guide?: string
/*
 * False makes the dialog closable only through its own controls (the Cancel
 * button, or whatever the footer wires to onClose): a background click, an
 * Escape press and the header X no longer dismiss it. Used by flows where an
 * accidental click outside would throw away work the user is midway through.
 */
  dismissable?: boolean
}) {
  const panel = useRef<HTMLDivElement>(null)
  const { t } = useT()

  useEffect(() => {
    panel.current?.focus()
    if (!dismissable) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, dismissable])

  return (
    <div
      className="scrim"
      onMouseDown={
        dismissable
          ? (e) => e.target === e.currentTarget && onClose()
          : undefined
      }
    >
      <div
        className={`dialog${wide ? ' wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={panel}
        data-guide={guide}
      >
        <div className="dialog-head">
          <h2>{title}</h2>
          {dismissable && (
            <button className="icon-btn" onClick={onClose} aria-label={t('common.close')}>
              <Icon name="x" size={15} />
            </button>
          )}
        </div>
        <div className="dialog-body">{children}</div>
        {footer && <div className="dialog-foot">{footer}</div>}
      </div>
    </div>
  )
}

export function Tabs<T extends string>({
  value,
  options,
  onChange,
  guide,
}: {
  value: T
  options: Array<{ id: T; label: string; badge?: number }>
  onChange: (id: T) => void
  guide?: string
}) {
  return (
    <div className="tabs" role="tablist" data-guide={guide}>
      {options.map((o) => (
        <button
          key={o.id}
          role="tab"
          aria-selected={o.id === value}
          className={`tab${o.id === value ? ' active' : ''}`}
          onClick={() => onChange(o.id)}
        >
          {o.label}
          {o.badge !== undefined && o.badge > 0 && <span className="tab-badge">{o.badge}</span>}
        </button>
      ))}
    </div>
  )
}

/*
 * Completion ring.
 *
 * The old straight bar made the number the hero and the fill an afterthought.
 * A ring keeps the same job — one share of a whole — but the shape now reads
 * as a proportion at a glance. Geometry trick: a circle with circumference
 * 100 lets `stroke-dasharray` carry the percentage directly. Two sizes:
 * `md` puts the number inside the ring for roomy rows, `sm` is a 20px marker
 * with the number beside it for compact lists.
 */
export function ProgressBar({
  pct,
  label,
  size = 'md',
}: {
  pct: number
  label?: string
  size?: 'sm' | 'md'
}) {
  const clamped = Math.max(0, Math.min(100, pct))
  const text = label ?? `${clamped}%`
  return (
    <div
      className={`progress${size === 'sm' ? ' progress-sm' : ''}`}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span className="ring-wrap">
        <svg viewBox="0 0 36 36" className="progress-ring" aria-hidden="true">
          <circle className="ring-track" cx="18" cy="18" r="15.9155" />
          <circle
            className="ring-fill"
            data-guide="progress-fill"
            cx="18"
            cy="18"
            r="15.9155"
            strokeDasharray={`${clamped} ${100 - clamped}`}
            transform="rotate(-90 18 18)"
          />
        </svg>
        {size === 'md' && (
          <span className="progress-value ring-value" data-guide="progress-value">
            {text}
          </span>
        )}
      </span>
      {size === 'sm' && (
        <span className="progress-value" data-guide="progress-value">
          {text}
        </span>
      )}
    </div>
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </label>
  )
}

export function SectionHead({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      {right && <div className="section-right">{right}</div>}
    </div>
  )
}

/* A visible month grid replaces a typed date string. */
const CAL_DAYS = 42
const ARROW_DELTA: Record<string, number> = {
  ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7,
}

function isoOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function parseIso(iso: string | null | undefined): Date | null {
  if (!iso || !isRealIsoDate(iso)) return null
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function DatePicker({
  value,
  onChange,
  min,
  placeholder,
  label,
  guide,
}: {
  value: string | null
  onChange: (iso: string | null) => void
  min?: string
  placeholder: string
  label: string
  guide?: string
}) {
  const { t, locale, formatIso } = useT()
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<Date>(() => {
    const base = parseIso(value) ?? parseIso(min) ?? new Date()
    return new Date(base.getFullYear(), base.getMonth(), 1)
  })
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const wrapRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  const place = useCallback(() => {
    const el = triggerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const width = 248
    const height = 292
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
    const below = rect.bottom + 6
    const top = below + height > window.innerHeight
      ? Math.max(8, rect.top - height - 6)
      : below
    setPos({ top, left })
  }, [])

  const todayIso = min && isRealIsoDate(min) ? min : isoOf(new Date())
  const minIso = min && isRealIsoDate(min) ? min : null

  const weekdays = useMemo(
    () => Array.from({ length: 7 }, (_, i) =>
      new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(new Date(2024, 0, 1 + i))),
    [locale],
  )
  const days = useMemo(() => {
    const first = new Date(view.getFullYear(), view.getMonth(), 1)
    const start = new Date(view.getFullYear(), view.getMonth(), 1 - ((first.getDay() + 6) % 7))
    return Array.from({ length: CAL_DAYS }, (_, i) =>
      new Date(start.getFullYear(), start.getMonth(), start.getDate() + i))
  }, [view])
  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(view)

  useEffect(() => {
    if (!open) return
    const base = parseIso(value) ?? parseIso(min) ?? new Date()
    setView(new Date(base.getFullYear(), base.getMonth(), 1))
    place()
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (!wrapRef.current?.contains(target) && !popRef.current?.contains(target)) setOpen(false)
    }
    const onReposition = () => place()
    document.addEventListener('mousedown', onDown)
    window.addEventListener('resize', onReposition)
    window.addEventListener('scroll', onReposition, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('resize', onReposition)
      window.removeEventListener('scroll', onReposition, true)
    }
  }, [open, place])

  useEffect(() => {
    if (!open) return
    const pop = popRef.current
    const wrap = wrapRef.current
    pop?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
        triggerRef.current?.focus()
        return
      }
      const target = e.target as HTMLElement
      if (!pop || !target.classList.contains('cal-day')) return
      const delta = ARROW_DELTA[e.key]
      if (delta === undefined) return
      const next = Number(target.dataset.idx) + delta
      if (next < 0 || next >= CAL_DAYS) return
      e.preventDefault()
      pop.querySelector<HTMLButtonElement>(`[data-idx="${next}"]`)?.focus()
    }
    pop?.addEventListener('keydown', onKey)
    wrap?.addEventListener('keydown', onKey)
    return () => {
      pop?.removeEventListener('keydown', onKey)
      wrap?.removeEventListener('keydown', onKey)
    }
  }, [open])

  const choose = (iso: string | null) => {
    onChange(iso)
    setOpen(false)
    triggerRef.current?.focus()
  }

  const shiftMonth = (delta: number) => {
    setView(new Date(view.getFullYear(), view.getMonth() + delta, 1))
  }

  return (
    <div className="date-picker" ref={wrapRef}>
      <button
        type="button"
        ref={triggerRef}
        className={`date-picker-trigger${value ? ' has-value' : ''}`}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        data-guide={guide}
      >
        <Icon name="calendar" size={13} />
        <span>{value ? formatIso(value) : placeholder}</span>
      </button>
      {open && createPortal(
        <div
          className="date-picker-pop"
          ref={popRef}
          role="dialog"
          aria-label={label}
          tabIndex={-1}
          style={{ top: pos.top, left: pos.left }}
          data-guide={guide ? `${guide}-pop` : undefined}
        >
          <div className="cal-head">
            <button
              type="button"
              className="cal-nav"
              onClick={() => shiftMonth(-1)}
              aria-label={t('framework.date.prevMonth')}
              data-guide="date-prev"
            >
              <Icon name="chevron-left" size={14} />
            </button>
            <strong>{monthLabel}</strong>
            <button
              type="button"
              className="cal-nav"
              onClick={() => shiftMonth(1)}
              aria-label={t('framework.date.nextMonth')}
              data-guide="date-next"
            >
              <Icon name="chevron-right" size={14} />
            </button>
          </div>
          <div className="cal-weekdays">
            {weekdays.map((day) => <span key={day}>{day}</span>)}
          </div>
          <div className="cal-grid">
            {days.map((day, i) => {
              const iso = isoOf(day)
              const outside = day.getMonth() !== view.getMonth()
              const disabled = minIso !== null && iso < minIso
              return (
                <button
                  key={iso}
                  type="button"
                  className={`cal-day${outside ? ' is-outside' : ''}${iso === value ? ' is-selected' : ''}${iso === todayIso ? ' is-today' : ''}`}
                  disabled={disabled}
                  aria-label={formatIso(iso)}
                  aria-pressed={iso === value}
                  data-idx={i}
                  data-date={iso}
                  data-guide="date-day"
                  onClick={() => choose(iso)}
                >
                  {day.getDate()}
                </button>
              )
            })}
          </div>
          <div className="cal-foot">
            <button type="button" className="btn xs" onClick={() => choose(todayIso)} data-guide="date-today">
              {t('framework.date.today')}
            </button>
            <button type="button" className="btn xs ghost" onClick={() => choose(null)} data-guide="date-clear">
              {t('framework.date.clear')}
            </button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}
