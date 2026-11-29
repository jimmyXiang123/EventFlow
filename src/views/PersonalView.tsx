/* Personal — "Choose project", then the plan and its analysis. */

import { useMemo, useState } from 'react'
import { useStore } from '../state/projectStore'
import { useT } from '../i18n/useT'
import { Avatar, EmptyState, StatusBadge, StatusSelect } from '../components/ui'
import { LikeButton } from '../components/motion'
import { Icon } from '../components/Icon'
import { analyseDependencies } from '../lib/planner'
import { canUpdateStatus, projectsWithMyTasks } from '../lib/access'
import { TODAY } from '../lib/seed'
import type { Task } from '../domain/types'

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}
const hoursOf = (task: Task) => (minutes(task.endTime) - minutes(task.startTime)) / 60

/* Upcoming work first, soonest at the top; what is already past follows, newest first. */
const byWhen = (a: { task: Task }, b: { task: Task }) => {
  const aPast = a.task.date < TODAY
  const bPast = b.task.date < TODAY
  if (aPast !== bPast) return aPast ? 1 : -1
  const byDate = a.task.date.localeCompare(b.task.date)
  if (byDate !== 0) return aPast ? -byDate : byDate
  return a.task.startTime.localeCompare(b.task.startTime)
}

export function PersonalView() {
  const projects = useStore((s) => s.projects)
  const openId = useStore((s) => s.personalProjectId)
  const setPersonalProject = useStore((s) => s.setPersonalProject)
  const toggleFavourite = useStore((s) => s.toggleFavourite)
  const openTaskEditor = useStore((s) => s.openTaskEditor)
  const setTaskStatus = useStore((s) => s.setTaskStatus)
  const openNewTask = useStore((s) => s.openNewTask)
  const setPage = useStore((s) => s.setPage)
  const setTeamProject = useStore((s) => s.setTeamProject)
  const setTeamTab = useStore((s) => s.setTeamTab)
  const users = useStore((s) => s.users)
  const currentUserId = useStore((s) => s.currentUserId)
  const { t, formatIso, formatDate, formatTime } = useT()

  const personal = useMemo(
    () => projectsWithMyTasks(currentUserId, projects),
    [currentUserId, projects],
  )
  const open = openId ? (personal.find((p) => p.id === openId) ?? null) : null

  const [filter, setFilter] = useState('all')
  const [showAll, setShowAll] = useState(false)
  const [openHours, setOpenHours] = useState(false)
  const [openProjects, setOpenProjects] = useState(false)

  const visible = filter === 'all' ? personal : personal.filter((p) => p.id === filter)
  const myCards = visible
    .flatMap((project) =>
      project.tasks
        .filter((task) => task.ownerId === currentUserId)
        .map((task) => ({ task, project })),
    )
    .sort(byWhen)

  const openInTeam = (taskId: string, projectId: string) => {
    setTeamProject(projectId)
    setTeamTab('tasks')
    setPage('team')
    openTaskEditor(taskId)
  }

  const owner = (id: string) => users.find((u) => u.id === id)

  const summary = useMemo(() => {
    const mine = personal.map((project) => ({
      project,
      tasks: project.tasks.filter((task) => task.ownerId === currentUserId),
    }))
    const tasks = mine.flatMap((entry) => entry.tasks)
    const nextDeadline = personal
      .map((p) => p.endDate)
      .filter((d) => d >= TODAY)
      .sort()[0]

    const hoursByProject = mine
      .map(({ project, tasks: own }) => ({
        id: project.id,
        name: project.name,
        hours: Math.round(own.reduce((sum, task) => sum + hoursOf(task), 0) * 10) / 10,
      }))
      .sort((a, b) => b.hours - a.hours)

    return {
      projects: personal.length,
      tasks: tasks.length,
      open: tasks.filter((x) => x.status !== 'done').length,
      nextDeadline: nextDeadline ?? null,
      hoursByProject,
      maxHours: Math.max(1, ...hoursByProject.map((p) => p.hours)),
      totalHours: hoursByProject.reduce((sum, p) => sum + p.hours, 0),
    }
  }, [personal, currentUserId])

  const analysis = useMemo(() => {
    if (!open) return null
    const insightMap = analyseDependencies(open.tasks, TODAY)
    const totalHours = open.tasks.reduce((sum, task) => sum + hoursOf(task), 0)

    const byDay = new Map<string, number>()
    for (const task of open.tasks) {
      byDay.set(task.date, (byDay.get(task.date) ?? 0) + hoursOf(task))
    }
    const days = [...byDay.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, hours]) => ({ date, hours: Math.round(hours * 10) / 10 }))

    const doneIds = new Set(open.tasks.filter((t) => t.status === 'done').map((t) => t.id))
    const ranked = open.tasks
      .filter((task) => task.status !== 'done')
      .map((task) => ({
        id: task.id,
        name: task.name,
        affects: (insightMap.get(task.id)?.affects ?? []).filter((id) => !doneIds.has(id)).length,
      }))
      .sort((a, b) => b.affects - a.affects)
    const bottleneck = ranked.length > 0 && ranked[0].affects > 0 ? ranked[0] : null

    const ready = open.tasks.filter((task) => {
      if (task.status === 'done') return false
      return (insightMap.get(task.id)?.blockedBy.length ?? 0) === 0
    })

    return {
      count: open.tasks.length,
      hours: Math.round(totalHours * 10) / 10,
      span: days.length,
      days,
      maxDayHours: Math.max(1, ...days.map((d) => d.hours)),
      bottleneck,
      ready,
    }
  }, [open])

  if (open && analysis) {
    const doneCount = open.tasks.filter((task) => task.status === 'done').length
    const slack = Math.round(analysis.span * 6 - analysis.hours)
    return (
      <>
        <div className="page-head">
          <div className="head-main">
            <div className="row gap-8">
              <button className="btn xs ghost" onClick={() => setPersonalProject(null)}>
                <Icon name="chevron-left" size={13} strokeWidth={2} />
                {t('personal.back')}
              </button>
              <h1>{open.name}</h1>
            </div>
            <div className="chips">
              <span className="chip mono">
                {formatIso(open.startDate)} → {formatIso(open.endDate)}
              </span>
              <span className="chip">{t('common.tasks', { n: analysis.count })}</span>
              <span className="chip">
                {t('personal.analysisHours')} {analysis.hours} h
              </span>
            </div>
          </div>
          <div className="head-actions">
            <button
              className={`btn icon${open.favourite ? ' primary' : ''}`}
              onClick={() => toggleFavourite(open.id)}
              title={open.favourite ? t('personal.unfavourite') : t('personal.favourite')}
              aria-label={open.favourite ? t('personal.unfavourite') : t('personal.favourite')}
              aria-pressed={open.favourite}
              data-guide="favourite"
            >
              <Icon name={open.favourite ? 'star-filled' : 'star'} size={14} />
            </button>
            <button className="btn" onClick={openNewTask} data-guide="add-tasks">
              <Icon name="plus" size={13} strokeWidth={2} />
              {t('home.createTask')}
            </button>
          </div>
        </div>

        <div className="panel-grid">
          <section className="card" data-guide="personal-plan">
            <div className="card-head">
              <h2>{t('personal.plan')}</h2>
              <span className="muted small">
                {t('common.tasks', { n: analysis.count })} ·{' '}
                {t('personal.doneCount', { n: doneCount, total: analysis.count })}
              </span>
            </div>
            {open.tasks.length === 0 ? (
              <EmptyState>{t('personal.empty')}</EmptyState>
            ) : (
              <ul className="task-list">
                {open.tasks.map((task) => (
                  <li key={task.id}>
                    <div
                      className="task-row"
                      role="button"
                      tabIndex={0}
                      onClick={() => openTaskEditor(task.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          openTaskEditor(task.id)
                        }
                      }}
                      data-guide="task-row"
                    >
                      <span className="task-when mono">
                        {formatDate(task.date)}
                        <span className="muted">
                          {' '}
                          {formatTime(task.startTime)}–{formatTime(task.endTime)}
                        </span>
                      </span>
                      <span className="task-body">
                        <span className="task-name">{task.name}</span>
                      </span>
                      <span className="task-side" onClick={(e) => e.stopPropagation()}>
                        <span className="task-status" data-guide="task-row-status">
                          <StatusSelect
                            value={task.status}
                            onChange={(status) => setTaskStatus(task.id, status)}
                            disabled={!canUpdateStatus(currentUserId, open, task)}
                          />
                        </span>
                        {task.dependsOn.length > 0 && (
                          <span className="badge neutral tiny" title={t('task.dependsOn')}>
                            <Icon name="link" size={11} strokeWidth={2} />
                            {task.dependsOn.length}
                          </span>
                        )}
                        {owner(task.ownerId) && (
                          <Avatar
                            initials={owner(task.ownerId)!.initials}
                            id={task.ownerId}
                            title={owner(task.ownerId)!.name}
                          />
                        )}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <LikeButton />
          </section>

          <aside className="card" data-guide="analysis-panel">
            <div className="card-head">
              <h2>{t('personal.analysis')}</h2>
            </div>
            <dl className="stat-list">
              <div>
                <dt>{t('personal.analysisTasks')}</dt>
                <dd>{analysis.count}</dd>
              </div>
              <div>
                <dt>{t('personal.analysisHours')}</dt>
                <dd>{analysis.hours} h</dd>
              </div>
              <div>
                <dt>{t('personal.analysisSpan')}</dt>
                <dd>{analysis.span}</dd>
              </div>
            </dl>

            <p className="analysis-line">
              {t(slack < 0 ? 'analysis.overloaded' : 'analysis.tight', {
                hours: Math.round(analysis.hours),
                days: analysis.span,
                slack: Math.abs(slack),
              })}
            </p>

            <div className="rail-block">
              <div className="label small">{t('personal.hoursByDay')}</div>
              <ul className="bar-list">
                {analysis.days.map((d) => (
                  <li key={d.date}>
                    <span className="bar-name mono">{formatDate(d.date)}</span>
                    <span className="bar-track">
                      <i
                        className="personal"
                        style={{ width: `${(d.hours / analysis.maxDayHours) * 100}%` }}
                      />
                    </span>
                    <span className="bar-value mono">{d.hours} h</span>
                  </li>
                ))}
              </ul>
            </div>

            {analysis.bottleneck && (
              <div className="rail-block">
                <div className="label small">{t('personal.analysisBottleneck')}</div>
                <button
                  className="mini-row two"
                  onClick={() => openTaskEditor(analysis.bottleneck!.id)}
                >
                  <span className="mini-body">
                    <span className="mini-name">{analysis.bottleneck.name}</span>
                    <span className="mini-meta muted small">
                      {t('team.affects')} {analysis.bottleneck.affects}
                    </span>
                  </span>
                  <span className="badge warn tiny">
                    <Icon name="link" size={11} strokeWidth={2} />
                    {analysis.bottleneck.affects}
                  </span>
                </button>
              </div>
            )}

            <div className="rail-block">
              <div className="label small">{t('personal.readyNext')}</div>
              {analysis.ready.length === 0 ? (
                <div className="hint">{t('personal.nothingReady')}</div>
              ) : (
                <ul className="mini-list">
                  {analysis.ready.slice(0, 3).map((task) => (
                    <li key={task.id}>
                      <button className="mini-row two" onClick={() => openTaskEditor(task.id)}>
                        <span className="mini-body">
                          <span className="mini-name">{task.name}</span>
                          <span className="mini-meta muted small mono">
                            {formatDate(task.date)} · {formatTime(task.startTime)}
                          </span>
                        </span>
                        <StatusBadge status={task.status} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="page-head">
        <div className="head-main">
          <h1>{t('personal.heading')}</h1>
          <div className="head-tools">
            <div className="chips">
              <span className="chip">
                {t('personal.totalProjects')} · {summary.projects}
              </span>
              <span className="chip">
                {t('personal.totalTasks')} · {summary.tasks}
              </span>
            </div>
          </div>
        </div>
        <div className="head-actions">
          <button className="btn primary" onClick={openNewTask} data-guide="create-task"
            data-magnetic>
            <Icon name="plus" size={13} strokeWidth={2} />
            {t('home.createTask')}
          </button>
        </div>
      </div>

      <section className="card" data-guide="personal-summary">
        <div className="summary-strip">
          <div>
            <span className="summary-value">{summary.projects}</span>
            <span className="summary-label">{t('personal.totalProjects')}</span>
          </div>
          <div>
            <span className="summary-value">{summary.tasks}</span>
            <span className="summary-label">{t('personal.totalTasks')}</span>
          </div>
          <div>
            <span className="summary-value accent">{summary.open}</span>
            <span className="summary-label">{t('personal.openTasks')}</span>
          </div>
          <div>
            <span className="summary-value">
              {summary.nextDeadline ? formatIso(summary.nextDeadline) : '—'}
            </span>
            <span className="summary-label">{t('personal.nextDeadline')}</span>
          </div>
        </div>
      </section>

      <section className="card" data-guide="personal-tasks">
        <div className="card-head">
          <h2>{t('personal.myTasks')}</h2>
          <div className="row gap-8">
            <select
              className="project-select"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              aria-label={t('personal.title')}
              data-guide="personal-project"
            >
              <option value="all">{t('personal.allProjects')}</option>
              {personal.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <span className="muted small">{t('common.tasks', { n: myCards.length })}</span>
          </div>
        </div>
        {myCards.length === 0 ? (
          <EmptyState>{t('personal.noTasks')}</EmptyState>
        ) : (
          <>
            <div className="task-grid">
              {(showAll ? myCards : myCards.slice(0, 6)).map(({ task, project }) => (
              <button
                className="task-card"
                key={task.id}
                onClick={() => openInTeam(task.id, project.id)}
                data-guide="personal-task"
              >
                <span className="task-card-top">
                  <span className="task-card-when mono">
                    {formatDate(task.date)} · {formatTime(task.startTime)}
                  </span>
                  <StatusBadge status={task.status} />
                </span>
                <span className="task-card-name">{task.name}</span>
                <span className="task-card-project">{project.name}</span>
                </button>
              ))}
            </div>
            {myCards.length > 6 && (
              <div className="card-foot">
                <button
                  className="link"
                  onClick={() => setShowAll((v) => !v)}
                  aria-expanded={showAll}
                  data-guide="toggle-all-tasks"
                >
                  {showAll ? t('personal.showLess') : t('personal.showAll', { n: myCards.length })}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {personal.length > 0 && (
        <section className="card" data-guide="personal-hours">
          <button
            className="section-toggle"
            onClick={() => setOpenHours((v) => !v)}
            aria-expanded={openHours}
            data-guide="toggle-hours"
          >
            <span className="section-title">{t('home.byProject')}</span>
            <span className="toggle-chevron" aria-hidden="true">
              <Icon name={openHours ? 'chevron-up' : 'chevron-down'} size={14} strokeWidth={2} />
            </span>
          </button>
          {openHours && (
          <div className="rail-block">
            <ul className="bar-list cols">
              {summary.hoursByProject.map((p) => (
                <li key={p.id}>
                  <span className="bar-name" title={p.name}>
                    {p.name}
                  </span>
                  <span className="bar-track">
                    <i
                      className="personal"
                      style={{ width: `${(p.hours / summary.maxHours) * 100}%` }}
                    />
                  </span>
                  <span className="bar-value mono">{p.hours} h</span>
                </li>
              ))}
            </ul>
            <div className="hint">
              {t('history.hoursPlanned', { n: Math.round(summary.totalHours) })} ·{' '}
              {t('personal.myProjects')} {summary.projects}
            </div>
          </div>
          )}
        </section>
      )}

      {personal.length === 0 ? (
        <EmptyState>{t('personal.empty')}</EmptyState>
      ) : (
        <>
          <button
            className="section-toggle"
            onClick={() => setOpenProjects((v) => !v)}
            aria-expanded={openProjects}
            data-guide="toggle-projects"
          >
            <span className="section-title">{t('personal.myProjects')}</span>
            <span className="toggle-chevron" aria-hidden="true">
              <Icon name={openProjects ? 'chevron-up' : 'chevron-down'} size={14} strokeWidth={2} />
            </span>
          </button>
          {openProjects && (
          <div className="project-grid" data-guide="project-cards">
          {personal.map((project) => {
            const mine = project.tasks.filter((x) => x.ownerId === currentUserId)
            const done = mine.filter((x) => x.status === 'done').length
            return (
              <article className="project-card" key={project.id}>
                <header>
                  <span className="project-date mono">{formatIso(project.endDate)}</span>
                  <button
                    className={`icon-btn star-btn${project.favourite ? ' on' : ''}`}
                    onClick={() => toggleFavourite(project.id)}
                    title={project.favourite ? t('personal.unfavourite') : t('personal.favourite')}
                    aria-label={project.favourite ? t('personal.unfavourite') : t('personal.favourite')}
                    aria-pressed={project.favourite}
                  >
                    <Icon name={project.favourite ? 'star-filled' : 'star'} size={15} />
                  </button>
                </header>
                <button className="project-open" onClick={() => setPersonalProject(project.id)}>
                  <span className="project-name">{project.name}</span>
                  <ul className="project-tasks">
                    {mine.slice(0, 4).map((task) => (
                      <li key={task.id}>
                        <span className={`dot st-${task.status}`} aria-hidden="true" />
                        <span className="task-name">{task.name}</span>
                      </li>
                    ))}
                    {mine.length > 4 && (
                      <li className="more muted small">+{mine.length - 4}</li>
                    )}
                  </ul>
                </button>
                <footer>
                  <span className="muted small">
                    {done}/{mine.length}
                  </span>
                  <span className="muted small mono">{formatIso(project.startDate)}</span>
                </footer>
              </article>
            )
          })}
          </div>
          )}
        </>
      )}

    </>
  )
}
