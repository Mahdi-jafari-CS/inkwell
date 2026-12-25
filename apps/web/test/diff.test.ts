import { describe, expect, it } from "vitest"
import { collapseUnchanged, diffSummary, lineDiff } from "@/lib/diff"

describe("lineDiff", () => {
  it("marks added, removed and unchanged lines", () => {
    const lines = lineDiff("a\nb\nc", "a\nB\nc\nd")
    expect(lines).toEqual([
      { kind: "same", text: "a" },
      { kind: "removed", text: "b" },
      { kind: "added", text: "B" },
      { kind: "same", text: "c" },
      { kind: "added", text: "d" },
    ])
    expect(diffSummary(lines)).toEqual({ added: 2, removed: 1 })
  })

  it("handles identical and empty documents", () => {
    expect(diffSummary(lineDiff("same", "same"))).toEqual({ added: 0, removed: 0 })
    expect(lineDiff("", "new")).toEqual([{ kind: "added", text: "new" }])
  })
})

describe("collapseUnchanged", () => {
  it("keeps context around changes and folds the rest", () => {
    const before = Array.from({ length: 20 }, (_, i) => `line ${i}`).join("\n")
    const after = before.replace("line 10", "LINE 10")
    const out = collapseUnchanged(lineDiff(before, after))
    expect(out[0]).toEqual({ kind: "skipped", count: 8 })
    expect(out.filter((l) => l.kind !== "skipped")).toHaveLength(6)
    expect(out.at(-1)).toEqual({ kind: "skipped", count: 7 })
  })
  it("leaves identical documents alone", () => {
    expect(collapseUnchanged(lineDiff("a\nb", "a\nb"))).toHaveLength(2)
  })
})
