"use client"
import { defaultKeymap, indentWithTab } from "@codemirror/commands"
import { markdown, markdownLanguage } from "@codemirror/lang-markdown"
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language"
import { languages } from "@codemirror/language-data"
import { EditorState } from "@codemirror/state"
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  keymap,
  placeholder,
} from "@codemirror/view"
import { tags as t } from "@lezer/highlight"
import { useEffect, useRef } from "react"
import { yCollab, yUndoManagerKeymap } from "y-codemirror.next"
import type { Awareness } from "y-protocols/awareness"
import * as Y from "yjs"

const highlight = HighlightStyle.define([
  { tag: t.heading1, fontSize: "1.5em", fontWeight: "700" },
  { tag: t.heading2, fontSize: "1.3em", fontWeight: "700" },
  { tag: t.heading3, fontSize: "1.15em", fontWeight: "600" },
  { tag: [t.heading4, t.heading5, t.heading6], fontWeight: "600" },
  { tag: t.strong, fontWeight: "700" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: t.link, color: "var(--hl-link)", textDecoration: "underline" },
  { tag: t.url, color: "var(--hl-link)" },
  { tag: [t.processingInstruction, t.meta], color: "var(--hl-meta)" },
  { tag: t.monospace, fontFamily: "var(--font-mono)", color: "var(--hl-code)" },
  { tag: t.quote, color: "var(--hl-quote)", fontStyle: "italic" },
  { tag: t.keyword, color: "var(--hl-keyword)" },
  { tag: t.string, color: "var(--hl-string)" },
  { tag: t.comment, color: "var(--hl-meta)", fontStyle: "italic" },
  { tag: t.number, color: "var(--hl-number)" },
])

const theme = EditorView.theme({
  "&": { backgroundColor: "transparent", color: "inherit" },
  ".cm-content": { caretColor: "var(--color-ink-600)" },
  ".cm-activeLine": { backgroundColor: "rgba(59, 108, 246, 0.05)" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": {
    backgroundColor: "rgba(59, 108, 246, 0.2) !important",
  },
  ".cm-placeholder": { color: "var(--hl-meta)" },
  ".cm-line": { padding: "0 28px" },
})

export function CodeMirrorEditor({
  text,
  awareness,
  editable,
}: {
  text: Y.Text
  awareness: Awareness
  editable: boolean
}) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!host.current) return
    // Undo only reverts your own changes, never a collaborator's.
    const undoManager = new Y.UndoManager(text)
    const view = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: text.toString(),
        extensions: [
          keymap.of([...yUndoManagerKeymap, indentWithTab, ...defaultKeymap]),
          markdown({ base: markdownLanguage, codeLanguages: languages }),
          syntaxHighlighting(highlight),
          EditorView.lineWrapping,
          drawSelection(),
          highlightActiveLine(),
          placeholder(
            editable
              ? "Start writing… Markdown works: # heading, **bold**, - [ ] task"
              : "This document is empty.",
          ),
          EditorState.readOnly.of(!editable),
          EditorView.editable.of(editable),
          EditorView.contentAttributes.of({
            "aria-label": "Document content",
            "aria-multiline": "true",
          }),
          theme,
          yCollab(text, awareness, { undoManager }),
        ],
      }),
    })
    return () => {
      view.destroy()
      undoManager.destroy()
    }
  }, [text, awareness, editable])

  return <div ref={host} className="h-full" data-testid="editor" />
}
