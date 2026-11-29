/**
 * Resolve extensionless relative imports to `.ts` for the test runner.
 *
 * The sources are written the way a bundler expects — `from './planner'` without an
 * extension — because both Vite and `tsc` resolve that. Plain Node does not, so the
 * logic tests need a resolve hook to import the real files.
 *
 * This is a loader module used through `module.register()` rather than
 * `module.registerHooks()`, because the latter only exists from Node 22.15 and the
 * project has to run on whatever Node the group has installed. `register()` has
 * been available since 20.6.
 */

import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && !/\.[cm]?[jt]sx?$/.test(specifier) && context.parentURL) {
    for (const suffix of ['.ts', '.tsx']) {
      try {
        const candidate = new URL(specifier + suffix, context.parentURL)
        if (existsSync(fileURLToPath(candidate))) {
          return nextResolve(specifier + suffix, context)
        }
      } catch {
        /* fall through and let Node report the original failure */
      }
    }
  }
  return nextResolve(specifier, context)
}
