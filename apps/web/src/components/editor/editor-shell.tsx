"use client"
import { canEdit as roleCanEdit, canManage, type Role } from "@inkwell/shared"
import { ArrowLeft, Columns2, Download, Eye, History, PenLine, Share2, Trash2 } from "lucide-react"
import Link from "next/link"
import { useEffect, useState, useTransition } from "react"
import { toast } from "sonner"
import { ThemeToggle } from "../theme-toggle"
import { Button, Dialog } from "../ui"
import { CodeMirrorEditor } from "./codemirror"
import { HistoryDialog } from "./history-dialog"
import { ConnectionPill, Presence } from "./presence"
import { MarkdownPreview } from "./preview"
import { ShareDialog } from "./share-dialog"
import { useCollab, useConnection, usePeers, useText } from "./use-collab"
import { deleteDocumentAction, renameDocumentAction } from "@/app/docs/actions"
import { cn, stats } from "@/lib/utils"

type Layout = "split" | "write" | "preview"

export function EditorShell(props: {
  documentId: string
  title: string
  role: Role
  ownerName: string
  publicSlug: string | null
  collabUrl: string
  user: { name: string; color: string }
}) {
  const { documentId, role } = props
  const editable = roleCanEdit(role)
  const { collab, authError } = useCollab({ documentId, url: props.collabUrl, user: props.user })
  const connection = useConnection(collab?.provider)
  const peers = usePeers(collab?.provider)
  const markdown = useText(collab?.text)
  const [layout, setLayout] = useState<Layout>(editable ? "split" : "preview")
  const [dialog, setDialog] = useState<"share" | "history" | "delete" | null>(null)
  const { words, minutes } = stats(markdown)

  // Ctrl/Cmd+S: there's nothing to save manually, so say so instead of opening the browser dialog.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault()
        toast("Inkwell saves as you type", { description: "Open History to name a version." })
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  function download() {
    const blob = new Blob([markdown], { type: "text/markdown" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = `${props.title.replace(/[^\p{L}\p{N}\- ]+/gu, "").trim() || "document"}.md`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-zinc-200 px-3 dark:border-zinc-800">
        <Link
          href="/docs"
          className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          aria-label="Back to documents"
        >
          <ArrowLeft className="size-4" aria-hidden />
        </Link>
        <TitleInput documentId={documentId} initial={props.title} editable={editable} />
        <ConnectionPill {...connection} />
        <div className="ml-auto flex items-center gap-1">
          <Presence peers={peers} />
          <div className="mx-2 hidden h-6 w-px bg-zinc-200 sm:block dark:bg-zinc-800" />
          <LayoutSwitch layout={layout} onChange={setLayout} editable={editable} />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDialog("history")}
            aria-label="Version history"
          >
            <History className="size-4" aria-hidden />
          </Button>
          <Button variant="ghost" size="sm" onClick={download} aria-label="Download as markdown">
            <Download className="size-4" aria-hidden />
          </Button>
          {canManage(role) && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDialog("delete")}
                aria-label="Delete document"
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
              <Button size="sm" onClick={() => setDialog("share")}>
                <Share2 className="size-4" aria-hidden /> Share
              </Button>
            </>
          )}
          <ThemeToggle />
        </div>
      </header>

      {!editable && (
        <p className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
          You can view this document. Ask {props.ownerName} for edit access.
        </p>
      )}
      {authError && (
        <p
          role="alert"
          className="border-b border-red-200 bg-red-50 px-4 py-2 text-center text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-100"
        >
          {authError}
        </p>
      )}

      <main
        id="main"
        className="grid min-h-0 flex-1"
        style={{ gridTemplateColumns: layout === "split" ? "1fr 1fr" : "1fr" }}
      >
        {layout !== "preview" && (
          <section aria-label="Editor" className="min-h-0 overflow-hidden">
            {collab ? (
              <CodeMirrorEditor
                text={collab.text}
                awareness={collab.provider.awareness!}
                editable={editable}
              />
            ) : (
              <div className="p-7 text-sm text-zinc-500">Loading…</div>
            )}
          </section>
        )}
        {layout !== "write" && (
          <section
            aria-label="Preview"
            className={cn(
              "min-h-0 overflow-y-auto",
              layout === "split" &&
                "border-l border-zinc-200 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-900/40",
            )}
          >
            <MarkdownPreview source={markdown} />
          </section>
        )}
      </main>

      <footer className="flex h-8 shrink-0 items-center justify-between border-t border-zinc-200 px-4 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
        <span>
          {words.toLocaleString()} words · {minutes} min read
        </span>
        <span>
          Markdown · {role === "owner" ? "Owner" : role === "editor" ? "Editor" : "Viewer"}
        </span>
      </footer>

      {collab && (
        <HistoryDialog
          open={dialog === "history"}
          onClose={() => setDialog(null)}
          documentId={documentId}
          doc={collab.doc}
          text={collab.text}
          current={markdown}
          canEdit={editable}
        />
      )}
      {canManage(role) && (
        <>
          <ShareDialog
            open={dialog === "share"}
            onClose={() => setDialog(null)}
            documentId={documentId}
            publicSlug={props.publicSlug}
          />
          <DeleteDialog
            open={dialog === "delete"}
            onClose={() => setDialog(null)}
            documentId={documentId}
            title={props.title}
          />
        </>
      )}
    </div>
  )
}

function TitleInput({
  documentId,
  initial,
  editable,
}: {
  documentId: string
  initial: string
  editable: boolean
}) {
  const [value, setValue] = useState(initial)
  const [saved, setSaved] = useState(initial)
  const [, start] = useTransition()

  function commit() {
    const next = value.trim()
    if (!next) return setValue(saved)
    if (next === saved) return
    start(async () => {
      const res = await renameDocumentAction(documentId, next)
      if (!res.ok) {
        toast.error(res.error)
        setValue(saved)
      } else setSaved(next)
    })
  }

  if (!editable) return <h1 className="truncate font-semibold">{initial}</h1>
  return (
    <>
      <label htmlFor="doc-title" className="sr-only">
        Document title
      </label>
      <input
        id="doc-title"
        value={value}
        maxLength={120}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="min-w-0 max-w-xs flex-1 truncate rounded-md bg-transparent px-2 py-1 font-semibold hover:bg-zinc-100 focus:bg-white dark:hover:bg-zinc-800 dark:focus:bg-zinc-900"
      />
    </>
  )
}

function LayoutSwitch({
  layout,
  onChange,
  editable,
}: {
  layout: Layout
  onChange: (l: Layout) => void
  editable: boolean
}) {
  const options: Array<{ value: Layout; label: string; icon: typeof Eye }> = [
    ...(editable ? [{ value: "write" as const, label: "Write", icon: PenLine }] : []),
    { value: "split", label: "Split view", icon: Columns2 },
    { value: "preview", label: "Preview", icon: Eye },
  ]
  return (
    <div
      role="radiogroup"
      aria-label="Layout"
      className="hidden rounded-lg border border-zinc-200 p-0.5 sm:flex dark:border-zinc-800"
    >
      {options.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={layout === value}
          aria-label={label}
          onClick={() => onChange(value)}
          className={cn(
            "rounded-md p-1.5",
            layout === value
              ? "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
              : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100",
          )}
        >
          <Icon className="size-4" aria-hidden />
        </button>
      ))}
    </div>
  )
}

function DeleteDialog({
  open,
  onClose,
  documentId,
  title,
}: {
  open: boolean
  onClose: () => void
  documentId: string
  title: string
}) {
  const [pending, start] = useTransition()
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Delete this document?"
      description={`“${title}” and its history will be deleted for everyone. This can't be undone.`}
    >
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="danger"
          disabled={pending}
          onClick={() => start(() => deleteDocumentAction(documentId))}
        >
          Delete document
        </Button>
      </div>
    </Dialog>
  )
}
