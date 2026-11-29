/* React bindings for the interface language. */

import { useCallback } from 'react'
import { useStore } from '../state/projectStore'
import type { Page, ProjectKind, Role, Task, TaskGroup, TaskStatus } from '../domain/types'
import { dateLocale, translate } from './labels'
import type { Lang } from './labels'

export interface Translator {
  lang: Lang
  locale: string
  t: (key: string, params?: Record<string, string | number>) => string
  tStatus: (s: TaskStatus) => string
  tKind: (k: ProjectKind) => string
  tLink: (l: Task['link']) => string
  tRole: (r: Role) => string
  tGroup: (g: TaskGroup) => string
  tPage: (p: Page) => string
  formatDate: (iso: string | undefined) => string
  formatIso: (iso: string | undefined) => string
  formatLong: (iso: string | undefined) => string
  formatTime: (hhmm: string) => string
}

export function useT(): Translator {
  const lang = useStore((s) => s.lang)

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => translate(lang, key, params),
    [lang],
  )

  const locale = dateLocale(lang)

  const parse = (iso: string | undefined) => {
    if (!iso) return null
    const d = new Date(`${iso}T00:00:00`)
    return Number.isNaN(d.getTime()) ? null : d
  }

  return {
    lang,
    locale,
    t,
    tStatus: (s) => t(`status.${s}`),
    tKind: (k) => t(`kind.${k}`),
    tLink: (l) => t(`link.${l}`),
    tRole: (r) => t(`role.${r}`),
    tGroup: (g) => t(`group.${g}`),
    tPage: (p) => t(`nav.${p}`),
    formatDate: (iso) => {
      const d = parse(iso)
      return d ? d.toLocaleDateString(locale, { day: 'numeric', month: 'short' }) : t('common.none')
    },
    formatIso: (iso) => {
      const d = parse(iso)
      return d
        ? d.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
        : t('common.none')
    },
    formatLong: (iso) => {
      const d = parse(iso)
      return d
        ? d.toLocaleDateString(locale, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })
        : t('common.none')
    },
    formatTime: (hhmm) => (hhmm.startsWith('0') ? hhmm.slice(1) : hhmm),
  }
}
