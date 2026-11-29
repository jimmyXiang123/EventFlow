/*
 * Display-name rules, in one place so the two doors agree.
 *
 * A display name replaces the derived placeholder ("212512587954") that an
 * account gets when it signs up. It must be non-empty, short, and unique
 * against the directory, case-insensitively — "Jiale" and "jiale" are the
 * same person to a reader. Uniqueness is enforced for real by a unique index
 * on lower(name) in the database; this module is what the UI checks first.
 */

export const MIN_DISPLAY_NAME = 2
export const MAX_DISPLAY_NAME = 40

export type NameCheck = { ok: true; name: string } | { ok: false; error: string }

export function validateDisplayName(raw: string): NameCheck {
  const name = raw.trim().replace(/\s+/g, ' ')
  if (name.length < MIN_DISPLAY_NAME) return { ok: false, error: 'name.tooShort' }
  if (name.length > MAX_DISPLAY_NAME) return { ok: false, error: 'name.tooLong' }
  if (!/[\p{L}\p{N}]/u.test(name)) return { ok: false, error: 'name.noLetters' }
  return { ok: true, name }
}

/* Does `taken` (the directory) already hold this name, ignoring case and our own row? */
export function isNameTaken(taken: Array<{ id: string; name: string }>, name: string, exceptId?: string): boolean {
  const needle = name.trim().toLowerCase()
  return taken.some((row) => row.id !== exceptId && row.name.trim().toLowerCase() === needle)
}

/*
 * Is a profile row still just the derived placeholder?
 *
 * toUser() falls back to id.slice(0, 12) when the stored name is empty, and
 * the very first sign-ins stored exactly that. A name that equals the
 * placeholder, or that is a run of pure digits, has never been chosen by a
 * person and should prompt for one.
 */
export function isPlaceholderName(name: string | null | undefined, id: string): boolean {
  const value = (name ?? '').trim()
  if (value.length === 0) return true
  if (value === id.slice(0, 12)) return true
  return /^\d{6,}$/.test(value)
}
