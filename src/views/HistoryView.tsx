/* History — the reuse table (Figure 5). */

import { useMemo, useState } from 'react'
import { useStore } from '../state/projectStore'
import { useT } from '../i18n/useT'
import { EmptyState, ProgressBar } from '../components/ui'
import { Icon } from '../components/Icon'
import { TODAY } from '../lib/seed'
import { addDays, daysBetween } from '../lib/sourceAnalyser'
import { projectsFor, relationOf } from '../lib/access'

export function HistoryView() {
  const allProjects = useStore((s) => s.projects)
  const currentUserId = useStore((s) => s.currentUserId)
/* The archive is "my history", so it is scoped the same way Team is: projects I created or work in. */
  const projects = useMemo(
    () => projectsFor(currentUserId, allProjects),
    [currentUserId, allProjects],
  )

  const query = useStore((s) => s.historyQuery)
  const setQuery = useStore((s) => s.setHistoryQuery)
  const toggleFavourite = useStore((s) => s.toggleFavourite)
  const setPage = useStore((s) => s.setPage)
  const setTeamProject = useStore((s) => s.setTeamProject)
  const setTeamTab = useStore((s) => s.setTeamTab)
  const openNewTask = useStore((s) => s.openNewTask)
  const openImport = useStore((s) => s.openImport)
  const deleteProject = useStore((s) => s.deleteProject)
  /* One row asks at a time; opening the ask is the only way to delete. */
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const { t, formatIso, formatDate } = useT()

  const relationLabel = (project: (typeof projects)[number]) => {
    const relation = relationOf(currentUserId, project)
    return relation ? t(`relation.${relation}`) : '—'
  }

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = q.length === 0 ? projects : projects.filter((p) => p.name.toLowerCase().includes(q))
    return [...filtered].sort((a, b) => {
      if (a.favourite !== b.favourite) return a.favourite ? -1 : 1
      return b.lastOpened.localeCompare(a.lastOpened)
    })
  }, [projects, query])

  const open = (id: string) => {
    if (!projects.some((p) => p.id === id)) return
    setTeamProject(id)
    setTeamTab('overview')
    setPage('team')
  }

  const recent = useMemo(
    () => [...projects].sort((a, b) => b.lastOpened.localeCompare(a.lastOpened)).slice(0, 5),
    [projects],
  )

  const endingSoon = useMemo(
    () =>
      projects
        .filter((p) => p.endDate >= TODAY && p.endDate <= addDays(TODAY, 14))
        .sort((a, b) => a.endDate.localeCompare(b.endDate))
        .slice(0, 5),
    [projects],
  )

  return (
    <>
      <div className="page-head">
        <div className="head-main">
          <h1>{t('history.title')}</h1>
          <div className="chips">
            <span className="chip">{t('history.all')} · {projects.length}</span>
            <span className="chip">{t('history.myFavourite')} · {projects.filter((p) => p.favourite).length}</span>
          </div>
        </div>
        <div className="head-actions">
          <input
            className="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('history.search')}
            data-guide="history-search"
            aria-label={t('history.search')}
          />
          <button className="btn" onClick={openImport} data-guide="reuse-plan">
            {t('newTask.importHistory')}
          </button>
          <button className="btn primary" onClick={openNewTask}>
            <Icon name="plus" size={13} strokeWidth={2} />
            {t('home.createTask')}
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState>{query ? t('history.noResults') : t('history.empty')}</EmptyState>
      ) : (
        <section className="card" data-guide="history-table">
          <table className="table">
            <thead>
              <tr>
                <th className="col-fav" aria-label={t('personal.favourite')} />
                <th>{t('history.start')}</th>
                <th>{t('history.end')}</th>
                <th>{t('history.name')}</th>
                <th>{t('history.relation')}</th>
                <th className="col-num">{t('history.taskCount')}</th>
                <th aria-label={t('personal.open')} />
                <th aria-label={t('history.delete')} />
              </tr>
            </thead>
            <tbody>
              {rows.map((project) => (
                <tr key={project.id} data-row={project.id}>
                  <td className="col-fav">
                    <button
                      className={`icon-btn star-btn${project.favourite ? ' on' : ''}`}
                      onClick={() => toggleFavourite(project.id)}
                      title={project.favourite ? t('personal.unfavourite') : t('personal.favourite')}
                      aria-label={project.favourite ? t('personal.unfavourite') : t('personal.favourite')}
                      aria-pressed={project.favourite}
                      data-guide="history-favourite"
                    >
                      <Icon name={project.favourite ? 'star-filled' : 'star'} size={15} />
                    </button>
                  </td>
                  <td className="mono">{formatIso(project.startDate)}</td>
                  <td className="mono">{formatIso(project.endDate)}</td>
                  <td>
                    <button className="link" onClick={() => open(project.id)}>
                      {project.name}
                    </button>
                  </td>
                  <td>
                    <span className="badge neutral tiny">{relationLabel(project)}</span>
                  </td>
                  <td className="col-num mono">{project.tasks.length}</td>
                  <td>
                    <button className="btn xs" onClick={() => open(project.id)}>
                      {t('personal.open')}
                    </button>
                  </td>
                  <td className="col-del">
                    {/* The control exists only for the creator; the store and
                        the row policy repeat the check, so a forged click or a
                        direct SDK delete still cannot remove this row. */}
                    {project.createdBy === currentUserId ? (
                      pendingDelete === project.id ? (
                        <span className="del-confirm" data-guide={`history-delete-confirm-${project.id}`}>
                          <span className="danger-note">
                            {t('history.deleteConfirm', { n: project.tasks.length })}
                          </span>
                          <button
                            className="btn xs danger-solid"
                            onClick={() => {
                              deleteProject(project.id)
                              setPendingDelete(null)
                            }}
                            data-guide="history-delete-yes"
                          >
                            {t('common.delete')}
                          </button>
                          <button
                            className="btn xs"
                            onClick={() => setPendingDelete(null)}
                            data-guide="history-delete-no"
                          >
                            {t('common.cancel')}
                          </button>
                        </span>
                      ) : (
                        <button
                          className="icon-btn danger-ghost"
                          onClick={() => setPendingDelete(project.id)}
                          title={t('history.delete')}
                          aria-label={`${t('history.delete')}: ${project.name}`}
                          data-guide="history-delete"
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      )
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="table-foot">
            <span>
              {t('history.counts', {
                organizer: projects.filter((p) => relationOf(currentUserId, p) === 'organizer').length,
                executor: projects.filter((p) => relationOf(currentUserId, p) !== 'organizer').length,
                fav: projects.filter((p) => p.favourite).length,
              })}
            </span>
            <span>{t('history.openHint')}</span>
          </div>
        </section>
      )}

      <div className="panel-grid even">
        <section className="card" data-guide="history-recent">
          <div className="card-head">
            <h2>{t('history.recent')}</h2>
          </div>
          <ul className="mini-list">
            {recent.map((project) => {
              const done = project.tasks.filter((x) => x.status === 'done').length
              const pct = project.tasks.length === 0 ? 0 : Math.round((done / project.tasks.length) * 100)
              return (
                <li key={project.id}>
                  <button className="mini-row two" onClick={() => open(project.id)}>
                    <span className="mini-body">
                      <span className="mini-name">{project.name}</span>
                      <span className="mini-meta muted small">
                        {formatDate(project.lastOpened.slice(0, 10))} · {relationLabel(project)} ·{' '}
                        {done}/{project.tasks.length}
                      </span>
                    </span>
                    <span className="mini-progress">
                      <ProgressBar pct={pct} label={`${pct}%`} size="sm" />
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="card" data-guide="history-ending">
          <div className="card-head">
            <h2>{t('history.endingSoon')}</h2>
          </div>
          {endingSoon.length === 0 ? (
            <EmptyState>{t('history.noneSoon')}</EmptyState>
          ) : (
            <ul className="mini-list">
              {endingSoon.map((project) => (
                <li key={project.id}>
                  <button className="mini-row two" onClick={() => open(project.id)}>
                    <span className="mini-body">
                      <span className="mini-name">{project.name}</span>
                      <span className="mini-meta muted small mono">
                        {formatIso(project.endDate)} · {relationLabel(project)}
                      </span>
                    </span>
                    <span className="badge warn tiny">
                      {t('history.daysLeft', { n: daysBetween(TODAY, project.endDate) })}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
