/* The shell: a persistent left sidebar plus one page at a time. */

import { useEffect, useMemo } from 'react'
import { useStore } from './state/projectStore'
import type { Page } from './domain/types'
import { useT } from './i18n/useT'
import { NewTaskFlow } from './components/NewTaskFlow'
import { ImportFromHistory } from './components/ImportFromHistory'
import { TaskSheet } from './components/TaskSheet'
import { Icon } from './components/Icon'
import type { IconName } from './components/Icon'
import { DisplayNameDialog } from './components/DisplayNameDialog'
import { Alert, Avatar, Toast } from './components/ui'
import { LoginView } from './components/LoginView'
import { ElasticSwitch, useGlobalInteractions } from './components/motion'
import { TODAY } from './lib/seed'
import { projectsFor } from './lib/access'
import { CLOUD_MODE } from './lib/cloudConfig'
import { HomeView } from './views/HomeView'
import { PersonalView } from './views/PersonalView'
import { TeamView } from './views/TeamView'
import { HistoryView } from './views/HistoryView'

const PAGES: Array<{ id: Page; icon: IconName }> = [
  { id: 'home', icon: 'home' },
  { id: 'personal', icon: 'folder' },
  { id: 'team', icon: 'users' },
  { id: 'history', icon: 'clock' },
]

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}

export function App() {
  useGlobalInteractions()
  const page = useStore((s) => s.page)
  const setPage = useStore((s) => s.setPage)
  const projects = useStore((s) => s.projects)
  const users = useStore((s) => s.users)
  const currentUserId = useStore((s) => s.currentUserId)
  const sessionUserId = useStore((s) => s.sessionUserId)
  const logout = useStore((s) => s.logout)
  const setTeamProject = useStore((s) => s.setTeamProject)
  const setTeamTab = useStore((s) => s.setTeamTab)
  const toast = useStore((s) => s.toast)
  const toastKind = useStore((s) => s.toastKind)
  const clearToast = useStore((s) => s.clearToast)
  const reset = useStore((s) => s.reset)
  const storageFailed = useStore((s) => s.storageFailed)
  const dismissStorageWarning = useStore((s) => s.dismissStorageWarning)
  const booted = useStore((s) => s.booted)
  const syncError = useStore((s) => s.syncError)
  const clearSyncError = useStore((s) => s.clearSyncError)
  const refresh = useStore((s) => s.refresh)
  const openRename = useStore((s) => s.openRename)
  const { t, formatLong } = useT()

  /*
   * Cloud mode: the first render must wait for boot() — a WorkBuddy callback
   * (?code=) is single-use, so the exchange happens exactly once here, before
   * any view decides whether the visitor is signed in.
   */
  useEffect(() => {
    if (!CLOUD_MODE) return
    void useStore.getState().boot()
    /* Keep the tab honest: pull the cloud again whenever it comes back. */
    const onFocus = () => void useStore.getState().refresh()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [])

  const me = users.find((u) => u.id === currentUserId) ?? users[0]

  const today = useMemo(() => {
    const tasks = projectsFor(currentUserId, projects)
      .flatMap((p) => p.tasks)
      .filter((task) => task.date === TODAY)
    const hours = tasks.reduce(
      (sum, task) => sum + (minutes(task.endTime) - minutes(task.startTime)) / 60,
      0,
    )
    return { count: tasks.length, hours: Math.round(hours * 10) / 10 }
  }, [projects, currentUserId])

/* The project list: favourites first, then most recently opened, matching the order the History table uses so the two never disagree. */
  const ordered = useMemo(
    () =>
      projectsFor(currentUserId, projects)
        .sort((a, b) => {
          if (a.favourite !== b.favourite) return a.favourite ? -1 : 1
          return b.lastOpened.localeCompare(a.lastOpened)
        })
        .map((p) => {
          const done = p.tasks.filter((x) => x.status === 'done').length
          return {
            id: p.id,
            name: p.name,
            kind: p.kind,
            favourite: p.favourite,
            pct: p.tasks.length === 0 ? 0 : Math.round((done / p.tasks.length) * 100),
            hasToday: p.tasks.some((x) => x.date === TODAY && x.status !== 'done'),
          }
        }),
    [projects, currentUserId],
  )

/* A project is managed on Team, whoever created it. */
  const openProject = (id: string) => {
    setTeamProject(id)
    setTeamTab('overview')
    setPage('team')
  }

  /*
   * Cloud mode waits for boot() before deciding who is here: a WorkBuddy
   * callback (?code=) is single-use, and the session check replaces the old
   * stored-identity shortcut.
   */
  if (CLOUD_MODE && !booted) {
    return (
      <div className="login-screen" data-guide="boot-screen">
        <div className="login-card">
          <div className="login-brand">
            <span className="brand-mark" aria-hidden="true">
              <Icon name="mark" size={16} />
            </span>
            <span className="brand-name">EventFlow</span>
          </div>
          <p className="hint" role="status">{t('boot.working')}</p>
        </div>
      </div>
    )
  }

  /*
   * While nobody is signed in the toast still has a job: a failed sign-in
   * must answer back even though the work view is not mounted yet.
   */
  if (!sessionUserId || !me) {
    return (
      <>
        <LoginView />
        <Toast message={toast} kind={toastKind} onClose={clearToast} />
      </>
    )
  }

  return (
    <div className="app">
      <nav className="sidebar" data-guide="sidebar" aria-label="Main">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <Icon name="mark" size={16} />
          </span>
          <span className="brand-name">{t('app.name')}</span>
        </div>

        <ul className="nav-list">
          {PAGES.map((item) => (
            <li key={item.id}>
              <button
                className={`nav-item${page === item.id ? ' active' : ''}`}
                onClick={() => setPage(item.id)}
                aria-current={page === item.id ? 'page' : undefined}
                data-guide={`nav-${item.id}`}
              >
                <span className="nav-icon">
                  <Icon name={item.icon} size={18} />
                </span>
                <span className="nav-text">{t(`nav.${item.id}`)}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="side-card" data-guide="side-today">
          <span className="side-label">{t('side.today')}</span>
          <span className="side-date">{formatLong(TODAY)}</span>
          {today.count === 0 ? (
            <span className="side-meta">{t('side.noneToday')}</span>
          ) : (
            <span className="side-meta">
              <b>{today.count}</b> {today.count === 1 ? t('side.tasksOne') : t('side.tasks')} ·{' '}
              <b>{today.hours}</b> {t('side.hours')}
            </span>
          )}
        </div>

        {/* The project list takes the remaining height, so the column is never a menu with a gap under it. */}
        <div className="side-projects" data-guide="side-projects">
          <span className="side-label">{t('side.projects')}</span>
          <ul>
            {ordered.map((p) => (
              <li key={p.id}>
                <button
                  className="side-project"
                  onClick={() => openProject(p.id)}
                  title={t('side.openProject')}
                >
                  <span
                    className={`side-dot${p.hasToday ? ' on' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="side-project-name">{p.name}</span>
                  {p.favourite && (
                    <span className="side-star">
                      <Icon name="star-filled" size={11} />
                    </span>
                  )}
                  <span className="side-pct mono">{p.pct}%</span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="nav-foot">
          <div className="user-card" data-guide="user-card">
            <Avatar initials={me.initials} id={me.id} size={28} />
            <span className="user-text">
              <span className="user-name">{me.name}</span>
            </span>
            <button
              className="icon-btn"
              onClick={logout}
              title={t('account.signOut')}
              aria-label={t('account.signOut')}
              data-guide="sign-out"
            >
              <Icon name="log-out" size={15} />
            </button>
          </div>

          {/*
           * A real account can rename itself at any time. Local prototype
           * mode has no directory and no stable identity to rename, so the
           * entry only appears in cloud mode.
           */}
          {CLOUD_MODE && (
            <button className="nav-item" onClick={openRename} data-guide="rename-open">
              <span className="nav-icon">
                <Icon name="pencil" size={16} />
              </span>
              <span className="nav-text">{t('rename.now')}</span>
            </button>
          )}

          {/*
           * Local mode offers the demo reset; cloud mode would point it at
           * real data, so the same slot re-reads the cloud instead.
           */}
          <button
            className="nav-item"
            onClick={CLOUD_MODE ? () => void refresh() : reset}
            data-guide={CLOUD_MODE ? 'sync-now' : 'reset'}
            title={t(CLOUD_MODE ? 'sync.now' : 'dev.reset')}
            aria-label={t(CLOUD_MODE ? 'sync.now' : 'dev.reset')}
          >
            <span className="nav-icon">
              <Icon name="refresh" size={17} />
            </span>
            <span className="nav-text">{t(CLOUD_MODE ? 'sync.now' : 'nav.settings')}</span>
          </button>
        </div>
      </nav>

      <div className="shell">
        <header className="topbar">
          <span className="tagline">{t('app.tagline')}</span>
          <div className="spacer" />
          <ElasticSwitch />
        </header>

        <main className="main" data-page={page}>
          {/* A refused localStorage write is a session-long condition, not an event, so it gets a persistent banner instead of a toas */}
          {storageFailed && (
            <Alert
              tone="danger"
              guide="guard-storage"
              title="Changes are not being saved"
              fix="Private browsing, a full disk, or blocked site data can cause this. Note down anything important."
              onDismiss={dismissStorageWarning}
            >
              This browser refused to store the demo data, so edits last only until the page is
              reloaded.
            </Alert>
          )}

          {/* A refused or failed cloud write must be visible, with a retry. */}
          {syncError && (
            <Alert
              tone="danger"
              guide="guard-sync"
              title={t('sync.title')}
              fix={
                <button className="btn xs" type="button" onClick={() => void refresh()} data-guide="sync-retry">
                  {t('sync.retry')}
                </button>
              }
              onDismiss={clearSyncError}
            >
              {syncError}
            </Alert>
          )}

          <div className="main-inner">
            {page === 'home' && <HomeView />}
            {page === 'personal' && <PersonalView />}
            {page === 'team' && <TeamView />}
            {page === 'history' && <HistoryView />}
          </div>
        </main>
      </div>

      <NewTaskFlow />
      <TaskSheet />
      {/* The reuse picker lives here, not inside `NewTaskFlow`. */}
      <ImportFromHistory />
      {/* First sign-in forces a display name; the sidebar door edits it. */}
      <DisplayNameDialog mode="setup" />
      <DisplayNameDialog mode="edit" />
      <Toast message={toast} kind={toastKind} onClose={clearToast} />
    </div>
  )
}
