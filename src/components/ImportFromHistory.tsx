/* "Choose project from history" — the R2 picker. */

import { useMemo } from 'react'
import { useStore } from '../state/projectStore'
import { useT } from '../i18n/useT'
import { projectsFor } from '../lib/access'
import { Dialog, EmptyState } from './ui'
import { Icon } from './Icon'

export function ImportFromHistory() {
  const open = useStore((s) => s.importOpen)
  const query = useStore((s) => s.importQuery)
  const projects = useStore((s) => s.projects)
  const currentUserId = useStore((s) => s.currentUserId)
  const setImportQuery = useStore((s) => s.setImportQuery)
  const importProject = useStore((s) => s.importProject)
  const closeImport = useStore((s) => s.closeImport)
  const { t, formatIso, tKind } = useT()

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    /* The picker offers what this person can open, never another account's private work. */
    const visible = projectsFor(currentUserId, projects)
    const list = q.length === 0 ? visible : visible.filter((p) => p.name.toLowerCase().includes(q))
    return [...list].sort((a, b) => {
      if (a.favourite !== b.favourite) return a.favourite ? -1 : 1
      return b.lastOpened.localeCompare(a.lastOpened)
    })
  }, [projects, query, currentUserId])

  if (!open) return null

  return (
    <Dialog
      title={t('history.reuseTitle')}
      onClose={closeImport}
      guide="import-dialog"
      footer={
        <>
          <button className="btn ghost" onClick={closeImport}>
            {t('common.cancel')}
          </button>
          <span className="spacer" />
          <span className="muted small">{t('history.reuseHint')}</span>
        </>
      }
    >
      <input
        className="search"
        value={query}
        onChange={(e) => setImportQuery(e.target.value)}
        placeholder={t('history.search')}
        data-guide="import-search"
        autoFocus
      />

      {matches.length === 0 ? (
        <EmptyState>{t('history.noResults')}</EmptyState>
      ) : (
        <ul className="reuse-list" data-guide="reuse-list">
          {matches.map((project) => (
            <li key={project.id}>
              <button className="reuse-row" onClick={() => importProject(project.id)}>
                <span className="reuse-name">
                  {project.favourite && (
                    <span className="star" aria-hidden="true">
                      <Icon name="star-filled" size={11} />
                    </span>
                  )}
                  {project.name}
                </span>
                <span className="badge neutral tiny">{tKind(project.kind)}</span>
                <span className="reuse-dates mono small muted">
                  {formatIso(project.startDate)} → {formatIso(project.endDate)}
                </span>
                <span className="badge neutral tiny">{t('common.tasks', { n: project.tasks.length })}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  )
}
