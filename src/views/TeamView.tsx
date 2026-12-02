/* Team — Overview and Tasks behind one tab strip, as in Figures 6 and 7. */

import { useMemo, useState } from 'react'
import type { Project, Task } from '../domain/types'
import { useStore } from '../state/projectStore'
import { useT } from '../i18n/useT'
import { Avatar, Dialog, EmptyState, ProgressBar, StatusBadge } from '../components/ui'
import { BriefPanel, downloadBrief } from '../components/BriefPanel'
import type { BriefContext } from '../lib/briefComposer'
import { Icon } from '../components/Icon'
import { TODAY } from '../lib/seed'
import { addDays } from '../lib/sourceAnalyser'
import { projectsFor, relationOf } from '../lib/access'
import { isStale } from '../lib/requests'
import type { TaskPatch } from '../domain/types'

const NODE_W = 168
const NODE_H = 62
const GAP_X = 78
const GAP_Y = 26
const PAD = 18

interface Placed {
  task: Task
  x: number
  y: number
  depth: number
}

/* Longest-path layering: a task sits one column right of its deepest predecessor. */
function layout(tasks: Task[]): { placed: Placed[]; width: number; height: number } {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const depthCache = new Map<string, number>()

  const depthOf = (id: string, visiting = new Set<string>()): number => {
    const cached = depthCache.get(id)
    if (cached !== undefined) return cached
    if (visiting.has(id)) return 0
    visiting.add(id)
    const task = byId.get(id)
    const deps = task?.dependsOn.filter((d) => byId.has(d)) ?? []
    const depth = deps.length === 0 ? 0 : Math.max(...deps.map((d) => depthOf(d, visiting) + 1))
    visiting.delete(id)
    depthCache.set(id, depth)
    return depth
  }

  const byDepth = new Map<number, Task[]>()
  for (const task of tasks) {
    const depth = depthOf(task.id)
    const list = byDepth.get(depth) ?? []
    list.push(task)
    byDepth.set(depth, list)
  }

  const placed: Placed[] = []
  let tallest = 1
  for (const [depth, list] of [...byDepth.entries()].sort((a, b) => a[0] - b[0])) {
    tallest = Math.max(tallest, list.length)
    list.forEach((task, index) => {
      placed.push({
        task,
        depth,
        x: PAD + depth * (NODE_W + GAP_X),
        y: PAD + index * (NODE_H + GAP_Y),
      })
    })
  }

  const widest = Math.max(...placed.map((p) => p.depth), 0)
  return {
    placed,
    width: PAD * 2 + (widest + 1) * NODE_W + widest * GAP_X,
    height: PAD * 2 + tallest * NODE_H + (tallest - 1) * GAP_Y,
  }
}

function TaskMap({ project }: { project: Project }) {
  const openTaskEditor = useStore((s) => s.openTaskEditor)
  const users = useStore((s) => s.users)
  const { t, tStatus } = useT()
  const [focused, setFocused] = useState<string | null>(null)

  const { placed, width, height } = useMemo(() => layout(project.tasks), [project.tasks])
  const byId = useMemo(() => new Map(placed.map((p) => [p.task.id, p])), [placed])

  const traced = useMemo(() => {
    if (!focused) return null
    const set = new Set<string>([focused])
    const walk = (id: string, dir: 'up' | 'down') => {
      const task = project.tasks.find((x) => x.id === id)
      if (!task) return
      const next =
        dir === 'up'
          ? task.dependsOn
          : project.tasks.filter((x) => x.dependsOn.includes(id)).map((x) => x.id)
      for (const id2 of next) {
        if (set.has(id2)) continue
        set.add(id2)
        walk(id2, dir)
      }
    }
    walk(focused, 'up')
    walk(focused, 'down')
    return set
  }, [focused, project.tasks])

  const owner = (id: string) => users.find((u) => u.id === id)

  const edges = project.tasks.flatMap((task) =>
    task.dependsOn
      .filter((dep) => byId.has(dep))
      .map((dep) => {
        const from = byId.get(dep)!
        const to = byId.get(task.id)!
        const x1 = from.x + NODE_W
        const y1 = from.y + NODE_H / 2
        const x2 = to.x
        const y2 = to.y + NODE_H / 2
        const mid = (x1 + x2) / 2
        const dim = traced ? !(traced.has(task.id) && traced.has(dep)) : false
        const live = byId.get(dep)!.task.status !== 'done'
        return (
          <path
            key={`${dep}-${task.id}`}
            d={`M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`}
            className={`edge${dim ? ' dim' : ''}${live ? ' live' : ''}`}
            markerEnd="url(#arrow)"
          />
        )
      }),
  )

  return (
    <div className="map-scroll" data-guide="dependency-map">
      <svg width={width} height={height} className="map" role="img" aria-label={t('team.graph')}>
        <defs>
          <marker
            id="arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" className="arrowhead" />
          </marker>
        </defs>

        {edges}

        {placed.map(({ task, x, y }) => {
          const dim = traced ? !traced.has(task.id) : false
          const person = owner(task.ownerId)
          return (
            <g
              key={task.id}
              className={`node st-${task.status}${dim ? ' dim' : ''}${focused === task.id ? ' focus' : ''}`}
              transform={`translate(${x}, ${y})`}
              onClick={() => setFocused(focused === task.id ? null : task.id)}
              onDoubleClick={() => openTaskEditor(task.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter') openTaskEditor(task.id)
                if (e.key === ' ') setFocused(focused === task.id ? null : task.id)
              }}
              data-task-node={task.id}
              data-deps={task.dependsOn.length || undefined}
            >
              <rect width={NODE_W} height={NODE_H} rx={7} className="node-box" />
              <text x={11} y={20} className="node-title">
                {task.name.length > 22 ? `${task.name.slice(0, 21)}…` : task.name}
              </text>
              <text x={11} y={37} className="node-meta">
                {tStatus(task.status)}
              </text>
              {/* The dependency count, drawn rather than typed. */}
              {task.dependsOn.length > 0 && (
                <>
                  <g className="node-dep" transform={`translate(${NODE_W - 34}, 27) scale(0.42)`}>
                    <path d="M9.8 14.2 14.2 9.8" />
                    <path d="M11.4 6.9 13 5.3a4.2 4.2 0 0 1 5.9 5.9l-1.6 1.6" />
                    <path d="M12.6 17.1 11 18.7a4.2 4.2 0 0 1-5.9-5.9l1.6-1.6" />
                  </g>
                  <text x={NODE_W - 11} y={37} className="node-dep-count" textAnchor="end">
                    {task.dependsOn.length}
                  </text>
                </>
              )}
              <circle
                cx={NODE_W - 16}
                cy={16}
                r={9}
                className={`node-avatar${person ? '' : ' empty'}`}
              />
              {person && (
                <text x={NODE_W - 16} y={19} className="node-initials" textAnchor="middle">
                  {person.initials}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function TeamView() {
  const projects = useStore((s) => s.projects)
  const projectId = useStore((s) => s.teamProjectId)
  const tab = useStore((s) => s.teamTab)
  const setTeamProject = useStore((s) => s.setTeamProject)
  const setTeamTab = useStore((s) => s.setTeamTab)
  const setTaskStatus = useStore((s) => s.setTaskStatus)
  const openTaskEditor = useStore((s) => s.openTaskEditor)
  const currentUserId = useStore((s) => s.currentUserId)
  const requests = useStore((s) => s.requests)
  const [showDetails, setShowDetails] = useState(false)
  const approveRequest = useStore((s) => s.approveRequest)
  const rejectRequest = useStore((s) => s.rejectRequest)
  const users = useStore((s) => s.users)
  const brief = useStore((s) => s.brief)
  const day = useStore((s) => s.day)
  const openBriefForProject = useStore((s) => s.openBriefForProject)
  const closeBrief = useStore((s) => s.closeBrief)
  const { t, formatIso, formatDate } = useT()

  const team = useMemo(
    () => projectsFor(currentUserId, projects),
    [currentUserId, projects],
  )
  const project = team.find((p) => p.id === projectId) ?? team[0] ?? null

  const stats = useStore((s) => s.stats)(project?.id ?? '')
  const risks = useStore((s) => s.risks)(project?.id ?? '')
  const insights = useStore((s) => s.insights)(project?.id ?? '')

  if (!project) return <EmptyState>{t('team.empty')}</EmptyState>

  const projectRequests = requests.filter((r) => r.projectId === project.id)
  const pendingRequests = projectRequests.filter((r) => r.status === 'pending')
  const decidedRequests = projectRequests
    .filter((r) => r.status !== 'pending')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3)
  const shownRequests = [...pendingRequests, ...decidedRequests]

  const canReview = relationOf(currentUserId, project) === 'organizer'

  const authorOf = (id: string) => users.find((u) => u.id === id)?.name ?? '—'

  /*
   * The organizer has to read the change before deciding on it: every edited
   * field is shown in full, old value against new value. The old one-line
   * summary truncated the text and hid `details` entirely, which turned
   * Approve/Decline into a blind choice.
   */
  const PATCH_FIELDS: Array<keyof TaskPatch> = ['name', 'details', 'date', 'startTime', 'endTime']
  const displayValue = (key: keyof TaskPatch, value: string | undefined): string => {
    if (value === undefined || value === '') return '—'
    return key === 'date' ? formatDate(value) : value
  }

  const me = users.find((u) => u.id === currentUserId)
  const mine = project.tasks.filter((task) => task.ownerId === currentUserId)

  const workload = users
    .map((user) => {
      const owned = project.tasks.filter((task) => task.ownerId === user.id)
      const open = owned.filter((task) => task.status !== 'done').length
      return { user, open, done: owned.length - open, total: owned.length }
    })
    .sort((a, b) => b.open - a.open || a.user.name.localeCompare(b.user.name))

  /*
   * The two-week window is forward-looking, but a task already past its date is
   * the most urgent deadline there is. The old `date >= TODAY` filter dropped
   * overdue work, so a project with three late tasks showed both "N at risk" in
   * the Risks list and an empty "No deadlines in the next two weeks" here. The
   * lower bound is widened to catch those; the sort below puts them first.
   */
  const dueSoon = project.tasks
    .filter((task) => task.status !== 'done' && task.date <= addDays(TODAY, 14))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
    .slice(0, 6)

  const daysUntil = (iso: string) =>
    Math.round(
      (new Date(`${iso}T00:00:00`).getTime() - new Date(`${TODAY}T00:00:00`).getTime()) /
        86_400_000,
    )

/* Tasks that cannot be started yet, and why. */
  const waiting = project.tasks
    .filter((task) => {
      if (task.status === 'done') return false
      if (task.status === 'blocked') return true
      return (insights.get(task.id)?.blockedBy.length ?? 0) > 0
    })
    .map((task) => ({
      task,
      blockedBy: (insights.get(task.id)?.blockedBy ?? [])
        .map((id) => project.tasks.find((x) => x.id === id)?.name ?? id),
    }))
    .sort((a, b) => a.task.date.localeCompare(b.task.date))
    .slice(0, 6)

  const chain = useMemo(() => longestChain(project), [project])

  return (
    <>
      <div className="page-head">
        <div className="head-main">
          <div className="row gap-10">
            <select
              className="project-select"
              value={project.id}
              onChange={(e) => setTeamProject(e.target.value)}
              data-guide="choose-project"
              aria-label={t('team.chooseProject')}
            >
              {team.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            {relationOf(currentUserId, project) && (
              <span className="badge neutral tiny">
                {t(`relation.${relationOf(currentUserId, project)}`)}
              </span>
            )}
          </div>
          <div className="chips">
            <span className="chip mono">
              {formatIso(project.startDate)} → {formatIso(project.endDate)}
            </span>
            {me && <span className="chip">{me.name}</span>}
            {/* Entry B: a briefing dialog over the saved project. It reads a
                snapshot and never writes the project, so it cannot interfere
                with the wizard's own brief step. */}
            {project.tasks.length > 0 && (
              <button className="btn xs" onClick={() => openBriefForProject(project.id)} data-guide="brief-entry">
                <Icon name="pencil" size={12} /> {t('brief.entry')}
              </button>
            )}
          </div>
        </div>
        <div className="tabs" role="tablist" data-guide="team-tabs">
          <button
            role="tab"
            aria-selected={tab === 'overview'}
            className={`tab${tab === 'overview' ? ' active' : ''}`}
            onClick={() => setTeamTab('overview')}
          >
            {t('team.overview')}
          </button>
          <button
            role="tab"
            aria-selected={tab === 'tasks'}
            className={`tab${tab === 'tasks' ? ' active' : ''}`}
            onClick={() => setTeamTab('tasks')}
          >
            {t('team.tasks')}
          </button>
        </div>
      </div>

      {tab === 'overview' ? (
        <>
          <section className="card" data-guide="team-overview">
            <div className="stat-grid">
              <div className="stat">
                <span className="stat-value">{stats.total}</span>
                <span className="stat-label">{t('team.total')}</span>
              </div>
              <div className="stat">
                <span className="stat-value accent">{stats.inProgress}</span>
                <span className="stat-label">{t('team.inProgress')}</span>
              </div>
              <div className="stat">
                <span className="stat-value warn">{stats.atRisk + stats.blocked}</span>
                <span className="stat-label">{t('team.atRisk')}</span>
              </div>
              <div className="stat">
                <span className="stat-value">{stats.working}</span>
                <span className="stat-label">{t('team.working')}</span>
              </div>
              <div className="stat">
                <span className={`stat-value${stats.daysRemaining < 0 ? ' danger' : ''}`}>
                  {stats.daysRemaining}
                </span>
                <span className="stat-label">{t('team.daysLeft')}</span>
              </div>
            </div>
            <div className="progress-row">
              <span className="label">{t('team.progress')}</span>
              <ProgressBar pct={stats.progressPct} />
            </div>
          </section>

          {shownRequests.length > 0 && (
            <section className="card" data-guide="change-requests">
              <div className="card-head">
                <h2>{t('requests.title')}</h2>
                <span className="muted small">
                  {t('requests.waiting', { n: pendingRequests.length })}
                </span>
              </div>
              <ul className="request-list">
                {shownRequests.map((request) => {
                  const task = project.tasks.find((x) => x.id === request.taskId)
                  const fields = PATCH_FIELDS.filter((key) => key in request.patch)
                  return (
                    <li key={request.id} className="request-row">
                      <span className="request-main">
                        <span className="request-task">{task?.name ?? '—'}</span>
                        <span className="request-meta muted small">
                          {authorOf(request.authorId)} · {t('requests.changedN', { n: fields.length })}
                          {request.status === 'pending' && task && isStale(request, task) && (
                            <> · <span className="badge warn tiny">{t('requests.stale')}</span></>
                          )}
                        </span>
                        <span className="request-diff">
                          {fields.map((key) => (
                            <span className="diff-field" key={key} data-guide={`diff-${key}`}>
                              <span className="diff-label">{t(`task.${key}`)}</span>
                              <span className="diff-pair">
                                <span className="diff-old">{displayValue(key, request.base[key])}</span>
                                <span className="diff-arrow" aria-hidden="true">→</span>
                                <span className="diff-new">{displayValue(key, request.patch[key])}</span>
                              </span>
                            </span>
                          ))}
                        </span>
                      </span>
                      {request.status === 'pending' && canReview ? (
                        <span className="request-actions">
                          <button
                            className="btn xs primary"
                            onClick={() => approveRequest(request.id)}
                            data-guide="approve-request"
                          >
                            {t('requests.approve')}
                          </button>
                          <button
                            className="btn xs"
                            onClick={() => rejectRequest(request.id)}
                            data-guide="reject-request"
                          >
                            {t('requests.decline')}
                          </button>
                        </span>
                      ) : (
                        <span
                          className={`badge tiny ${
                            request.status === 'pending'
                              ? 'warn'
                              : request.status === 'approved'
                                ? 'ok'
                                : 'neutral'
                          }`}
                        >
                          {t(
                            request.status === 'pending'
                              ? 'requests.pending'
                              : request.status === 'approved'
                                ? 'requests.approved'
                                : 'requests.rejected',
                          )}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          <button
            className="section-toggle team-details-toggle"
            onClick={() => setShowDetails((v) => !v)}
            aria-expanded={showDetails}
            data-guide="toggle-details"
          >
            <span className="section-title">{t('team.details')}</span>
            <span className="toggle-chevron" aria-hidden="true">
              <Icon name={showDetails ? 'chevron-up' : 'chevron-down'} size={14} strokeWidth={2} />
            </span>
          </button>

          {showDetails && (
          <>
          <div className="split">
            <section className="card" data-guide="task-status-list">
              <div className="card-head">
                <h2>{t('team.taskStatus')}</h2>
              </div>
              <ul className="status-list">
                {project.tasks.map((task) => {
                  const insight = insights.get(task.id)
                  return (
                    <li key={task.id}>
                      <button className="status-row" onClick={() => openTaskEditor(task.id)}>
                        <span className="status-name">{task.name}</span>
                        <span className="status-date mono muted small">{formatDate(task.date)}</span>
                        {insight && insight.affects.length > 0 && (
                          <span className="badge neutral tiny" title={t('team.affects')}>
                            → {insight.affects.length}
                          </span>
                        )}
                        <StatusBadge status={task.status} />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>

            <aside className="card" data-guide="risks">
              <div className="card-head">
                <h2>{t('team.risks')}</h2>
              </div>
              {risks.length === 0 ? (
                <EmptyState>{t('team.noRisks')}</EmptyState>
              ) : (
                <ul className="risk-list">
                  {risks.map((risk, i) => (
                    <li key={`${risk.taskId}-${i}`} className={`risk ${risk.severity}`}>
                      <span className="risk-icon" aria-hidden="true">
                        {risk.severity === 'high' ? '▲' : '△'}
                      </span>
                      <span className="risk-text">{t(risk.key, risk.params)}</span>
                      {risk.taskId && (
                        <button className="btn xs" onClick={() => openTaskEditor(risk.taskId)}>
                          {t('common.edit')}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          </div>

          <div className="panel-grid even">
            <WorkloadPanel rows={workload} />
            <DeadlinePanel
              rows={dueSoon.map((task) => ({
                ...task,
                days: daysUntil(task.date),
                ownerName: users.find((u) => u.id === task.ownerId)?.name ?? '',
              }))}
            />
          </div>
          </>
          )}
        </>
      ) : (
        <>
          <section className="card map-card" data-guide="task-map">
            <div className="card-head">
              <h2>{t('team.graph')}</h2>
              <span className="chips">
                <span className="chip">{t('team.readyNow')} {readyCount(project, insights)}</span>
              </span>
            </div>
            <TaskMap project={project} />
          </section>

          <section className="card" data-guide="my-task">
              <div className="card-head">
                <h2>{t('team.myTask')}</h2>
              </div>
            {mine.length === 0 ? (
              <EmptyState>{t('team.myTaskNone')}</EmptyState>
            ) : (
              <ul className="task-list">
                {mine.map((task) => {
                  const insight = insights.get(task.id)
                  return (
                    <li key={task.id}>
                      <div className="task-row static">
                        <span className="task-when mono">
                          {formatDate(task.date)}
                        </span>
                        <span className="task-body">
                          <span className="task-name">{task.name}</span>
                          {insight && insight.blockedBy.length > 0 && (
                            <span className="task-detail">
                              {t('team.blockedBy')}:{' '}
                              {insight.blockedBy
                                .map((id) => project.tasks.find((x) => x.id === id)?.name ?? id)
                                .join(', ')}
                            </span>
                          )}
                        </span>
                        <span className="task-side">
                          <select
                            className={`status-select st-${task.status}`}
                            value={task.status}
                            onChange={(e) =>
                              setTaskStatus(task.id, e.target.value as Task['status'])
                            }
                            aria-label={t('task.status')}
                          >
                            <option value="todo">{t('status.todo')}</option>
                            <option value="in_progress">{t('status.in_progress')}</option>
                            <option value="at_risk">{t('status.at_risk')}</option>
                            <option value="blocked">{t('status.blocked')}</option>
                            <option value="done">{t('status.done')}</option>
                          </select>
                          <button className="btn xs" onClick={() => openTaskEditor(task.id)}>
                            {t('common.edit')}
                          </button>
                        </span>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <div className="panel-grid even">
            <section className="card" data-guide="waiting-list">
              <div className="card-head">
                <h2>{t('team.waitingOn')}</h2>
              </div>
              {waiting.length === 0 ? (
                <EmptyState>{t('team.nothingWaiting')}</EmptyState>
              ) : (
                <ul className="mini-list">
                  {waiting.map(({ task, blockedBy }) => (
                    <li key={task.id}>
                      <button className="mini-row two" onClick={() => openTaskEditor(task.id)}>
                        <span className="mini-body">
                          <span className="mini-name">{task.name}</span>
                          <span className="mini-meta muted small">
                            {blockedBy.length > 0
                              ? t('team.waitingFor', { names: blockedBy.join(', ') })
                              : t('team.markedBlocked')}
                          </span>
                        </span>
                        <StatusBadge status={task.status} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <ChainPanel chain={chain} users={users} openTask={openTaskEditor} />
          </div>
        </>
      )}

      {brief.open && brief.source === 'project' && (
        <Dialog
          title={t('brief.entry') + ' · ' + brief.projectName}
          onClose={closeBrief}
          wide
          guide="brief-dialog"
        >
          <BriefPanel
            onConfirm={() => {
              /* Entry B downloads only. The saved project stays untouched —
                 exporting a briefing is not an edit. */
              const ctx: BriefContext = {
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
              }
              downloadBrief(brief, ctx, day)
              closeBrief()
            }}
          />
        </Dialog>
      )}
    </>
  )
}

/* Follow the dependency chain that reaches furthest from any starting task. */
function longestChain(project: Project): Task[] {
  const byId = new Map(project.tasks.map((task) => [task.id, task]))
  const depth = new Map<string, number>()

  const depthOf = (id: string, seen: Set<string>): number => {
    const cached = depth.get(id)
    if (cached !== undefined) return cached
    if (seen.has(id)) return 0
    seen.add(id)
    const task = byId.get(id)
    if (!task) return 0
    const parents = task.dependsOn.filter((d) => byId.has(d))
    const value = parents.length === 0 ? 1 : 1 + Math.max(...parents.map((d) => depthOf(d, seen)))
    depth.set(id, value)
    return value
  }

  for (const task of project.tasks) depthOf(task.id, new Set())

  let endId: string | null = null
  let best = 0
  for (const [id, value] of depth) {
    if (value > best) {
      best = value
      endId = id
    }
  }
  if (!endId) return []

  const chain: Task[] = []
  const seen = new Set<string>()
  let cursor: string | null = endId
  while (cursor && !seen.has(cursor)) {
    seen.add(cursor)
    const task = byId.get(cursor)
    if (!task) break
    chain.push(task)
    const parents = task.dependsOn.filter((d) => byId.has(d))
    cursor =
      parents.length === 0
        ? null
        : parents.reduce((a, b) => ((depth.get(b) ?? 0) > (depth.get(a) ?? 0) ? b : a))
  }
  return chain.reverse()
}

function ChainPanel({
  chain,
  users,
  openTask,
}: {
  chain: Task[]
  users: Array<{ id: string; name: string; initials: string }>
  openTask: (id: string) => void
}) {
  const { t, formatDate } = useT()
  return (
    <section className="card" data-guide="critical-chain">
      <div className="card-head">
        <h2>{t('team.criticalChain')}</h2>
        {chain.length > 1 && (
          <span className="badge neutral tiny">{t('team.chainLength', { n: chain.length })}</span>
        )}
      </div>
      {chain.length === 0 ? (
        <EmptyState>{t('team.empty')}</EmptyState>
      ) : (
        <ol className="chain">
          {chain.map((task, i) => (
            <li key={task.id}>
              <button className="chain-row" onClick={() => openTask(task.id)}>
                <span className="chain-index mono">{i + 1}</span>
                <span className="chain-body">
                  <span className="chain-name">{task.name}</span>
                  <span className="mini-meta muted small">
                    {formatDate(task.date)} ·{' '}
                    {users.find((u) => u.id === task.ownerId)?.name ?? ''}
                  </span>
                </span>
                <StatusBadge status={task.status} />
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function WorkloadPanel({ rows }: { rows: Array<{ user: { id: string; name: string; initials: string }; open: number; done: number; total: number }> }) {
  const { t } = useT()
  return (
    <section className="card" data-guide="workload">
      <div className="card-head">
        <h2>{t('team.workload')}</h2>
        <span className="muted small">{t('team.workloadHint')}</span>
      </div>
      <ul className="workload-list">
        {rows.map(({ user, open, done, total }) => (
          <li key={user.id}>
            <Avatar initials={user.initials} id={user.id} title={user.name} />
            <span className="workload-name">{user.name}</span>
            {/* Same DOM shape for every row — an owner with nothing to show
                renders a zero-width fill rather than a variant element, so
                track height, width and alignment cannot drift between rows
                (the old `empty` class collided with the shared .empty state
                padding and stretched this one bar to 48px tall). */}
            <span
              className="bar-track"
              role="progressbar"
              aria-valuenow={total > 0 ? done : undefined}
              aria-valuemin={0}
              aria-valuemax={total > 0 ? total : undefined}
              aria-label={total > 0 ? `${user.name}: ${done}/${total}` : `${user.name}: no tasks`}
              title={t('team.workloadBarTip', { done, open, total })}
            >
              <i style={{ width: total > 0 ? `${Math.round((done / total) * 100)}%` : '0%' }} />
            </span>
            <span className="badge neutral tiny" title={t('team.workloadBarTip', { done, open, total })}>
              {done}/{total}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function DeadlinePanel({ rows }: { rows: Array<Task & { days: number; ownerName: string }> }) {
  const { t, formatDate } = useT()
  return (
    <section className="card" data-guide="deadlines">
      <div className="card-head">
        <h2>{t('team.deadlines')}</h2>
      </div>
      {rows.length === 0 ? (
        <EmptyState>{t('team.noneDue')}</EmptyState>
      ) : (
        <ul className="mini-list">
          {rows.map((task) => (
            <li key={task.id}>
              <div className="mini-row">
                <span className="mini-when">
                  <span className="mini-day mono">{formatDate(task.date)}</span>
                  <span className="mini-date muted small">
                    {task.days < 0
                      ? t('home.lateWord', { n: -task.days })
                      : task.days === 0
                        ? t('home.todayWord')
                        : t('home.inDays', { n: task.days })}
                  </span>
                </span>
                <span className="mini-body">
                  <span className="mini-name">{task.name}</span>
                  <span className="mini-meta muted small">{task.ownerName}</span>
                </span>
                <StatusBadge status={task.status} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function readyCount(project: Project, insights: Map<string, { blockedBy: string[] }>): number {
  return project.tasks.filter((task) => {
    if (task.status === 'done' || task.status === 'blocked') return false
    const insight = insights.get(task.id)
    return insight ? insight.blockedBy.length === 0 : task.dependsOn.length === 0
  }).length
}
