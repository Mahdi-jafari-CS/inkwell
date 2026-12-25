/** Cursor colors with at least 4.5:1 contrast against white text labels. */
export const CURSOR_COLORS = [
  "#b42318", // red
  "#b54708", // orange
  "#027a48", // green
  "#0e7090", // teal
  "#175cd3", // blue
  "#5925dc", // violet
  "#c11574", // pink
  "#4e5ba6", // indigo
] as const

/** Stable color per user id, so a person keeps the same cursor color everywhere. */
export function colorFor(id: string): string {
  let hash = 0
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0
  }
  return CURSOR_COLORS[Math.abs(hash) % CURSOR_COLORS.length]!
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  const first = parts[0]![0] ?? ""
  const last = parts.length > 1 ? (parts[parts.length - 1]![0] ?? "") : ""
  return (first + last).toUpperCase()
}
