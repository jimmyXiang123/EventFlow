/* The seam where a language model would be introduced. */

import { generatePlan } from './planner'
import type { GenerateOptions, GeneratedPlan } from './planner'

export interface PlanExtractor {
  id: string
  label: string
  build: (options: GenerateOptions, uid: (prefix: string) => string) => GeneratedPlan
}

export const ruleBasedPlanner: PlanExtractor = {
  id: 'rules',
  label: 'Rule-based extraction',
  build: (options, uid) => generatePlan(options, uid),
}

export const EXTRACTORS: PlanExtractor[] = [ruleBasedPlanner]

export const DEFAULT_EXTRACTOR: PlanExtractor = ruleBasedPlanner
