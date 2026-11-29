/* Creation flow: describe, framework, plan, confirm. */

import { useEffect, useMemo, useRef, useState } from 'react'
import type { DragEvent as ReactDragEvent } from 'react'
import { useStore } from '../state/projectStore'
import type { Task, TaskStatus } from '../domain/types'
import { useT } from '../i18n/useT'
import { SAMPLE_REQUIREMENTS } from '../lib/seed'
import { ANALYSIS_STAGES, cleanedLines, isReadableText } from '../lib/emailAnalysis'
import { projectsFor } from '../lib/access'
import { recommendTasks } from '../lib/taskRecommendations'
import { analyseDependencies, feasibility } from '../lib/planner'
import { Alert, DatePicker, Dialog, Field, StatusSelect } from './ui'
import { BriefPanel, downloadBrief } from './BriefPanel'
import type { BriefContext } from '../lib/briefComposer'
import { Icon } from './Icon'

const TIME_OPTIONS: string[] = []
for (let h = 8; h <= 20; h += 1) {
  for (const m of ['00', '30']) TIME_OPTIONS.push(`${String(h).padStart(2, '0')}:${m}`)
}

const STEPS = ['capture', 'understand', 'build', 'confirm', 'brief'] as const

const FRAMEWORK_SECTIONS = ['framework.goal', 'framework.steps', 'framework.outcomes', 'framework.openQuestions'] as const

export function NewTaskFlow() {
  const open = useStore((s) => s.newTaskOpen)
  const step = useStore((s) => s.flowStep)
  const requirement = useStore((s) => s.requirement)
  const reading = useStore((s) => s.reading)
  const plan = useStore((s) => s.plan)
  const planName = useStore((s) => s.planName)
  const planTarget = useStore((s) => s.planTarget)
  const planSource = useStore((s) => s.planSource)
  const planSourceProjectId = useStore((s) => s.planSourceProjectId)
  const saving = useStore((s) => s.saving)
  const inlineEditId = useStore((s) => s.inlineEditId)
  const projects = useStore((s) => s.projects)
  const users = useStore((s) => s.users)
  const day = useStore((s) => s.day)
  const currentUserId = useStore((s) => s.currentUserId)
  const creationSource = useStore((s) => s.creationSource)
  const emailReading = useStore((s) => s.emailReading)
  const analysing = useStore((s) => s.analysing)
  const analysisProgress = useStore((s) => s.analysisProgress)
  const flowError = useStore((s) => s.flowError)
  const framework = useStore((s) => s.framework)

  /*
   * "Add to an existing project" lists only projects this person can open —
   * the same visibility rule every other screen uses. The unscoped list let a
   * personal project that belongs to someone else be picked as a destination.
   */
  const visibleProjects = useMemo(
    () => projectsFor(currentUserId, projects),
    [currentUserId, projects],
  )
  const frameworkError = useStore((s) => s.frameworkError)
  const updateFramework = useStore((s) => s.updateFramework)
  const updateFrameworkStep = useStore((s) => s.updateFrameworkStep)
  const addFrameworkStep = useStore((s) => s.addFrameworkStep)
  const removeFrameworkStep = useStore((s) => s.removeFrameworkStep)
  const reorderFrameworkStep = useStore((s) => s.reorderFrameworkStep)
  const updateFrameworkItem = useStore((s) => s.updateFrameworkItem)
  const addFrameworkItem = useStore((s) => s.addFrameworkItem)
  const removeFrameworkItem = useStore((s) => s.removeFrameworkItem)
  const confirmFramework = useStore((s) => s.confirmFramework)
  const backToFramework = useStore((s) => s.backToFramework)

  const setRequirement = useStore((s) => s.setRequirement)
  const analyseRequirement = useStore((s) => s.analyseRequirement)
  const analyseEmailAndPlan = useStore((s) => s.analyseEmailAndPlan)
  const startFromHistoryTask = useStore((s) => s.startFromHistoryTask)
  const backToCapture = useStore((s) => s.backToCapture)
  const generatePlanAction = useStore((s) => s.generatePlan)
  const useHistoryPlan = useStore((s) => s.useHistoryPlan)
  const goToConfirm = useStore((s) => s.goToConfirm)
  const openBriefFromPlan = useStore((s) => s.openBriefFromPlan)
  const applyBriefIntoPlan = useStore((s) => s.applyBriefIntoPlan)
  const closeBrief = useStore((s) => s.closeBrief)
  const brief = useStore((s) => s.brief)
  const backToBuild = useStore((s) => s.backToBuild)
  const setPlanName = useStore((s) => s.setPlanName)
  const setPlanTarget = useStore((s) => s.setPlanTarget)
  const addDraftTask = useStore((s) => s.addDraftTask)
  const removeDraftTask = useStore((s) => s.removeDraftTask)
  const setInlineEdit = useStore((s) => s.setInlineEdit)
  const updatePlanTask = useStore((s) => s.updatePlanTask)
  const savePlan = useStore((s) => s.savePlan)
  const startOver = useStore((s) => s.startOver)
  const closeNewTask = useStore((s) => s.closeNewTask)

  const { t, lang, formatIso, formatTime, tStatus } = useT()

  const fit = useMemo(() => (plan ? feasibility(plan, day) : null), [plan, day])

  const recommended = useMemo(
// Denoise the same way the reader does: a mail header or a signature should never count as a similarity keyword.
    () => recommendTasks(cleanedLines(requirement).join(' '), projects, currentUserId),
    [requirement, projects, currentUserId],
  )

  const startWith = useMemo(() => {
    if (!plan) return []
    const insights = analyseDependencies(plan.tasks, day)
    return plan.tasks
      .filter((task) => (insights.get(task.id)?.blockedBy.length ?? 0) === 0)
      .slice(0, 3)
  }, [plan, day])

  const [reviewed, setReviewed] = useState<number[]>([])
  const sectionRefs = useRef<Array<HTMLElement | null>>([])
  const stepRefs = useRef<Array<HTMLDivElement | null>>([])
  const [drag, setDrag] = useState<{ from: number; over: number } | null>(null)
  const hasFramework = framework !== null

  const moveStep = (from: number, to: number, focusHandle: boolean) => {
    if (from === to || !framework || to < 0 || to >= framework.steps.length) return
    reorderFrameworkStep(from, to)
    setDrag(null)
    if (focusHandle) {
      window.setTimeout(() => {
        document
          .querySelector<HTMLButtonElement>(`[data-guide="framework-step-grip"][data-step-index="${to}"]`)
          ?.focus()
      }, 0)
    }
  }

  const onGripDragStart = (i: number, e: ReactDragEvent<HTMLButtonElement>) => {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(i))
    const card = stepRefs.current[i]
    if (card && typeof e.dataTransfer.setDragImage === 'function') {
      e.dataTransfer.setDragImage(card, 16, 16)
    }
    setDrag({ from: i, over: i })
  }

  useEffect(() => {
    if (step !== 'framework' || !hasFramework) {
      setReviewed([])
      return
    }
    const body = document.querySelector('[data-guide="new-task-dialog"] .dialog-body')
    if (!body || typeof IntersectionObserver === 'undefined') {
      setReviewed([0, 1, 2, 3])
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        setReviewed((prev) => {
          const next = new Set(prev)
          for (const entry of entries) {
            if (!entry.isIntersecting) continue
            const index = Number((entry.target as HTMLElement).dataset.frameworkSection)
            if (!Number.isNaN(index)) next.add(index)
          }
          return next.size === prev.length ? prev : [...next].sort((a, b) => a - b)
        })
      },
      { root: body, threshold: 0.12 },
    )
    sectionRefs.current.forEach((el) => el && observer.observe(el))
    const onScroll = () => {
      if (body.scrollTop + body.clientHeight >= body.scrollHeight - 12) {
        setReviewed([0, 1, 2, 3])
      }
    }
    body.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      observer.disconnect()
      body.removeEventListener('scroll', onScroll)
    }
  }, [step, hasFramework])

  const jumpToSection = (index: number) => {
    sectionRefs.current[index]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setReviewed((prev) => (prev.includes(index) ? prev : [...prev, index].sort((a, b) => a - b)))
  }

  const [confirmingStartOver, setConfirmingStartOver] = useState(false)
  useEffect(() => {
    if (step !== 'build') setConfirmingStartOver(false)
  }, [step])

/* The bar reports stages that really finished, never a timer pretending to know how long the model will take. */
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    if (!analysing) {
      setElapsed(0)
      return
    }
    const startedAt = Date.now()
    const id = window.setInterval(
      () => setElapsed(Math.floor((Date.now() - startedAt) / 1000)),
      250,
    )
    return () => window.clearInterval(id)
  }, [analysing])

  const completed = analysisProgress?.completed ?? 0
  const total = analysisProgress?.total ?? ANALYSIS_STAGES.length
  const percent = Math.round((completed / Math.max(total, 1)) * 100)
  const stage = analysisProgress?.stage ?? 'clean'

  if (!open) return null

// A pasted greeting is not a requirement.
  const canRead = isReadableText(requirement)
  const templateName = reading?.templateId ?? 'generic'

  const confirmWithFocus = () => {
    confirmFramework()
    setTimeout(() => {
      const state = useStore.getState()
      if (state.flowStep !== 'framework' || !state.frameworkError) return
      const goalMissing = state.frameworkError === 'framework.error.goal'
      const target: HTMLElement | undefined = goalMissing
        ? document.querySelector<HTMLElement>('[data-guide="framework-goal"]') ?? undefined
        : [...document.querySelectorAll<HTMLInputElement>('[data-guide="framework-step-name"]')]
            .find((input) => input.value.trim().length === 0)
      if (!target) return
      target.scrollIntoView({ behavior: 'smooth', block: 'center' })
      target.focus({ preventScroll: true })
    }, 0)
  }

  const footer = () => {
    if (step === 'capture') {
      return (
        <>
          <span className="spacer" />
          <button className="btn ghost" onClick={closeNewTask}>
            {t('common.cancel')}
          </button>
        </>
      )
    }

    if (step === 'framework') {
      const allReviewed = reviewed.length >= FRAMEWORK_SECTIONS.length
      return (
        <>
          <button
            className="btn primary"
            onClick={confirmWithFocus}
            disabled={!allReviewed}
            data-guide="confirm-framework"
          >
            {t('framework.confirm')}
          </button>
          {!allReviewed && (
            <span className="muted small" data-guide="framework-progress">
              {t('framework.reviewProgress', { n: reviewed.length, total: FRAMEWORK_SECTIONS.length })}
            </span>
          )}
          <button className="btn" onClick={backToCapture} data-guide="back-to-capture">
            {t('common.back')}
          </button>
          <span className="spacer" />
          <button className="btn ghost" onClick={closeNewTask}>
            {t('common.cancel')}
          </button>
        </>
      )
    }

    if (step === 'understand') {
      return (
        <>
          <button className="btn primary" onClick={generatePlanAction} data-guide="generate-plan">
            {t('newTask.generate')}
          </button>
          <button className="btn" onClick={backToCapture} data-guide="back-to-capture">
            {t('common.back')}
          </button>
          <span className="spacer" />
          <button className="btn ghost" onClick={closeNewTask}>
            {t('common.cancel')}
          </button>
        </>
      )
    }

    if (step === 'build') {
      if (confirmingStartOver) {
        return (
          <>
            <span className="danger-note" data-guide="start-over-warning">
              {t('build.startOverConfirm')}
            </span>
            <span className="spacer" />
            <button
              className="btn danger-solid"
              onClick={() => {
                setConfirmingStartOver(false)
                startOver()
              }}
              data-guide="confirm-start-over"
            >
              {t('build.startOverYes')}
            </button>
            <button className="btn" onClick={() => setConfirmingStartOver(false)} data-guide="cancel-start-over">
              {t('common.cancel')}
            </button>
          </>
        )
      }
      return (
        <>
          <button className="btn primary" onClick={goToConfirm} data-guide="go-to-confirm">
            {t('common.continue')}
          </button>
          <button
            className="btn"
            onClick={() => setConfirmingStartOver(true)}
            data-guide="start-over"
          >
            {t('newTask.regenerate')}
          </button>
          <span className="spacer" />
          <span className="muted small">
            {creationSource === 'ai'
              ? t('build.aiSource')
              : creationSource === 'history'
                ? t('build.historySource')
                : planSource === 'reused'
                  ? t('build.sourceReused')
                  : t('build.sourceGenerated')}
          </span>
          <button className="btn ghost" onClick={closeNewTask} data-guide="cancel-flow">
            {t('common.cancel')}
          </button>
        </>
      )
    }

    return (
      <>
        {step === 'brief' ? (
          <button className="btn" onClick={closeBrief} data-guide="brief-back">
            {t('common.back')}
          </button>
        ) : (
          <>
            <button
              className="btn primary"
              onClick={savePlan}
              disabled={saving}
              data-guide="save-plan"
            >
              {t(
                planTarget.kind === 'existing'
                  ? plan?.tasks.length === 1 ? 'confirm.addToProjectOne' : 'confirm.addToProject'
                  : plan?.tasks.length === 1 ? 'confirm.createProjectOne' : 'confirm.createProject',
                { n: plan?.tasks.length ?? 0 },
              )}
            </button>
            <button className="btn" onClick={openBriefFromPlan} disabled={saving} data-guide="save-with-brief">
              {t('confirm.withBrief', { n: plan?.tasks.length ?? 0 })}
            </button>
            <button className="btn" onClick={backToBuild} data-guide="back-to-build">
              {t('common.back')}
            </button>
          </>
        )}
        <span className="spacer" />
        <span className="muted small">
          {planTarget.kind === 'existing'
            ? projects.find((p) => p.id === planTarget.projectId)?.name
            : planTarget.projectKind === 'personal'
              ? t('confirm.newPersonal')
              : t('confirm.newTeam')}
        </span>
        <button className="btn ghost" onClick={closeNewTask} data-guide="cancel-flow">
          {t('common.cancel')}
        </button>
      </>
    )
  }

  const inlineEditor = (task: Task) => {
    const siblings = (plan?.tasks ?? []).filter((x) => x.id !== task.id)
    const insights = analyseDependencies(plan?.tasks ?? [], day)
    const blockedBy = insights.get(task.id)?.blockedBy ?? []

    const edit = (patch: Partial<Task>) => updatePlanTask(task.id, patch)

    const toggle = (id: string) => {
      const next = task.dependsOn.includes(id)
        ? task.dependsOn.filter((d) => d !== id)
        : [...task.dependsOn, id]
      edit({ dependsOn: next })
    }

    return (
      <div className="step-editor" data-guide="inline-editor">
        <Field label={t('task.name')}>
          <input
            value={task.name}
            onChange={(e) => edit({ name: e.target.value })}
            data-guide="task-name"
          />
        </Field>
        <Field label={t('task.details')}>
          <input value={task.details} onChange={(e) => edit({ details: e.target.value })} />
        </Field>
        <div className="form-row">
          <Field label={t('task.date')}>
            <input
              type="date"
              value={task.date}
              onChange={(e) => edit({ date: e.target.value })}
              data-guide="task-date"
            />
          </Field>
          <Field label={t('task.startTime')}>
            {/* Times that would make the slot meaningless are never offered. */}
            <select
              value={task.startTime}
              onChange={(e) => edit({ startTime: e.target.value })}
              data-guide="task-start"
            >
              {TIME_OPTIONS.map((time) => (
                <option key={time} value={time} disabled={time >= task.endTime}>
                  {time}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('task.endTime')}>
            <select
              value={task.endTime}
              onChange={(e) => edit({ endTime: e.target.value })}
              data-guide="task-end"
            >
              {TIME_OPTIONS.map((time) => (
                <option key={time} value={time} disabled={time <= task.startTime}>
                  {time}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="form-row">
          <Field label={t('task.owner')}>
            <select value={task.ownerId} onChange={(e) => edit({ ownerId: e.target.value })}>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('task.status')}>
            <StatusSelect
              value={task.status}
              onChange={(status: TaskStatus) => edit({ status })}
            />
          </Field>
        </div>

        {siblings.length > 0 && (
          <div className="field" data-guide="task-dependencies">
            <span className="label">{t('task.dependsOn')}</span>
            <div className="dep-chips">
              {siblings.map((other) => {
                const chosen = task.dependsOn.includes(other.id)
                return (
                  <label
                    key={other.id}
                    className={`dep-chip${chosen ? ' on' : ''}`}
                    data-loop={blockedBy.includes(other.id) ? '' : undefined}
                  >
                    <input type="checkbox" checked={chosen} onChange={() => toggle(other.id)} />
                    <span>{other.name}</span>
                  </label>
                )
              })}
            </div>
          </div>
        )}

        <div className="row gap-8">
          <button className="btn xs" onClick={() => setInlineEdit(null)}>
            {t('common.done')}
          </button>
          <button
            className="btn xs ghost danger"
            onClick={() => removeDraftTask(task.id)}
            data-guide="delete-step"
          >
            {t('common.delete')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <Dialog
      title={t(`capture.title`)}
      onClose={closeNewTask}
      wide
      guide="new-task-dialog"
      footer={footer()}
      /*
       * The flow holds half-written work: a background click, Escape or the
       * header X must never discard it. Cancel — present on every step, and
       * on build/confirm as `Save and exit` — is the only way out.
       */
      dismissable={false}
    >
      <ol className="flow-steps" aria-label={t('flow.step')}>
        {STEPS.map((id, i) => {
          const at = step === 'framework' ? 1 : STEPS.findIndex((id) => id === step)
          return (
            <li
              key={id}
              className={`flow-step${id === step ? ' active' : ''}${i < at ? ' done' : ''}`}
              data-guide={i === 1 && step === 'framework' ? 'flow-framework' : `flow-${id}`}
            >
              <span className="flow-index">{i + 1}</span>
              <span>{t(i === 1 && step === 'framework' ? 'flow.framework' : `flow.${id}`)}</span>
            </li>
          )
        })}
      </ol>

      {step === 'capture' && (
        <>
          <section className="capture-section">
            <div className="sheet-section-head">
              <span className="section-title">{t('capture.aiTitle')}</span>
              </div>
            <p className="hint">{t('capture.aiHint')}</p>
            {flowError && (
              <Alert tone="danger" title={t(flowError)} guide="flow-error" />
            )}
            <Field label={t('newTask.requirement')}>
              <textarea
                rows={5}
                value={requirement}
                onChange={(e) => setRequirement(e.target.value)}
                placeholder={t('newTask.placeholder')}
                disabled={analysing}
                data-guide="requirement-input"
                autoFocus
              />
            </Field>
            {!canRead && requirement.trim().length > 0 && (
              <p className="hint input-hint" role="status" aria-live="polite" data-guide="input-hint">
                {t('flow.error.tooShort')}
              </p>
            )}
            <div className="capture-actions">
              <button
                className="btn primary"
                onClick={() => void analyseEmailAndPlan()}
                disabled={!canRead || analysing}
                data-guide="ai-from-email"
              >
                {analysing && <span className="btn-spinner" aria-hidden="true" />}
                {analysing ? t('flow.analysing') : t('capture.aiButton')}
              </button>
              <button
                className="btn"
                onClick={analyseRequirement}
                disabled={!canRead || analysing}
                data-guide="understand-requirements"
              >
                {t('capture.legacy')}
              </button>
            </div>

            {analysing && (
              <div
                className="analysis-progress"
                data-guide="analysis-progress"
                role="status"
                aria-live="polite"
              >
                <div className="analysis-progress-head">
                  <strong>{t('analysis.title')}</strong>
                  <span className="muted small mono" data-guide="analysis-elapsed">
                    {t('analysis.elapsed', { s: elapsed })}
                  </span>
                </div>
                <div
                  className={`progress-track analysis-track${stage === 'model' ? ' is-waiting' : ''}`}
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                  data-guide="analysis-bar"
                >
                  <div className="progress-fill" style={{ width: `${percent}%` }} />
                </div>
                <div className="analysis-progress-foot">
                  <span data-guide="analysis-phase">
                    {t(`analysis.phase.${stage}`)}
                  </span>
                  <span className="muted small mono" data-guide="analysis-percent">
                    {percent}%
                  </span>
                </div>
                <ol className="analysis-stages" data-guide="analysis-stages">
                  {ANALYSIS_STAGES.map((key, i) => {
                    const isDone = i < completed
                    const isActive = i === completed && stage !== 'done'
                    return (
                      <li
                        key={key}
                        className={`analysis-stage${isDone ? ' is-done' : ''}${isActive ? ' is-active' : ''}`}
                        data-guide={`analysis-stage-${key}`}
                      >
                        <span className="analysis-dot" aria-hidden="true">
                          {isDone ? '✓' : isActive ? '…' : '○'}
                        </span>
                        {t(`analysis.stage.${key}`)}
                      </li>
                    )
                  })}
                </ol>
                {analysisProgress?.detail && (
                  <p className="hint" data-guide="analysis-detail">
                    {t('analysis.matchedTemplate', { name: analysisProgress.detail })}
                  </p>
                )}
                {stage === 'model' && <p className="hint">{t('analysis.modelWait')}</p>}
                {analysisProgress?.degraded && (
                  <p className="hint">{t('analysis.degraded')}</p>
                )}
              </div>
            )}
          </section>

          <section className="capture-section">
            <div className="sheet-section-head">
              <span className="section-title">{t('capture.historyTitle')}</span>
            </div>
            <p className="hint">{t('capture.historyHint')}</p>
            <ul className="rec-list" data-guide="history-recommendations">
              {recommended.map(({ task, project, reason }) => (
                <li key={task.id} className="rec-row">
                  <span className="rec-body">
                    <span className="rec-name">{task.name}</span>
                    <span className="rec-meta muted small">
                      {project.name} · {formatIso(task.date)} ·{' '}
                      {t(reason === 'match' ? 'capture.reasonMatch' : 'capture.reasonRecent')}
                    </span>
                  </span>
                  <button
                    className="btn xs"
                    onClick={() => startFromHistoryTask(task.id)}
                    data-guide="use-history-task"
                  >
                    {t('capture.useTask')}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <details className="capture-samples">
            <summary>{t('capture.samplesToggle')}</summary>
            <div className="sample-row">
              {SAMPLE_REQUIREMENTS.map((sample) => (
                <button
                  key={sample.label.en}
                  className="btn xs"
                  onClick={() => setRequirement(sample.text)}
                  data-guide="sample-requirement"
                >
                  {sample.label[lang]}
                </button>
              ))}
            </div>
          </details>
        </>
      )}

      {step === 'framework' && framework && (
        <>
          <section className="reading-note" data-guide="framework-source">
            <div className="reading-note-head">
              <strong>{t('framework.title')}</strong>
              <span className="muted small">{framework.analyserLabel}</span>
            </div>
            <p className="reading-template muted small" data-guide="ai-template">
              {t('build.template')} · <strong>{framework.templateId}</strong>
              {framework.templateHit.length > 0 && ` · ${framework.templateHit.join(', ')}`}
              {' · '}{t(`build.source.${framework.source}`)}
            </p>
            {framework.source !== 'model' && (
              <p className="hint">{t('framework.offlineHint')}</p>
            )}
            {framework.warnings.length > 0 && (
              <ul className="reading-warnings">
                {framework.warnings.map((key) => (
                  <li key={key}>{t(key)}</li>
                ))}
              </ul>
            )}
          </section>

          <div className="framework-nav" role="navigation" aria-label={t('framework.nav')} data-guide="framework-nav">
            {FRAMEWORK_SECTIONS.map((key, i) => (
              <button
                key={key}
                className={`sheet-rail-item${reviewed.includes(i) ? ' on' : ''}`}
                onClick={() => jumpToSection(i)}
                data-guide={`framework-nav-${i}`}
              >
                <span className="sheet-rail-index">{i + 1}</span>
                {t(key)}
              </button>
            ))}
          </div>

          {frameworkError && (
            <Alert tone="danger" title={t(frameworkError)} guide="framework-error" />
          )}

          <section
            className="framework-section"
            data-framework-section="0"
            ref={(el) => { sectionRefs.current[0] = el }}
          >
            <div className="sheet-section-head">
              <span className="section-title">{t('framework.goal')}</span>
            </div>
            <p className="hint">{t('framework.goalHint')}</p>
            <textarea
              rows={2}
              value={framework.goal}
              onChange={(e) => updateFramework({ goal: e.target.value })}
              className={frameworkError === 'framework.error.goal' ? 'is-invalid' : undefined}
              aria-invalid={frameworkError === 'framework.error.goal' || undefined}
              data-guide="framework-goal"
            />
            <label className="framework-subfield">
              <span>{t('framework.flow')}</span>
              <textarea
                rows={3}
                value={framework.flow}
                onChange={(e) => updateFramework({ flow: e.target.value })}
                placeholder={t('framework.flowHint')}
                data-guide="framework-flow"
              />
            </label>
            {framework.deadlineSource && (
              <p className="hint" data-guide="framework-deadline-source">
                {t('framework.deadlineSource')} “{framework.deadlineSource}”
              </p>
            )}
          </section>

          <section
            className="framework-section"
            data-framework-section="1"
            ref={(el) => { sectionRefs.current[1] = el }}
          >
            <div className="sheet-section-head">
              <span className="section-title">{t('framework.steps')}</span>
            </div>
            <div className="framework-steps" data-guide="framework-steps">
              {framework.steps.map((item, i) => (
                <div
                  className={`framework-step${drag?.from === i ? ' is-dragging' : ''}${
                    drag && drag.over === i && drag.from !== i ? ' is-drop-target' : ''
                  }`}
                  key={i}
                  ref={(el) => { stepRefs.current[i] = el }}
                  data-guide="framework-step"
                  data-step-index={i}
                  onDragOver={(e) => {
                    if (!drag) return
                    e.preventDefault()
                    e.dataTransfer.dropEffect = 'move'
                    if (drag.over !== i) setDrag({ from: drag.from, over: i })
                  }}
                  onDrop={(e) => {
                    if (!drag) return
                    e.preventDefault()
                    moveStep(drag.from, i, false)
                  }}
                >
                  <div className="framework-step-rail">
                    <button
                      type="button"
                      className="framework-step-grip"
                      draggable
                      onDragStart={(e) => onGripDragStart(i, e)}
                      onDragEnd={() => setDrag(null)}
                      onKeyDown={(e) => {
                        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
                        e.preventDefault()
                        moveStep(i, i + (e.key === 'ArrowUp' ? -1 : 1), true)
                      }}
                      title={t('framework.dragHandle')}
                      aria-label={`${i + 1}. ${t('framework.dragHandle')}`}
                      data-guide="framework-step-grip"
                      data-step-index={i}
                    >
                      <Icon name="grip" size={14} />
                    </button>
                    <span className="sheet-rail-index">{i + 1}</span>
                  </div>
                  <input
                    value={item.name}
                    placeholder={t('framework.stepName')}
                    onChange={(e) => updateFrameworkStep(i, { name: e.target.value })}
                    className={
                      frameworkError === 'framework.error.steps' && item.name.trim().length === 0
                        ? 'is-invalid'
                        : undefined
                    }
                    aria-invalid={
                      (frameworkError === 'framework.error.steps' && item.name.trim().length === 0) || undefined
                    }
                    data-guide="framework-step-name"
                  />
                  <input
                    value={item.details}
                    placeholder={t('framework.stepDetails')}
                    onChange={(e) => updateFrameworkStep(i, { details: e.target.value })}
                    data-guide="framework-step-details"
                  />
                  <button
                    className="icon-btn"
                    onClick={() => removeFrameworkStep(i)}
                    aria-label={t('common.delete')}
                    data-guide="framework-step-remove"
                  >
                    <Icon name="x" size={13} />
                  </button>
                  <div className="framework-step-meta" data-guide="framework-step-meta">
                    <div className="framework-step-owner-wrap">
                      <select
                        value={item.owner}
                        onChange={(e) => updateFrameworkStep(i, { owner: e.target.value })}
                        data-guide="framework-step-owner"
                        aria-label={t('framework.stepOwner')}
                      >
                        <option value="">{t('framework.stepOwner')}</option>
                        {/*
                          The analyser can pre-fill an owner name that is not in the
                          user list (someone mentioned in the email). Without this
                          fallback the select would show the blank option while state
                          still holding the name, so the value would silently appear
                          lost and could not be re-picked.
                        */}
                        {item.owner && !users.some((u) => u.name === item.owner) && (
                          <option value={item.owner}>{item.owner}</option>
                        )}
                        {users.map((u) => (
                          <option key={u.id} value={u.name}>
                            {u.name}
                          </option>
                        ))}
                      </select>
                      {users.length === 0 && (
                        <span className="muted small" data-guide="framework-no-users">
                          {t('framework.noUsers')}
                        </span>
                      )}
                    </div>
                    <DatePicker
                      value={item.due}
                      onChange={(iso) => updateFrameworkStep(i, { due: iso })}
                      min={day}
                      placeholder={t('framework.stepDue')}
                      label={t('framework.stepDue')}
                      guide="framework-step-due"
                    />
                    <input
                      value={item.dependsOn.map((n) => n + 1).join(',')}
                      placeholder={t('framework.stepAfter')}
                      title={t('framework.afterHint')}
                      onChange={(e) => updateFrameworkStep(i, {
                        dependsOn: Array.from(new Set(
                          e.target.value
                            .split(/[,，、]/)
                            .map((x) => Number(x.trim()) - 1)
                            .filter((n) => Number.isInteger(n) && n >= 0 && n < framework.steps.length && n !== i),
                        )).slice(0, 4),
                      })}
                      data-guide="framework-step-after"
                    />
                    <input
                      value={item.branch}
                      placeholder={t('framework.stepBranch')}
                      title={t('framework.conditionHint')}
                      onChange={(e) => updateFrameworkStep(i, { branch: e.target.value })}
                      data-guide="framework-step-branch"
                    />
                  </div>
                </div>
              ))}
            </div>
            {drag && drag.over !== drag.from && (
              <p className="hint drag-live" role="status" aria-live="polite" data-guide="framework-drag-status">
                {t('framework.dragMoving', { from: drag.from + 1, to: drag.over + 1 })}
              </p>
            )}
            <p className="hint framework-fields-hint">
              <Icon name="info" size={13} /> {t('framework.conditionHint')}
            </p>
            <button className="btn xs" onClick={addFrameworkStep} data-guide="framework-add-step">
              <Icon name="plus" size={13} /> {t('framework.addStep')}
            </button>
          </section>

          {(['outcomes', 'openQuestions'] as const).map((field, i) => (
            <section
              className="framework-section"
              key={field}
              data-framework-section={i + 2}
              ref={(el) => { sectionRefs.current[i + 2] = el }}
            >
              <div className="sheet-section-head">
                <span className="section-title">
                  {t(field === 'outcomes' ? 'framework.outcomes' : 'framework.openQuestions')}
                </span>
              </div>
              <p className="hint">
                {t(field === 'outcomes' ? 'framework.outcomesHint' : 'framework.questionsHint')}
              </p>
              <div className="framework-items" data-guide={`framework-${field}`}>
                {framework[field].length === 0 && (
                  <p className="hint">{t('framework.emptyList')}</p>
                )}
                {framework[field].map((value, index) => (
                  <div className="framework-item" key={index}>
                    <input
                      value={value}
                      placeholder={t(
                        field === 'outcomes' ? 'framework.outcomePlaceholder' : 'framework.questionPlaceholder',
                      )}
                      onChange={(e) => updateFrameworkItem(field, index, e.target.value)}
                      data-guide="framework-item-input"
                    />
                    <button
                      className="icon-btn"
                      onClick={() => removeFrameworkItem(field, index)}
                      aria-label={t('common.delete')}
                    >
                      <Icon name="x" size={13} />
                    </button>
                  </div>
                ))}
              </div>
              <button className="btn xs" onClick={() => addFrameworkItem(field)} data-guide="framework-add-item">
                <Icon name="plus" size={13} /> {t('framework.addItem')}
              </button>
            </section>
          ))}
        </>
      )}

      {step === 'understand' && reading && (
        <>
          <section className="readout-block" data-guide="readout">
            <div className="readout">
              <span className="label small">{t('understand.taskType')}</span>
              <span className="badge accent">{templateName}</span>
              {reading.hits.length > 0 && (
                <span className="muted small">· {t('understand.matched')} {reading.hits.join(', ')}</span>
              )}
            </div>

            <div className="readout" data-guide="deadline-readout">
              <span className="label small">{t('understand.deadline')}</span>
              <input
                type="date"
                className="inline-date"
                value={reading.deadline}
                onChange={(e) => useStore.setState({ reading: { ...reading, deadline: e.target.value, deadlineInferred: false } })}
                data-guide="reading-deadline"
              />
              {reading.deadlinePhrase && (
                <span className="muted small">
                  {t('understand.from')} “{reading.deadlinePhrase}”
                </span>
              )}
            </div>

            {reading.deadlineInferred && (
              <Alert tone="warn" title={t('understand.noDeadline')} />
            )}
            {reading.invalidDates.map((bad) => (
              <Alert
                key={bad.wouldBe}
                tone="danger"
                guide="guard-invalid-date"
                title={t('newTask.badDate', { date: bad.phrase })}
                fix={t('newTask.badDateFix')}
              >
                {bad.wouldBe}
              </Alert>
            ))}
          </section>

          <section data-guide="history-suggestions">
            <span className="label">{t('understand.suggestTitle')}</span>
            {reading.suggestions.length === 0 ? (
              <p className="hint">{t('understand.noSuggestion')}</p>
            ) : (
              <ul className="suggest-list">
                {reading.suggestions.map((m) => (
                  <li key={m.project.id} className="suggest-card">
                    <div className="suggest-main">
                      <span className="suggest-name">{m.project.name}</span>
                      <span className="suggest-why muted small">
                        {m.reasons.map((r) => t(r.key, r.params)).join(' · ')}
                      </span>
                    </div>
                    <span className="badge neutral tiny">{Math.round(m.score * 100)}%</span>
                    <button
                      className="btn xs primary"
                      onClick={() => useHistoryPlan(m.project.id)}
                      data-guide="use-structure"
                    >
                      {t('understand.useStructure')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {step === 'build' && plan && fit && (
        <>
          <div className="plan-head" data-guide="generated-plan">
            <span className="label">{t('build.title')}</span>
            <span className="badge neutral">
              {t('build.total', { n: plan.tasks.length, hours: Math.round(fit.requiredHours) })}
            </span>
            <span className="muted small">
              · {planSource === 'reused' ? t('build.sourceReused') : t('build.sourceGenerated')}
            </span>
          </div>

          {creationSource === 'ai' && emailReading && (
            <section className="reading-note" data-guide="ai-reading">
              <div className="reading-note-head">
                <strong>{t('build.aiSource')}</strong>
                <span className="muted small">
                  {emailReading.analyserLabel} · {t(`capture.lang.${emailReading.language}`)}
                </span>
              </div>
              {framework && (
                <button className="btn xs framework-back" onClick={backToFramework} data-guide="edit-framework">
                  {t('framework.editAgain')}
                </button>
              )}
              <p className="reading-template muted small" data-guide="ai-template">
                {t('build.template')} · <strong>{emailReading.templateId}</strong>
                {emailReading.templateHit.length > 0 && ` · ${emailReading.templateHit.join(', ')}`}
                {' · '}{t(`build.source.${emailReading.source}`)}
              </p>
              <ul className="reading-warnings">
                {emailReading.warnings.map((key) => (
                  <li key={key}>{t(key)}</li>
                ))}
              </ul>
            </section>
          )}
          {creationSource === 'history' && (
            <section className="reading-note" data-guide="history-source">
              <div className="reading-note-head">
                <strong>{t('build.historySource')}</strong>
                <span className="muted small">{t('confirm.newTaskNote')}</span>
              </div>
            </section>
          )}

          <section className={`fit fit-${fit.state}`} data-guide="feasibility">
            <div className="fit-head">
              <span className="label">{t('feasibility.title')}</span>
              <strong>{t(`feasibility.${fit.state}`)}</strong>
            </div>
            <div className="fit-figures">
              <span>
                {t('feasibility.required')} <b>{Math.round(fit.requiredHours)} h</b>
              </span>
              <span>
                {t('feasibility.available')} <b>{Math.round(fit.availableHours)} h</b>
              </span>
              <span>
                {t('feasibility.gap')}{' '}
                <b>{fit.gapHours > 0 ? `−${Math.round(fit.gapHours)}` : '0'} h</b>
              </span>
            </div>
            {fit.reasons.map((r, i) => (
              <p key={i} className="fit-reason">
                {t(r.key, r.params)}
              </p>
            ))}
            <p className="hint">{t('feasibility.caveat')}</p>
          </section>

          <ol className="step-list">
            {plan.tasks.map((task, i) => (
              <li key={task.id} className={`step-row st-${task.status}`}>
                <div className="step-line">
                  <span className="step-index mono">{i + 1}</span>
                  <span className="step-time mono">
                    {formatTime(task.startTime)}–{formatTime(task.endTime)}
                  </span>
                  <span className="step-main">
                    <span className="step-name">{task.name}</span>
                    {task.details && <span className="step-detail">{task.details}</span>}
                  </span>
                  <span className="step-date mono small muted">{formatIso(task.date)}</span>
                  <span className="badge neutral tiny">{tStatus(task.status)}</span>
                  <button
                    className="btn xs"
                    onClick={() => setInlineEdit(inlineEditId === task.id ? null : task.id)}
                  >
                    {inlineEditId === task.id ? t('common.close') : t('common.edit')}
                  </button>
                </div>
                {inlineEditId === task.id && inlineEditor(task)}
              </li>
            ))}
          </ol>

          <div className="row gap-8">
            <button className="btn" onClick={addDraftTask} data-guide="add-step">
              <Icon name="plus" size={13} strokeWidth={2} />
              {t('build.addTask')}
            </button>
            {startWith.length > 0 && (
              <span className="muted small">
                {t('build.startWith')} {startWith.map((x) => x.name).join(', ')}
              </span>
            )}
          </div>
        </>
      )}

      {step === 'confirm' && plan && fit && (
        <>
          <Field label={t('confirm.name')}>
            <input
              value={planName}
              onChange={(e) => setPlanName(e.target.value)}
              data-guide="plan-name"
            />
          </Field>

          <div className="field" data-guide="plan-target">
            <span className="label">{t('confirm.target')}</span>
            <div className="target-list">
              <label
                className={`target-option${planTarget.kind === 'new' && planTarget.projectKind === 'personal' ? ' on' : ''}`}
              >
                <input
                  type="radio"
                  name="plan-target"
                  checked={planTarget.kind === 'new' && planTarget.projectKind === 'personal'}
                  onChange={() => setPlanTarget({ kind: 'new', projectKind: 'personal' })}
                />
                <span>{t('confirm.newPersonal')}</span>
              </label>
              <label
                className={`target-option${planTarget.kind === 'new' && planTarget.projectKind === 'team' ? ' on' : ''}`}
              >
                <input
                  type="radio"
                  name="plan-target"
                  checked={planTarget.kind === 'new' && planTarget.projectKind === 'team'}
                  onChange={() => setPlanTarget({ kind: 'new', projectKind: 'team' })}
                />
                <span>{t('confirm.newTeam')}</span>
              </label>
              {visibleProjects.length > 0 && (
                <label className={`target-option${planTarget.kind === 'existing' ? ' on' : ''}`}>
                  <input
                    type="radio"
                    name="plan-target"
                    checked={planTarget.kind === 'existing'}
                    onChange={() => setPlanTarget({ kind: 'existing', projectId: visibleProjects[0].id })}
                  />
                  <span>{t('confirm.existing')}</span>
                  {planTarget.kind === 'existing' && (
                    <select
                      value={planTarget.projectId}
                      onChange={(e) => setPlanTarget({ kind: 'existing', projectId: e.target.value })}
                      data-guide="existing-project"
                    >
                      {visibleProjects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  )}
                </label>
              )}
            </div>
          </div>

          <section className="confirm-summary" data-guide="confirm-summary">
            <p>{t('confirm.summary', { n: plan.tasks.length, date: formatIso(plan.deadline) })}</p>
            <p className={`fit-line fit-${fit.state}`}>{t(`feasibility.${fit.state}`)}</p>
            {planSourceProjectId && (
              <p className="muted small">
                {t('build.sourceReused')} ·{' '}
                {projects.find((p) => p.id === planSourceProjectId)?.name ?? ''}
              </p>
            )}
          </section>
        </>
      )}

      {step === 'brief' && (
        <BriefPanel
          onConfirm={() => {
            /* Order is deliberate: merge, save, then hand the file over. If
               the write was refused the flow stays open with the storage
               banner, and no brief ships ahead of its data. */
            applyBriefIntoPlan()
            savePlan()
            const after = useStore.getState()
            if (after.newTaskOpen || after.storageFailed) return
            /* savePlan closes the wizard, so the panel itself is gone; the
               snapshot the brief held is the very data that was saved. */
            const snapshot = brief
            const ctx: BriefContext = {
              ownerName: (id) => users.find((u) => u.id === id)?.name ?? '',
              dateLabel: (iso) => formatIso(iso),
              labels: {
                subject: t('brief.subject'),
                greeting: t('brief.greeting', { name: snapshot.projectName }),
                closing: t('brief.closing'),
                owner: t('brief.ownerWord'),
                due: t('brief.dueWord'),
                depends: t('brief.dependsWord'),
                joiner: t('brief.joiner'),
              },
            }
            downloadBrief(snapshot, ctx, day)
          }}
        />
      )}
    </Dialog>
  )
}
