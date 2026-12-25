import { describe, expect, it } from "vitest"
import { diffSummary, lineDiff } from "@/lib/diff"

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
