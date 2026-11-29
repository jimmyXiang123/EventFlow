/* Similarity between a pasted requirement and the user's own past projects. */

import type { Project } from '../domain/types'
import { matchTemplate } from './planner'

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'will',
  'shall', 'must', 'should', 'have', 'has', 'had', 'not', 'but', 'you', 'your', 'our',
  'their', 'its', 'his', 'her', 'they', 'them', 'can', 'may', 'might', 'into', 'onto',
  'out', 'over', 'under', 'about', 'after', 'before', 'between', 'during', 'than',
  'then', 'there', 'these', 'those', 'when', 'where', 'which', 'while', 'who', 'whom',
  'why', 'how', 'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other', 'some',
  'such', 'only', 'own', 'same', 'too', 'very', 'just', 'also', 'one', 'two', 'three',
  'per', 'via', 'use', 'used', 'using', 'make', 'made', 'get', 'got', 'need', 'needs',
])

export function contentWords(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)

  const out = new Set<string>()
  for (const raw of words) {
    const word = raw.length > 4 && raw.endsWith('s') && !raw.endsWith('ss') ? raw.slice(0, -1) : raw
    if (word.length < 3 && !/[\u4e00-\u9fff]/.test(word)) continue
    if (STOP_WORDS.has(word)) continue
    out.add(word)
  }
  return out
}

function projectText(project: Project): string {
  return [project.name, ...project.tasks.map((t) => `${t.name} ${t.details}`)].join(' ')
}

export interface HistoryMatch {
  project: Project
  score: number
  reasons: Array<{ key: string; params: Record<string, string | number> }>
}

export interface FindOptions {
  threshold?: number
  limit?: number
}

/* Projects worth offering as a starting structure, best first. */
export function findSimilarProjects(
  requirement: string,
  projects: Project[],
  options: FindOptions = {},
): HistoryMatch[] {
  const { threshold = DEFAULT_THRESHOLD, limit = 2 } = options
  const wanted = contentWords(requirement)
  if (wanted.size === 0) return []

  const wantedTemplate = matchTemplate(requirement).template.id
  const matches: HistoryMatch[] = []

  for (const project of projects) {
    if (project.tasks.length === 0) continue

    const have = contentWords(projectText(project))
    const shared: string[] = []
    for (const word of wanted) if (have.has(word)) shared.push(word)

    if (shared.length < 2) continue

    const coverage = shared.length / wanted.size
    const sameProcess = matchTemplate(projectText(project)).template.id === wantedTemplate
    const structure = project.tasks.length >= 2 ? 1 : 0.5

/* Process match carries weight a keyword count cannot see. */
    const score = 0.55 * coverage + 0.35 * (sameProcess ? 1 : 0) + 0.1 * structure
    if (score < threshold) continue

    const reasons: HistoryMatch['reasons'] = []
    if (shared.length > 0) {
      reasons.push({ key: 'similar.sharedWords', params: { words: shared.slice(0, 4).join(', ') } })
    }
    if (sameProcess) reasons.push({ key: 'similar.sameProcess', params: { process: wantedTemplate } })
    reasons.push({ key: 'similar.structure', params: { n: project.tasks.length } })

    matches.push({ project, score, reasons })
  }

  return matches
    .sort((a, b) => {
      if (Math.abs(b.score - a.score) > 0.02) return b.score - a.score
      return b.project.tasks.length - a.project.tasks.length
    })
    .slice(0, limit)
}

/* Calibrated against the seeded corpus, and held in place by `qa logic.test.mjs`. */
export const DEFAULT_THRESHOLD = 0.45
