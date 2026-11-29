/* Turning a proposed edit into something the organizer can review. */

import type { ChangeRequest, Task, TaskPatch } from '../domain/types'

export interface TaskChange {
  patch: TaskPatch
  base: TaskPatch
}

/* What a draft actually changes, or `null` when it changes nothing. */
export function diffTask(original: Task, draft: Task): TaskChange | null {
  const patch: TaskPatch = {}
  const base: TaskPatch = {}

// The sheet trims a name on save; compare the trimmed form so trailing spaces alone never look like a change worth approving.
  const name = draft.name.trim()
  if (name !== original.name) {
    patch.name = name
    base.name = original.name
  }
  if (draft.details !== original.details) {
    patch.details = draft.details
    base.details = original.details
  }
  if (draft.date !== original.date) {
    patch.date = draft.date
    base.date = original.date
  }
  if (draft.startTime !== original.startTime) {
    patch.startTime = draft.startTime
    base.startTime = original.startTime
  }
  if (draft.endTime !== original.endTime) {
    patch.endTime = draft.endTime
    base.endTime = original.endTime
  }

  return Object.keys(patch).length > 0 ? { patch, base } : null
}

export function isStale(request: ChangeRequest, task: Task): boolean {
  return (Object.keys(request.base) as Array<keyof TaskPatch>).some(
    (key) => task[key] !== request.base[key],
  )
}
