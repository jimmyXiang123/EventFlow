/* The task editing sheet. */

import { useEffect, useMemo, useState } from 'react'
import type { Task, TaskStatus } from '../domain/types'
import { useStore } from '../state/projectStore'
import { useT } from '../i18n/useT'
import { relationOf } from '../lib/access'
import { Alert, Dialog, Field, StatusSelect } from './ui'

const TIME_OPTIONS: string[] = []
for (let h = 8; h <= 20; h += 1) {
  for (const m of ['00', '30']) {
    TIME_OPTIONS.push(`${String(h).padStart(2, '0')}:${m}`)
  }
}

const SECTIONS = [
  { id: 'sheet-basic', key: 'sheet.s1' },
  { id: 'sheet-time', key: 'sheet.s2' },
  { id: 'sheet-people', key: 'sheet.s3' },
  { id: 'sheet-deps', key: 'sheet.s4' },
] as const

export function TaskSheet() {
  const draft = useStore((s) => s.editingDraft)
  const plan = useStore((s) => s.plan)
  const users = useStore((s) => s.users)
  const projects = useStore((s) => s.projects)
  const currentUserId = useStore((s) => s.currentUserId)
  const updateDraft = useStore((s) => s.updateDraft)
  const saveDraft = useStore((s) => s.saveDraft)
  const cancelEdit = useStore((s) => s.cancelEdit)
  const deleteTask = useStore((s) => s.deleteTask)
  const requests = useStore((s) => s.requests)
  const sendChangeRequest = useStore((s) => s.sendChangeRequest)
  const wouldLoop = useStore((s) => s.wouldLoop)
  const { t } = useT()

  const [editing, setEditing] = useState<null | 'name' | 'details'>(null)
  const [before, setBefore] = useState('')
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [proposing, setProposing] = useState(false)
  const [activeSection, setActiveSection] = useState(0)

  const draftId = draft?.id ?? null
  useEffect(() => {
    setEditing(null)
    setConfirmingDelete(false)
    setProposing(false)
    setActiveSection(0)
  }, [draftId])

/* Siblings this task could wait for, and which of those would be refused. */
  const siblings = useMemo(() => {
    if (!draft) return []
    const source = plan
      ? plan.tasks
      : (projects.find((p) => p.id === draft.projectId)?.tasks ?? [])
    const siblings = source.filter((task) => task.id !== draft.id)

    return siblings.map((task) => {
      const chosen = draft.dependsOn.includes(task.id)
// An option that is already chosen cannot be "refused"; unticking is always allowed, so only the un-chosen ones are checked.
      const refused = !chosen && wouldLoop(draft.projectId, draft.id, task.id)
      return { task, chosen, refused }
    })
  }, [draft, plan, projects, wouldLoop])

  if (!draft) return null

  const project = plan ? null : (projects.find((p) => p.id === draft.projectId) ?? null)
  const canEdit = !project || relationOf(currentUserId, project) === 'organizer'

/* Writing and proposing share every control; the difference is where Save sends the result. */
  const canWrite = canEdit || proposing
  const locked = editing !== null
  const myPending = requests.find(
    (r) => r.taskId === draft.id && r.authorId === currentUserId && r.status === 'pending',
  )

  const endBeforeStart = draft.endTime <= draft.startTime
  const nameMissing = draft.name.trim().length === 0
  const blocked = endBeforeStart || nameMissing

  const beginEdit = (field: 'name' | 'details') => {
    if (editing) return
    setBefore(draft[field])
    setEditing(field)
  }

  const commitField = () => {
    if (editing === 'name') {
      if (nameMissing) return
      updateDraft({ name: draft.name.trim() })
    }
    setEditing(null)
  }

  const cancelField = () => {
    if (editing === 'name') updateDraft({ name: before })
    else if (editing === 'details') updateDraft({ details: before })
    setEditing(null)
  }

  const toggleDependency = (id: string) => {
    const next: string[] = draft.dependsOn.includes(id)
      ? draft.dependsOn.filter((d) => d !== id)
      : [...draft.dependsOn, id]
    updateDraft({ dependsOn: next })
  }

  const refusedCount = siblings.filter((s) => s.refused).length

  return (
    <Dialog
      title={canEdit ? t('newTask.editTask') : t('task.view')}
      onClose={cancelEdit}
      guide="task-sheet"
      wide
      footer={
        !canEdit && !proposing ? (
          <>
            <span className="muted small">{t('task.readOnlyHint')}</span>
            <span className="spacer" />
            <button
              className="btn primary"
              onClick={() => setProposing(true)}
              data-guide="request-change"
            >
              {t('requests.send')}
            </button>
            <button className="btn" onClick={cancelEdit}>
              {t('common.close')}
            </button>
          </>
        ) : !canEdit ? (
          <>
            <span className="spacer" />
            <button
              className="btn primary"
              onClick={() => sendChangeRequest(draft)}
              disabled={blocked || locked}
              data-guide="submit-request"
            >
              {t('requests.submit')}
            </button>
            <button className="btn" onClick={() => setProposing(false)}>
              {t('common.cancel')}
            </button>
          </>
        ) : confirmingDelete ? (
          <>
            <span className="danger-note">{t('task.deleteConfirm')}</span>
            <span className="spacer" />
            <button
              className="btn danger-solid"
              onClick={() => deleteTask(draft.id)}
              data-guide="confirm-delete"
            >
              {t('common.delete')}
            </button>
            <button className="btn" onClick={() => setConfirmingDelete(false)}>
              {t('common.cancel')}
            </button>
          </>
        ) : (
          <>
            <button
              className="btn primary"
              onClick={saveDraft}
              disabled={blocked || locked}
              data-guide="save-task"
            >
              {t('common.save')}
            </button>
            <button className="btn" onClick={cancelEdit}>
              {t('common.cancel')}
            </button>
            <span className="spacer" />
            <button
              className="btn ghost danger"
              onClick={() => setConfirmingDelete(true)}
              disabled={locked}
              data-guide="delete-task"
            >
              {t('common.delete')}
            </button>
          </>
        )
      }
    >
      {!canEdit && !proposing && (
        <Alert tone="info" title={t('task.readOnly')} guide="task-readonly" />
      )}
      {!canEdit && proposing && (
        <Alert tone="info" title={t('requests.proposalHint')} guide="request-hint" />
      )}
      {myPending && !canEdit && (
        <Alert tone="warn" title={t('requests.pendingMine')} guide="request-pending" />
      )}

      {nameMissing && (
        <Alert tone="danger" title={t('task.nameRequired')} guide="guard-task-name" />
      )}
      {endBeforeStart && (
        <Alert tone="danger" title={t('task.endBeforeStart')} guide="guard-task-time" />
      )}

      <div className="sheet-rail" role="navigation" aria-label={t('sheet.nav')}>
        {SECTIONS.map((section, i) => (
          <button
            key={section.id}
            className={`sheet-rail-item${i === activeSection ? ' on' : ''}`}
            onClick={() => setActiveSection(i)}
            aria-current={i === activeSection ? 'step' : undefined}
          >
            <span className="sheet-rail-index">{i + 1}</span>
            {t(section.key)}
          </button>
        ))}
      </div>

      <section className={`sheet-section${activeSection === 0 ? ' is-active' : ''}`} id="sheet-basic">
        <div className="sheet-section-head">
          <span className="section-title">{t('sheet.s1')}</span>
        </div>

      <div className="field">
        <span className="label">{t('task.name')}</span>
        <div className="field-edit">
          <input
            value={draft.name}
            onChange={(e) => {
              if (!editing) beginEdit('name')
              updateDraft({ name: e.target.value })
            }}
            disabled={!canWrite}
            data-guide="task-name"
            autoFocus
          />
          {editing === 'name' && (
            <>
              <button
                className="btn xs primary"
                onClick={commitField}
                disabled={nameMissing}
                data-guide="save-field-name"
              >
                {t('common.save')}
              </button>
              <button className="btn xs" onClick={cancelField} data-guide="cancel-field-name">
                {t('common.cancel')}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="field">
        <span className="label">{t('task.details')}</span>
        <div className="field-edit">
          <textarea
            rows={2}
            value={draft.details}
            onChange={(e) => {
              if (!editing) beginEdit('details')
              updateDraft({ details: e.target.value })
            }}
            disabled={!canWrite || (locked && editing !== 'details')}
            data-guide="task-details"
          />
          {editing === 'details' && (
            <>
              <button
                className="btn xs primary"
                onClick={commitField}
                data-guide="save-field-details"
              >
                {t('common.save')}
              </button>
              <button className="btn xs" onClick={cancelField} data-guide="cancel-field-details">
                {t('common.cancel')}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="sheet-nav">
        {activeSection > 0 && (
          <button className="btn xs" onClick={() => setActiveSection(activeSection - 1)}>
            {t('common.back')}
          </button>
        )}
        <span className="spacer" />
        <button className="btn xs" onClick={() => setActiveSection(1)}>
          {t('common.continue')}
        </button>
      </div>
      </section>

      <section className={`sheet-section${activeSection === 1 ? ' is-active' : ''}`} id="sheet-time">
        <div className="sheet-section-head">
          <span className="section-title">{t('sheet.s2')}</span>
        </div>

      <div className="form-row">
        <Field label={t('task.date')}>
          <input
            type="date"
            value={draft.date}
            onChange={(e) => updateDraft({ date: e.target.value })}
            disabled={!canWrite || locked}
            data-guide="task-date"
          />
        </Field>
        <Field label={t('task.startTime')}>
          <select
            value={draft.startTime}
            onChange={(e) => updateDraft({ startTime: e.target.value })}
            disabled={!canWrite || locked}
            data-guide="task-start"
          >
            {TIME_OPTIONS.map((time) => (
              <option key={time} value={time}>
                {time}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('task.endTime')}>
          <select
            value={draft.endTime}
            onChange={(e) => updateDraft({ endTime: e.target.value })}
            disabled={!canWrite || locked}
            data-guide="task-end"
          >
            {TIME_OPTIONS.map((time) => (
              <option key={time} value={time}>
                {time}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="sheet-nav">
        {activeSection > 0 && (
          <button className="btn xs" onClick={() => setActiveSection(activeSection - 1)}>
            {t('common.back')}
          </button>
        )}
        <span className="spacer" />
        <button className="btn xs" onClick={() => setActiveSection(2)}>
          {t('common.continue')}
        </button>
      </div>
      </section>

      <section className={`sheet-section${activeSection === 2 ? ' is-active' : ''}`} id="sheet-people">
        <div className="sheet-section-head">
          <span className="section-title">{t('sheet.s3')}</span>
        </div>

      <div className="form-row">
        <Field label={t('task.owner')}>
          <select
            value={draft.ownerId}
            onChange={(e) => updateDraft({ ownerId: e.target.value })}
            disabled={!canEdit || locked}
            data-guide="task-owner"
          >
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('task.status')}>
          <StatusSelect
            value={draft.status}
            onChange={(status: TaskStatus) => updateDraft({ status })}
            disabled={!canEdit || locked}
          />
        </Field>
        <Field label={t('task.link')}>
          <select
            value={draft.link}
            onChange={(e) => updateDraft({ link: e.target.value as Task['link'] })}
            disabled={!canEdit || locked}
            data-guide="task-link"
          >
            <option value="start">{t('task.linkStart')}</option>
            <option value="end">{t('task.linkEnd')}</option>
          </select>
        </Field>
      </div>

      <div className="sheet-nav">
        {activeSection > 0 && (
          <button className="btn xs" onClick={() => setActiveSection(activeSection - 1)}>
            {t('common.back')}
          </button>
        )}
        <span className="spacer" />
        <button className="btn xs" onClick={() => setActiveSection(3)}>
          {t('common.continue')}
        </button>
      </div>
      </section>

      <section className={`sheet-section${activeSection === 3 ? ' is-active' : ''}`} id="sheet-deps">
        <div className="sheet-section-head">
          <span className="section-title">{t('sheet.s4')}</span>
        </div>

      {siblings.length > 0 && (
        <div className="field" data-guide="task-dependencies">
          <span className="label">{t('task.dependsOn')}</span>
          {refusedCount > 0 && (
            <div className="hint" data-guide="cycle-prevention">
              {t('task.loopRefused', { n: refusedCount })}
            </div>
          )}
          <div className="dep-list">
            {siblings.map(({ task, chosen, refused }) => (
              <label
                key={task.id}
                className={`dep-option${refused ? ' unavailable' : ''}`}
                data-loop={refused ? '' : undefined}
                title={refused ? t('task.loopReason') : undefined}
              >
                <input
                  type="checkbox"
                  checked={chosen}
                  disabled={refused || !canWrite || locked}
                  onChange={() => toggleDependency(task.id)}
                />
                <span className="dep-name">{task.name}</span>
                {refused && <span className="why">↺</span>}
              </label>
            ))}
          </div>
        </div>
      )}

      {draft.requirement && (
        <div className="requirement-note" data-guide="task-requirement">
          <span className="label">{t('task.requirementFrom')}</span>
          <p>{draft.requirement}</p>
        </div>
      )}
      </section>
    </Dialog>
  )
}
