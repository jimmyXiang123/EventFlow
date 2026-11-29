/*
 * The briefing panel: a read-only preview on the left, and the only two
 * editable task fields — owner and deadline — on the right. Shared by the
 * wizard's final step (source 'plan') and the team-page dialog (source
 * 'project'); the parent decides what confirm does.
 */

import { useMemo } from 'react'
import type { BriefState } from '../state/projectStore'
import type { BriefContext, BriefTask } from '../lib/briefComposer'
import { buildBriefParagraphs, buildBriefDocument, briefFileName } from '../lib/briefComposer'
import { useStore } from '../state/projectStore'
import { useT } from '../i18n/useT'
import { DatePicker, Field } from './ui'

/* One gesture on the button hands the blob straight to the browser. */
function downloadBrief(brief: BriefState, ctx: BriefContext, day: string): void {
  const html = buildBriefDocument(brief, ctx)
  const blob = new Blob(['\ufeff' + html], { type: 'application/msword' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = briefFileName(brief.projectName, day)
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export function BriefPanel({ onConfirm }: { onConfirm: () => void }) {
  const { t, formatIso } = useT()
  const brief = useStore((s) => s.brief)
  const users = useStore((s) => s.users)
  const setBriefTone = useStore((s) => s.setBriefTone)
  const briefEdit = useStore((s) => s.briefEdit)

  const ctx: BriefContext = useMemo(
    () => ({
      ownerName: (id) => users.find((u) => u.id === id)?.name ?? '',
      dateLabel: (iso) => formatIso(iso),
      labels: {
        subject: t('brief.subject'),
        greeting: t('brief.greeting', { name: brief.projectName }),
        closing: t('brief.closing'),
        owner: t('brief.ownerWord'),
        due: t('brief.dueWord'),
        depends: t('brief.dependsWord'),
        joiner: t('brief.joiner'),
      },
    }),
    [users, formatIso, t, brief.projectName],
  )

  const paragraphs = useMemo(() => buildBriefParagraphs(brief, ctx), [brief, ctx])

  return (
    <div className="brief-grid" data-guide="brief-panel">
      <section className="brief-preview" aria-label={t('brief.previewTitle')}>
        <div className="sheet-section-head">
          <span className="section-title">{t('brief.previewTitle')}</span>
          <div className="tone-switch" role="group" aria-label={t('brief.toneTitle')}>
            <button
              className={`btn xs${brief.tone === 'formal' ? ' primary' : ''}`}
              onClick={() => setBriefTone('formal')}
              aria-pressed={brief.tone === 'formal'}
              data-guide="brief-tone-formal"
            >
              {t('brief.toneFormal')}
            </button>
            <button
              className={`btn xs${brief.tone === 'natural' ? ' primary' : ''}`}
              onClick={() => setBriefTone('natural')}
              aria-pressed={brief.tone === 'natural'}
              data-guide="brief-tone-natural"
            >
              {t('brief.toneNatural')}
            </button>
          </div>
        </div>
        <div className="brief-paper" data-guide="brief-preview" role="document">
          {paragraphs.map((p, i) => (
            <p key={i} className={i === 0 && brief.tone === 'formal' ? 'brief-subject' : undefined}>
              {p}
            </p>
          ))}
        </div>
        <p className="hint">{t('brief.readonlyHint')}</p>
      </section>

      <section className="brief-fields" aria-label={t('brief.fieldsTitle')}>
        <div className="sheet-section-head">
          <span className="section-title">{t('brief.fieldsTitle')}</span>
          <span className="muted small">{t('brief.fieldsHint', { n: brief.tasks.length })}</span>
        </div>
        <ul className="brief-field-list">
          {brief.tasks.map((task: BriefTask, i) => (
            <li key={task.id} className="brief-field-row" data-guide={`brief-row-${task.id}`}>
              <span className="brief-task-name">
                {i + 1}. {task.name}
              </span>
              <Field label={t('brief.owner')}>
                <select
                  value={task.ownerId}
                  onChange={(e) => briefEdit(task.id, { ownerId: e.target.value })}
                  data-guide={`brief-owner-${task.id}`}
                  aria-label={`${t('brief.owner')}: ${task.name}`}
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t('brief.date')}>
                <DatePicker
                  value={task.date}
                  onChange={(iso) => iso && briefEdit(task.id, { date: iso })}
                  placeholder={t('brief.datePlaceholder')}
                  label={t('brief.date')}
                  guide={`brief-date-${task.id}`}
                />
              </Field>
            </li>
          ))}
        </ul>
        <div className="brief-actions">
          <button className="btn primary" onClick={onConfirm} data-guide="brief-confirm">
            {brief.source === 'plan' ? t('brief.confirmSave') : t('brief.confirmDownload')}
          </button>
        </div>
      </section>
    </div>
  )
}

export { downloadBrief }
