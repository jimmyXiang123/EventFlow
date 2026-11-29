/* Domain model, shaped to the group's paper prototype. */

export type Page = 'home' | 'personal' | 'team' | 'history'

export type TeamTab = 'overview' | 'tasks'

export type TaskStatus = 'todo' | 'in_progress' | 'at_risk' | 'blocked' | 'done'

export type ProjectKind = 'personal' | 'team'

/* The four CW1 user groups, named as the group's report names them. */
export type TaskGroup =
  | 'individual_executor'
  | 'individual_optimizer'
  | 'collab_member'
  | 'collab_coordinator'

export type Role = 'coordinator' | 'member'

export interface User {
  id: string
  name: string
  initials: string
  role: Role
  group: TaskGroup
}

export interface Task {
  id: string
  projectId: string
  name: string
  details: string
  date: string
  startTime: string
  endTime: string
  ownerId: string
  status: TaskStatus
  dependsOn: string[]
  link: 'start' | 'end'
  requirement?: string
}

export interface Project {
  id: string
  name: string
  kind: ProjectKind
  createdBy: string
  startDate: string
  endDate: string
  favourite: boolean
  lastOpened: string
  tasks: Task[]
}

/* The fields an executor may propose a change to. */
export type TaskPatch = Partial<Pick<Task, 'name' | 'details' | 'date' | 'startTime' | 'endTime'>>

/* A proposed edit, waiting on the organizer. */
export interface ChangeRequest {
  id: string
  taskId: string
  projectId: string
  authorId: string
  patch: TaskPatch
  base: TaskPatch
  createdAt: string
  status: 'pending' | 'approved' | 'rejected'
  reviewedBy?: string
  reviewedAt?: string
}

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  at_risk: 'At risk',
  blocked: 'Blocked',
  done: 'Done',
}

export const KIND_LABEL: Record<ProjectKind, string> = {
  personal: 'Personal project',
  team: 'Team project',
}

export const GROUP_LABEL: Record<TaskGroup, string> = {
  individual_executor: 'Individual Task Executor',
  individual_optimizer: 'Individual Workflow Optimizer',
  collab_member: 'Collaborative Member',
  collab_coordinator: 'Collaborative Coordinator',
}

export const GROUP_HOME: Record<TaskGroup, { page: Page; tab?: TeamTab }> = {
  individual_executor: { page: 'home' },
  individual_optimizer: { page: 'history' },
  collab_member: { page: 'team', tab: 'tasks' },
  collab_coordinator: { page: 'team', tab: 'overview' },
}
