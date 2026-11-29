/* "Start from something that already exists" for the creation dialog. */

import type { Project, Task } from '../domain/types'
import { projectsFor } from './access'
import { contentWords } from './similarity'

export interface RecommendedTask {
  task: Task
  project: Project
  reason: 'match' | 'recent'
}

export function recommendTasks(
  query: string,
  projects: Project[],
  userId: string,
  limit = 3,
): RecommendedTask[] {
// Account isolation first: another account's tasks are never offered.
  const visible = projectsFor(userId, projects)
  const all = visible.flatMap((project) =>
    project.tasks.map((task) => ({ task, project })),
  )
  const words = new Set(contentWords(query))

  if (query.trim().length === 0 || words.size === 0) {
    return all
      .sort((a, b) => b.task.date.localeCompare(a.task.date))
      .slice(0, limit)
      .map((entry) => ({ ...entry, reason: 'recent' as const }))
  }

  const scored = all
    .map((entry) => {
      const taskWords = contentWords(`${entry.task.name} ${entry.task.details}`)
      let shared = 0
      for (const word of words) if (taskWords.has(word)) shared += 1
      return { ...entry, score: shared / Math.max(1, words.size) }
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || b.task.date.localeCompare(a.task.date))
    .slice(0, limit)
    .map(({ score: _score, ...entry }) => ({ ...entry, reason: 'match' as const }))

  if (scored.length > 0) return scored
  return all
    .sort((a, b) => b.task.date.localeCompare(a.task.date))
    .slice(0, limit)
    .map((entry) => ({ ...entry, reason: 'recent' as const }))
}
