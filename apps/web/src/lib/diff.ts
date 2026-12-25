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
