import * as Y from "yjs"

/**
 * Replace the whole text with `next` as one minimal edit: keep the common
 * prefix and suffix and only change the middle. Other people's cursors stay
 * put, and the change shows up as a single undoable step.
 */
export function replaceText(text: Y.Text, next: string, origin?: unknown) {
  const current = text.toString()
  if (current === next) return
  let start = 0
  const max = Math.min(current.length, next.length)
  while (start < max && current[start] === next[start]) start++
  let endCur = current.length
  let endNext = next.length
  while (endCur > start && endNext > start && current[endCur - 1] === next[endNext - 1]) {
    endCur--
    endNext--
  }
  text.doc!.transact(() => {
    if (endCur > start) text.delete(start, endCur - start)
    if (endNext > start) text.insert(start, next.slice(start, endNext))
  }, origin)
}

export function toBase64(bytes: Uint8Array): string {
  let binary = ""
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}

export function fromBase64(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** Build a Yjs state that holds `markdown`; used by seeding and imports. */
export function stateFromMarkdown(markdown: string, field = "content"): Uint8Array {
  const doc = new Y.Doc()
  doc.getText(field).insert(0, markdown)
  return Y.encodeStateAsUpdate(doc)
}
