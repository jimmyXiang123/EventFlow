/* Home — the day plan. */

import { useMemo } from 'react'
import { useStore } from '../state/projectStore'
import { useT } from '../i18n/useT'
import { Avatar, EmptyState, ProgressBar, StatusBadge, StatusSelect } from '../components/ui'
import { canUpdateStatus, projectsFor } from '../lib/access'
import { Icon } from '../components/Icon'
import { TODAY } from '../lib/seed'
import { addDays, daysBetween } from '../lib/sourceAnalyser'
import type { ProjectKind, Task, TaskStatus } from '../domain/types'

function minutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}

const hoursOf = (task: Task) => (minutes(task.endTime) - minutes(task.startTime)) / 60

export function HomeView() {
  const day = useStore((s) => s.day)
  const projects = useStore((s) => s.projects)
  const users = useStore((s) => s.users)
  const currentUserId = useStore((s) => s.currentUserId)
  const stepDay = useStore((s) => s.stepDay)
  const setDay = useStore((s) => s.setDay)
  const openNewTask = useStore((s) => s.openNewTask)
  const openTaskEditor = useStore((s) => s.openTaskEditor)
  const setTaskStatus = useStore((s) => s.setTaskStatus)
  const setPage = useStore((s) => s.setPage)
  const setPersonalProject = useStore((s) => s.setPersonalProject)
  const setTeamProject = useStore((s) => s.setTeamProject)
  const setTeamTab = useStore((s) => s.setTeamTab)
  const { t, formatLong, formatTime, formatDate } = useT()

/* Account isolation: everything on Home is drawn from projects this person is related to. */
  const visible = useMemo(
    () => projectsFor(currentUserId, projects),
    [currentUserId, projects],
  )

  const rows = useMemo(() => {
    const out: Array<{
      task: Task
      projectId: string
      projectName: string
      projectKind: ProjectKind
    }> = []
    for (const project of visible) {
      for (const task of project.tasks) {
        if (task.date === day) {
          out.push({
            task,
            projectId: project.id,
            projectName: project.name,
            projectKind: project.kind,
          })
        }
      }
    }
    return out.sort((a, b) => a.task.startTime.localeCompare(b.task.startTime))
  }, [visible, day])

  const owner = (id: string) => users.find((u) => u.id === id)

  const canMove = (projectId: string, task: Task) => {
    const project = visible.find((p) => p.id === projectId)
    return !project || canUpdateStatus(currentUserId, project, task)
  }

  const totals = useMemo(() => {
    const planned = rows.reduce((sum, r) => sum + hoursOf(r.task), 0)
    const done = rows.filter((r) => r.task.status === 'done').length
    const byProject = new Map<string, { name: string; hours: number; kind: ProjectKind }>()
    for (const row of rows) {
      const entry = byProject.get(row.projectId) ?? {
        name: row.projectName,
        hours: 0,
        kind: row.projectKind,
      }
      entry.hours += hoursOf(row.task)
      byProject.set(row.projectId, entry)
    }
    const breakdown = [...byProject.entries()]
      .map(([id, v]) => ({ id, ...v, hours: Math.round(v.hours * 10) / 10 }))
      .sort((a, b) => b.hours - a.hours)
    return {
      planned: Math.round(planned * 10) / 10,
      done,
      still: rows.length - done,
      breakdown,
      maxHours: Math.max(1, ...breakdown.map((b) => b.hours)),
    }
  }, [rows])

  const upcoming = useMemo(() => {
    const out: Array<{ task: Task; projectName: string; days: number }> = []
    /*
     * Overdue work belongs here too. While a Needs Attention card one column
     * away listed five late tasks, this list used to open empty ("Nothing in
     * the next few days") — two neighbours contradicting each other. Late
     * days are negative, so they sort to the front.
     */
    for (const project of visible) {
      for (const task of project.tasks) {
        if (task.status === 'done') continue
        if (task.date < day) {
          out.push({ task, projectName: project.name, days: daysBetween(day, task.date) })
          continue
        }
        for (let i = 1; i <= 3; i += 1) {
          if (task.date === addDays(day, i)) out.push({ task, projectName: project.name, days: i })
        }
      }
    }
    return out
      .sort((a, b) => a.days - b.days || a.task.startTime.localeCompare(b.task.startTime))
      .slice(0, 6)
  }, [visible, day])

  const inPlay = useMemo(() => {
    const ids = [...new Set(rows.map((r) => r.projectId))]
    return ids
      .map((id) => {
        const project = visible.find((p) => p.id === id)
        if (!project) return null
        const done = project.tasks.filter((x) => x.status === 'done').length
        return {
          id,
          name: project.name,
          kind: project.kind,
          done,
          total: project.tasks.length,
          pct: project.tasks.length === 0 ? 0 : Math.round((done / project.tasks.length) * 100),
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.pct - a.pct)
  }, [rows, visible])

  const attention = useMemo(() => {
    const out: Array<{
      task: Task
      projectId: string
      projectName: string
      projectKind: ProjectKind
      late: number
    }> = []
    for (const project of visible) {
      for (const task of project.tasks) {
        if (task.status === 'done') continue
        const late = Math.round(
          (new Date(`${TODAY}T00:00:00`).getTime() - new Date(`${task.date}T00:00:00`).getTime()) /
            86_400_000,
        )
        const flagged = task.status === 'blocked' || task.status === 'at_risk' || late > 0
        if (!flagged) continue
        out.push({
          task,
          projectId: project.id,
          projectName: project.name,
          projectKind: project.kind,
          late,
        })
      }
    }
    const rank = (s: Task['status']) => (s === 'blocked' ? 0 : s === 'at_risk' ? 1 : 2)
    return out
      .sort((a, b) => rank(a.task.status) - rank(b.task.status) || b.late - a.late)
      .slice(0, 5)
  }, [visible])

  const openProject = (id: string, kind: ProjectKind) => {
    if (kind === 'personal') {
      setPersonalProject(id)
      setPage('personal')
    } else {
      setTeamProject(id)
      setTeamTab('overview')
      setPage('team')
    }
  }

  return (
    <>
      <div className="page-head">
        <div className="head-main">
          <div className="day-switch">
            <button className="btn xs" onClick={() => stepDay(-1)} aria-label={t('home.prevDay')}>
              <Icon name="chevron-left" size={13} strokeWidth={2} />
            </button>
            <h1 data-guide="day-title">{formatLong(day)}</h1>
            <button className="btn xs" onClick={() => stepDay(1)} aria-label={t('home.nextDay')}>
              <Icon name="chevron-right" size={13} strokeWidth={2} />
            </button>
            {day !== TODAY && (
              <button
                className="btn xs jump-today"
                onClick={() => setDay(TODAY)}
                data-guide="back-to-today"
              >
                {t('home.backToToday')}
              </button>
            )}
          </div>
          <div className="chips">
            <span className="chip">{t('home.scheduled', { n: rows.length })}</span>
            {rows.length > 0 && (
              <span className="chip">{t('home.hours', { n: totals.planned })}</span>
            )}
            {rows.length > 0 && (
              <span className="chip">
                {t('home.doneOf', { done: totals.done, total: rows.length })}
              </span>
            )}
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

      <div className="home-grid">
        <div className="stack">
          <section className="card" data-guide="timeline">
          <div className="card-head">
            <h2>{t('home.timeline')}</h2>
          </div>
          {rows.length === 0 ? (
            <EmptyState>{t('home.empty')}</EmptyState>
          ) : (
            <ol className="timeline">
              {rows.map(({ task, projectId, projectName, projectKind }) => (
                <li key={task.id}>
                  <div className="tl-row">
                    <button className="tl-open" onClick={() => openTaskEditor(task.id)}>
                      <span className="tl-time mono">
                        {formatTime(task.startTime)} – {formatTime(task.endTime)}
                      </span>
                      <span className="tl-body">
                        <span className="tl-name">{task.name}</span>
                        <span className="tl-meta">{t('home.from', { project: projectName })}</span>
                      </span>
                    </button>
                    <span className="tl-side">
                      <span className={`badge tiny ${projectKind === 'team' ? 'accent' : 'neutral'}`}>
                        {t(`kind.${projectKind}`)}
                      </span>
                      <StatusSelect
                        value={task.status}
                        onChange={(status: TaskStatus) => setTaskStatus(task.id, status)}
                        disabled={!canMove(projectId, task)}
                      />
                      {owner(task.ownerId) && (
                        <Avatar
                          initials={owner(task.ownerId)!.initials}
                          id={task.ownerId}
                          title={owner(task.ownerId)!.name}
                        />
                      )}
                      <button
                        type="button"
                        className="icon-btn"
                        title={t('home.projectsInPlay')}
                        aria-label={`${t('home.projectsInPlay')}: ${projectName}`}
                        onClick={() => openProject(projectId, projectKind)}
                      >
                        <Icon name="chevron-right" size={14} strokeWidth={2} />
                      </button>
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          )}
          </section>

          <section className="card" data-guide="attention">
            <div className="card-head">
              <h2>{t('home.attention')}</h2>
              {attention.length > 0 && (
                <span className="badge warn tiny">{attention.length}</span>
              )}
            </div>
            {attention.length === 0 ? (
              <EmptyState>{t('home.noAttention')}</EmptyState>
            ) : (
              <ul className="mini-list">
                {attention.map(({ task, projectId, projectName, projectKind, late }) => (
                  <li key={task.id}>
                    <button className="mini-row" onClick={() => openTaskEditor(task.id)}>
                      <span className="mini-when">
                        <span className="mini-day mono">{formatDate(task.date)}</span>
                        <span className="mini-date muted small">{t(`kind.${projectKind}`)}</span>
                      </span>
                      <span className="mini-body">
                        <span className="mini-name">{task.name}</span>
                        <span className="mini-meta muted small">
                          <span
                            className="linkish"
                            onClick={(e) => {
                              e.stopPropagation()
                              openProject(projectId, projectKind)
                            }}
                          >
                            {projectName}
                          </span>
                        </span>
                      </span>
                      <span className="mini-side">
                        {late > 0 && (
                          <span className="badge danger tiny">{t('home.overdueBy', { n: late })}</span>
                        )}
                        <StatusBadge status={task.status} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="rail" data-guide="day-rail">
          <section className="card rail-card">
            <div className="card-head">
              <h2>{t('home.glance')}</h2>
            </div>
            <div className="rail-stats">
              <div>
                <span className="rail-value">{rows.length}</span>
                <span className="rail-label">{t('home.scheduled', { n: '' }).trim()}</span>
              </div>
              <div>
                <span className="rail-value">{totals.planned} h</span>
                <span className="rail-label">{t('home.hours', { n: '' }).trim()}</span>
              </div>
              <div>
                <span className="rail-value accent">{totals.still}</span>
                <span className="rail-label">{t('home.remaining')}</span>
              </div>
            </div>

            {totals.breakdown.length > 0 && (
              <div className="rail-block">
                <div className="label small">{t('home.byProject')}</div>
                <ul className="bar-list">
                  {totals.breakdown.map((b) => (
                    <li key={b.id}>
                      <span className="bar-name" title={b.name}>
                        {b.name}
                      </span>
                      <span className="bar-track">
                        <i
                          className={b.kind === 'team' ? 'team' : 'personal'}
                          style={{ width: `${(b.hours / totals.maxHours) * 100}%` }}
                        />
                      </span>
                      <span className="bar-value mono">{b.hours} h</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="card rail-card">
            <div className="card-head">
              <h2>{t('home.comingUp')}</h2>
            </div>
            {upcoming.length === 0 ? (
              <EmptyState>{t('home.noUpcoming')}</EmptyState>
            ) : (
              <ul className="mini-list">
                {upcoming.map(({ task, projectName, days }) => (
                  <li key={`${task.id}-${task.status}`}>
                    <button className="mini-row" onClick={() => openTaskEditor(task.id)}>                      <span className="mini-when">
                        <span className="mini-day mono">
                          {days < 0
                            ? t('home.lateWord', { n: -days })
                            : days === 1
                              ? t('home.todayWord')
                              : t('home.inDays', { n: days })}
                        </span>
                        <span className="mini-date mono muted">{formatDate(task.date)}</span>
                      </span>
                      <span className="mini-body">
                        <span className="mini-name">{task.name}</span>
                        <span className="mini-meta muted small">{projectName}</span>
                      </span>
                      <StatusBadge status={task.status} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card rail-card">
            <div className="card-head">
              <h2>{t('home.projectsInPlay')}</h2>
            </div>
            {inPlay.length === 0 ? (
              <EmptyState>{t('home.noUpcoming')}</EmptyState>
            ) : (
              <ul className="mini-list">
                {inPlay.map((p) => (
                  <li key={p.id}>
                    <button className="mini-row two" onClick={() => openProject(p.id, p.kind)}>
                      <span className="mini-body">
                        <span className="mini-name">{p.name}</span>
                        <span className="mini-meta muted small">
                          {p.done}/{p.total} · {t(`kind.${p.kind}`)}
                        </span>
                      </span>
                      <span className="mini-progress">
                        <ProgressBar pct={p.pct} label={`${p.pct}%`} size="sm" />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </>
  )
}
