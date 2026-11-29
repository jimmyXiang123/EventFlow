/* Cloud persistence: rows against the app's cloud database. */

import type { ChangeRequest, Project, Task, TaskStatus, User } from '../domain/types'
import { cloud } from './cloudConfig'
import { isPlaceholderName } from './displayName'

/*
 * Schema notes.
 *
 * projects.tasks is a JSONB array of the domain Task objects; requirement text
 * already rides on each task, so no project-level column. `favourite` is NOT a
 * project column: favourites are per-viewer and live in project_faves.
 */
interface ProjectRow {
  id: string
  owner_id: string
  owner_name: string | null
  name: string
  kind: 'personal' | 'team'
  tasks: Task[]
  start_date: string
  end_date: string
  last_opened: string
}

interface RequestRow {
  id: string
  project_id: string
  task_id: string
  author_id: string
  patch: ChangeRequest['patch']
  base: ChangeRequest['base']
  status: ChangeRequest['status']
  created_at: string
  reviewed_by: string | null
  reviewed_at: string | null
}

interface ProfileRow {
  id: string
  name: string
}

/* owner_id is filled by the database itself (DEFAULT auth.uid()). */
function projectColumns(project: Project, withId?: string) {
  const body = {
    name: project.name,
    kind: project.kind,
    tasks: project.tasks,
    start_date: project.startDate,
    end_date: project.endDate,
    last_opened: project.lastOpened || new Date().toISOString(),
  }
  return withId ? { id: withId, ...body } : body
}

function rowToProject(row: ProjectRow, favIds: Set<string>): Project {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    createdBy: row.owner_id,
    startDate: row.start_date,
    endDate: row.end_date,
    favourite: favIds.has(row.id),
    lastOpened: row.last_opened,
    tasks: (row.tasks ?? []).map((t) => ({ ...t, projectId: row.id })),
  }
}

async function needCloud() {
  if (!cloud) throw new Error('cloud client is not active')
  return cloud
}

export async function loadCloudProjects(): Promise<Project[]> {
  const c = await needCloud()
  const [rows, favs] = await Promise.all([
    c.database.from('projects').select('*').order('last_opened', { ascending: false }).limit(200),
    c.database.from('project_faves').select('project_id').limit(500),
  ])
  if (rows.error) throw rows.error
  const favIds = new Set(
    (favs.data as Array<{ project_id: string }> | null ?? []).map((f) => f.project_id),
  )
  return (rows.data as ProjectRow[] | null ?? []).map((r) => rowToProject(r, favIds))
}

export async function loadCloudRequests(): Promise<ChangeRequest[]> {
  const c = await needCloud()
  const { data, error } = await c.database
    .from('requests')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) throw error
  return (data as RequestRow[] | null ?? []).map((r) => ({
    id: r.id,
    taskId: r.task_id,
    projectId: r.project_id,
    authorId: r.author_id,
    patch: r.patch,
    base: r.base,
    createdAt: r.created_at,
    status: r.status,
    reviewedBy: r.reviewed_by ?? undefined,
    reviewedAt: r.reviewed_at ?? undefined,
  }))
}

/* The insert policy rejects a forged owner; the DB fills owner_id itself. */
export async function insertCloudProject(project: Project, id: string): Promise<Project> {
  const c = await needCloud()
  const { data, error } = await c.database
    .from('projects')
    .insert(projectColumns(project, id))
    .select()
  if (error) throw error
  const created = (data as ProjectRow[] | null ?? [])
  if (created.length === 0) throw new Error('cloud.write.rejected')
  return rowToProject(created[0], new Set())
}

/* Owner-only (RLS). An empty result means the row exists but is not ours. */
export async function updateCloudProject(project: Project): Promise<boolean> {
  const c = await needCloud()
  const { data, error } = await c.database
    .from('projects')
    .update(projectColumns(project, project.id))
    .eq('id', project.id)
    .select()
  if (error) throw error
  return Array.isArray(data) && data.length > 0
}

export async function touchCloudProject(projectId: string): Promise<void> {
  const c = await needCloud()
  await c.database
    .from('projects')
    .update({ last_opened: new Date().toISOString() })
    .eq('id', projectId)
    .select()
}

export async function deleteCloudProject(id: string): Promise<boolean> {
  const c = await needCloud()
  const { data, error } = await c.database
    .from('projects')
    .delete()
    .eq('id', id)
    .select()
  if (error) throw error
  return Array.isArray(data) && data.length > 0
}

export async function setCloudFavourite(projectId: string, on: boolean): Promise<void> {
  const c = await needCloud()
  if (on) {
    await c.database.from('project_faves').upsert({ project_id: projectId })
  } else {
    await c.database.from('project_faves').delete().eq('project_id', projectId)
  }
}

/*
 * Task status writes.
 *
 * The `set_task_status` RPC lets the organizer OR the assignee of one task flip
 * its status inside the JSONB array — a whole-row update would be rejected by
 * RLS for assignees. A false return (or any error) means "not permitted"; the
 * caller then tries the whole-row update, which still works for the owner.
 */
export async function setCloudTaskStatus(
  projectId: string,
  taskId: string,
  status: TaskStatus,
): Promise<boolean> {
  const c = await needCloud()
  try {
    const { data, error } = await c.database.rpc('set_task_status', {
      p_project_id: projectId,
      p_task_id: taskId,
      p_status: status,
    })
    if (error) return false
    return data === true
  } catch {
    return false
  }
}

export async function insertCloudRequest(request: ChangeRequest): Promise<void> {
  const c = await needCloud()
  const { error } = await c.database.from('requests').insert({
    id: request.id,
    project_id: request.projectId,
    task_id: request.taskId,
    patch: request.patch,
    base: request.base,
    status: request.status,
  })
  if (error) throw error
}

/*
 * Request decisions.
 *
 * The requests row carries the outcome; the approved content itself is applied
 * to the projects row by the caller (only the organizer reaches here, so the
 * whole-row update passes RLS).
 */
export async function updateCloudRequestRow(request: ChangeRequest): Promise<boolean> {
  const c = await needCloud()
  const { data, error } = await c.database
    .from('requests')
    .update({
      status: request.status,
      reviewed_by: request.reviewedBy ?? null,
      reviewed_at: request.reviewedAt ?? null,
    })
    .eq('id', request.id)
    .select()
  if (error) throw error
  return Array.isArray(data) && data.length > 0
}

/*
 * User directory.
 *
 * Every sign-in makes sure its own profile row exists (id = auth.uid()
 * enforced by RLS), which is what makes real users visible to each other for
 * task assignment. The upsert must never overwrite: once a person has chosen
 * a display name, re-signing-in is not allowed to roll it back to the
 * derived placeholder.
 */
export async function ensureProfile(user: User): Promise<void> {
  const c = await needCloud()
  const { error } = await c.database
    .from('profiles')
    .upsert({ id: user.id, name: user.name }, { onConflict: 'id', ignoreDuplicates: true })
  if (error) throw error
}

/*
 * Rename yourself. RLS only lets the row with id = auth.uid() be touched,
 * so this is an upsert: update when the directory already holds me, insert
 * when a failed earlier write left no row. A collision with somebody else's
 * name surfaces as the unique index error, mapped to "name.taken".
 */
export async function setProfileName(id: string, name: string): Promise<void> {
  const c = await needCloud()
  const { error } = await c.database
    .from('profiles')
    .upsert({ id, name }, { onConflict: 'id' })
  if (error) {
    /* the unique index on lower(name) reports 23505 — pass it up as "taken" */
    if (/23505|duplicate/i.test(error.message)) throw new Error('name.taken')
    throw error
  }
}

export async function loadCloudUsers(self: User): Promise<User[]> {
  const c = await needCloud()
  const { data, error } = await c.database
    .from('profiles')
    .select('id, name')
    .order('created_at', { ascending: true })
    .limit(200)
  if (error) throw error
  const users = (data as ProfileRow[] | null ?? []).map((r) => toUser(r.id, r.name))
  const merged = new Map(users.map((u) => [u.id, u]))
  /*
   * Keep the stored name when there is one: the session's own identity may
   * carry only the derived placeholder, and letting it win would hide a
   * display name the person chose. The same placeholder rule lives in
   * displayName.ts so the two doors can never drift apart.
   */
  const mine = merged.get(self.id)
  const storedName = mine && !isPlaceholderName(mine.name, self.id) ? mine.name : null
  merged.set(self.id, storedName ? { ...self, name: storedName, initials: initialsOf(storedName) } : self)
  return [...merged.values()]
}

export function initialsOf(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/* Cloud ids are opaque; identity fields are derived from the profile. */
export function toUser(id: string, name?: string | null): User {
  const display = name && name.trim().length > 0 ? name.trim() : id.slice(0, 12)
  return {
    id,
    name: display,
    initials: initialsOf(display),
    role: 'member',
    group: 'collab_member',
  }
}
