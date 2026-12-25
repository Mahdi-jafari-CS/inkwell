import { describe, expect, it } from "vitest"
import * as Y from "yjs"
import { fromBase64, replaceText, stateFromMarkdown, toBase64 } from "@/lib/ydoc"

function text(initial: string) {
  const doc = new Y.Doc()
  const t = doc.getText("content")
  t.insert(0, initial)
  return { doc, t }
}

describe("replaceText", () => {
  it("replaces content with a minimal edit", () => {
    const { doc, t } = text("Hello brave new world")
    const ops: Array<unknown> = []
    t.observe((e) => ops.push(...e.changes.delta))
    replaceText(t, "Hello new world")
    expect(t.toString()).toBe("Hello new world")
    // Only the changed middle is touched, not the whole string.
    expect(ops).toEqual([{ retain: 6 }, { delete: 6 }])
    doc.destroy()
  })

  it("is a no-op when nothing changed", () => {
    const { t } = text("same")
    let calls = 0
    t.observe(() => calls++)
    replaceText(t, "same")
    expect(calls).toBe(0)
  })

  it("keeps a collaborator's concurrent edit elsewhere in the text", () => {
    const a = text("one two three")
    const b = new Y.Doc()
    Y.applyUpdate(b, Y.encodeStateAsUpdate(a.doc))
    b.getText("content").insert(0, ">> ")
    replaceText(a.t, "one 2 three")
    Y.applyUpdate(a.doc, Y.encodeStateAsUpdate(b))
    Y.applyUpdate(b, Y.encodeStateAsUpdate(a.doc))
    expect(a.t.toString()).toBe(">> one 2 three")
    expect(b.getText("content").toString()).toBe(">> one 2 three")
  })
})

describe("base64 helpers", () => {
  it("round-trips large binary states", () => {
    const state = stateFromMarkdown("x".repeat(200_000))
    const back = fromBase64(toBase64(state))
    expect(back).toEqual(state)
    const doc = new Y.Doc()
    Y.applyUpdate(doc, back)
    expect(doc.getText("content").length).toBe(200_000)
  })
})
