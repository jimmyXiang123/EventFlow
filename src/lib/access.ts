/* Who is who, per project. */

import type { Project, Task } from '../domain/types'

export type Relation = 'organizer' | 'executor' | 'member'

/*
 * A team project belongs to everyone on the team: even before any task is
 * assigned, every signed-in user can see it. A personal project stays private
 * to its creator and to the people assigned inside it.
 */
export function relationOf(userId: string, project: Project): Relation | null {
  if (project.createdBy === userId) return 'organizer'
  if (project.tasks.some((task) => task.ownerId === userId)) return 'executor'
  if (project.kind === 'team') return 'member'
  return null
}

export function projectsFor(userId: string, projects: Project[]): Project[] {
  return projects.filter((project) => relationOf(userId, project) !== null)
}

export function projectsWithMyTasks(userId: string, projects: Project[]): Project[] {
  return projects.filter((project) => project.tasks.some((task) => task.ownerId === userId))
}

export function canEditTask(userId: string, project: Project): boolean {
  return relationOf(userId, project) === 'organizer'
}

export function canUpdateStatus(userId: string, project: Project, task: Task): boolean {
  return relationOf(userId, project) === 'organizer' || task.ownerId === userId
}
