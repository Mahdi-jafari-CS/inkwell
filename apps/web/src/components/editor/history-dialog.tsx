"use client"
import { Bookmark, Clock, RotateCcw } from "lucide-react"
import { useEffect, useMemo, useState, useTransition } from "react"
import { toast } from "sonner"
import * as Y from "yjs"
import { Badge, Button, Dialog, Input } from "../ui"
import { getVersionTextAction, listVersionsAction, saveVersionAction } from "@/app/docs/actions"
import { collapseUnchanged, diffSummary, lineDiff } from "@/lib/diff"
import { cn, timeAgo } from "@/lib/utils"
import { replaceText, toBase64 } from "@/lib/ydoc"

type Version = Awaited<ReturnType<typeof listVersionsAction>>[number]

export function HistoryDialog({
  open,
  onClose,
  documentId,
  doc,
  text,
  current,
  canEdit,
}: {
  open: boolean
  onClose: () => void
  documentId: string
  doc: Y.Doc
  text: Y.Text
  current: string
  canEdit: boolean
}) {
  const [versions, setVersions] = useState<Version[] | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [texts, setTexts] = useState<Record<string, string>>({})
  const [label, setLabel] = useState("")
  const [pending, start] = useTransition()

  useEffect(() => {
    if (!open) return
    void listVersionsAction(documentId).then((list) => {
      setVersions(list)
      setSelected((s) => s ?? list[0]?.id ?? null)
    })
  }, [open, documentId])

  useEffect(() => {
    if (!selected || selected in texts) return
    void getVersionTextAction(documentId, selected).then((r) => {
      if (r.ok) setTexts((t) => ({ ...t, [selected]: r.data }))
    })
  }, [selected, documentId, texts])

  const selectedText = selected ? (texts[selected] ?? null) : null

  const fullDiff = useMemo(
    () => (selectedText === null ? null : lineDiff(selectedText, current)),
    [selectedText, current],
  )
  const summary = fullDiff ? diffSummary(fullDiff) : null
  const diff = fullDiff ? collapseUnchanged(fullDiff) : null

  function save() {
    start(async () => {
      const res = await saveVersionAction(documentId, toBase64(Y.encodeStateAsUpdate(doc)), label)
      if (!res.ok) return void toast.error(res.error)
      setLabel("")
      toast.success("Version saved")
      const list = await listVersionsAction(documentId)
      setVersions(list)
      setSelected(list[0]?.id ?? null)
    })
  }

  function restore() {
    if (selectedText === null) return
    // Restoring is just another edit: it syncs to everyone and can be undone.
    replaceText(text, selectedText)
    toast.success("Version restored. Undo with Ctrl+Z if that was a mistake.")
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Version history"
      description="Compare a past version with the current text."
      wide
    >
      {canEdit && (
        <form
          className="mb-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <label htmlFor="version-label" className="sr-only">
            Version name
          </label>
          <Input
            id="version-label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Name this version (optional)"
            maxLength={80}
          />
          <Button
            type="submit"
            variant="secondary"
            disabled={pending}
            className="shrink-0 whitespace-nowrap"
          >
            <Bookmark className="size-4" aria-hidden /> Save version
          </Button>
        </form>
      )}
      <div className="grid min-h-80 gap-4 md:grid-cols-[220px_1fr]">
        <ul className="max-h-96 space-y-1 overflow-y-auto" aria-label="Versions">
          {versions === null && <li className="text-sm text-zinc-500">Loading…</li>}
          {versions?.length === 0 && (
            <li className="text-sm text-zinc-600 dark:text-zinc-400">
              No versions yet. Inkwell takes one automatically every 10 minutes while you write.
            </li>
          )}
          {versions?.map((v) => (
            <li key={v.id}>
              <button
                type="button"
                onClick={() => setSelected(v.id)}
                aria-current={selected === v.id}
                className={cn(
                  "w-full rounded-lg px-3 py-2 text-left text-sm",
                  selected === v.id
                    ? "bg-ink-50 dark:bg-ink-900"
                    : "hover:bg-zinc-100 dark:hover:bg-zinc-800",
                )}
              >
                <span className="flex items-center gap-2 font-medium">
                  {v.kind === "manual" ? (
                    <Bookmark className="size-3.5" aria-hidden />
                  ) : (
                    <Clock className="size-3.5" aria-hidden />
                  )}
                  <span className="truncate">
                    {v.label ?? (v.kind === "auto" ? "Autosave" : "Saved version")}
                  </span>
                </span>
                <span className="text-xs text-zinc-600 dark:text-zinc-400">
                  {timeAgo(v.createdAt)}
                  {v.authorName ? ` · ${v.authorName}` : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="min-w-0 rounded-lg border border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center justify-between gap-2 border-b border-zinc-200 px-3 py-2 dark:border-zinc-800">
            <span className="flex gap-2 text-xs">
              {summary && (
                <>
                  <Badge tone="green">+{summary.added}</Badge>
                  <Badge>−{summary.removed}</Badge>
                  <span className="text-zinc-600 dark:text-zinc-400">
                    lines changed since this version
                  </span>
                </>
              )}
            </span>
            {canEdit && (
              <Button size="sm" onClick={restore} disabled={selectedText === null}>
                <RotateCcw className="size-3.5" aria-hidden /> Restore
              </Button>
            )}
          </div>
          <pre
            className="max-h-80 overflow-auto p-3 font-mono text-xs leading-5"
            data-testid="diff"
          >
            {diff === null ? (
              <span className="text-zinc-500">{selected ? "Loading…" : "Pick a version."}</span>
            ) : (
              diff.map((line, i) =>
                line.kind === "skipped" ? (
                  <div
                    key={i}
                    className="my-1 select-none rounded bg-zinc-100 px-2 py-0.5 text-center text-zinc-500 dark:bg-zinc-800"
                  >
                    {line.count} unchanged {line.count === 1 ? "line" : "lines"}
                  </div>
                ) : (
                  <div
                    key={i}
                    className={cn(
                      "whitespace-pre-wrap px-1",
                      line.kind === "added" &&
                        "bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100",
                      line.kind === "removed" &&
                        "bg-red-50 text-red-900 line-through dark:bg-red-950 dark:text-red-100",
                    )}
                  >
                    <span aria-hidden className="mr-2 select-none text-zinc-400">
                      {line.kind === "added" ? "+" : line.kind === "removed" ? "−" : " "}
                    </span>
                    <span className="sr-only">
                      {line.kind === "added"
                        ? "Added: "
                        : line.kind === "removed"
                          ? "Removed: "
                          : ""}
                    </span>
                    {line.text || " "}
                  </div>
                ),
              )
            )}
          </pre>
        </div>
      </div>
    </Dialog>
  )
}
