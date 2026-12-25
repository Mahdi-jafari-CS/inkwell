/**
 * Access model for a document.
 *
 * - owner:  full control (edit, share, delete, restore versions)
 * - editor: can edit content and restore versions
 * - viewer: read-only, still sees live changes and other people's cursors
 */
export const ROLES = ["owner", "editor", "viewer"] as const
export type Role = (typeof ROLES)[number]

const rank: Record<Role, number> = { viewer: 0, editor: 1, owner: 2 }

export function atLeast(role: Role | null | undefined, required: Role): boolean {
  if (!role) return false
  return rank[role] >= rank[required]
}

export const canView = (role: Role | null | undefined) => atLeast(role, "viewer")
export const canEdit = (role: Role | null | undefined) => atLeast(role, "editor")
export const canManage = (role: Role | null | undefined) => atLeast(role, "owner")

/** Pick the strongest of several grants (e.g. direct share + public link). */
export function strongest(...roles: Array<Role | null | undefined>): Role | null {
  let best: Role | null = null
  for (const r of roles) {
    if (r && (!best || rank[r] > rank[best])) best = r
  }
  return best
}
