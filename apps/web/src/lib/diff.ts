import { diffLines } from "diff"

export type DiffLine = { kind: "added" | "removed" | "same"; text: string }

/** Line diff from an older version to the current text, for the history panel. */
export function lineDiff(before: string, after: string): DiffLine[] {
  const out: DiffLine[] = []
  // Compare whole lines: a last line without a newline shouldn't count as changed.
  const withNewline = (s: string) => (s === "" || s.endsWith("\n") ? s : `${s}\n`)
  for (const part of diffLines(withNewline(before), withNewline(after))) {
    const kind = part.added ? "added" : part.removed ? "removed" : "same"
    const lines = part.value.replace(/\n$/, "").split("\n")
    for (const text of lines) out.push({ kind, text })
  }
  return out
}

export function diffSummary(lines: DiffLine[]) {
  return {
    added: lines.filter((l) => l.kind === "added").length,
    removed: lines.filter((l) => l.kind === "removed").length,
  }
}

export type DisplayLine = DiffLine | { kind: "skipped"; count: number }

/** Hide long runs of unchanged lines, keeping a little context around each change. */
export function collapseUnchanged(lines: DiffLine[], context = 2): DisplayLine[] {
  const keep = lines.map((l) => l.kind !== "same")
  if (!keep.some(Boolean)) return lines
  const visible = lines.map((_, i) => {
    for (let j = Math.max(0, i - context); j <= Math.min(lines.length - 1, i + context); j++) {
      if (keep[j]) return true
    }
    return false
  })
  const out: DisplayLine[] = []
  let skipped = 0
  lines.forEach((line, i) => {
    if (visible[i]) {
      if (skipped) out.push({ kind: "skipped", count: skipped })
      skipped = 0
      out.push(line)
    } else skipped++
  })
  if (skipped) out.push({ kind: "skipped", count: skipped })
  return out
}
