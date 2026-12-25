"use client"
import { Check, Copy, Globe, Trash2 } from "lucide-react"
import { useEffect, useState, useTransition } from "react"
import { toast } from "sonner"
import { Button, Dialog, Input } from "../ui"
import {
  getSharingAction,
  removeMemberAction,
  setPublicAction,
  shareDocumentAction,
} from "@/app/docs/actions"

type Member = Awaited<ReturnType<typeof getSharingAction>>[number]

export function ShareDialog({
  open,
  onClose,
  documentId,
  publicSlug: initialSlug,
}: {
  open: boolean
  onClose: () => void
  documentId: string
  publicSlug: string | null
}) {
  const [members, setMembers] = useState<Member[] | null>(null)
  const [slug, setSlug] = useState(initialSlug)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [pending, start] = useTransition()

  useEffect(() => {
    if (open) void getSharingAction(documentId).then(setMembers)
  }, [open, documentId])

  const publicUrl =
    slug && typeof window !== "undefined" ? `${window.location.origin}/s/${slug}` : null

  function invite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    setError(null)
    const email = String(form.get("email") ?? "")
    const role = form.get("role") === "viewer" ? "viewer" : "editor"
    start(async () => {
      const res = await shareDocumentAction(documentId, { email, role })
      if (!res.ok) return setError(res.error)
      toast.success(`Shared with ${res.data.name}`)
      formElement.reset()
      setMembers(await getSharingAction(documentId))
    })
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Share document"
      description="Invite people by email or publish a read-only link."
    >
      <form onSubmit={invite} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="share-email" className="sr-only">
          Email address
        </label>
        <Input
          id="share-email"
          name="email"
          type="email"
          placeholder="teammate@company.com"
          required
        />
        <label htmlFor="share-role" className="sr-only">
          Role
        </label>
        <select
          id="share-role"
          name="role"
          defaultValue="editor"
          className="h-10 rounded-lg border border-zinc-300 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        >
          <option value="editor">Can edit</option>
          <option value="viewer">Can view</option>
        </select>
        <Button type="submit" disabled={pending}>
          Invite
        </Button>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}

      <h3 className="mb-2 mt-6 text-sm font-medium">People with access</h3>
      <ul
        className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800"
        aria-busy={members === null}
      >
        {members === null && <li className="p-3 text-sm text-zinc-500">Loading…</li>}
        {members?.length === 0 && (
          <li className="p-3 text-sm text-zinc-600 dark:text-zinc-400">Only you so far.</li>
        )}
        {members?.map((m) => (
          <li key={m.userId} className="flex items-center justify-between gap-3 p-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{m.name}</p>
              <p className="truncate text-xs text-zinc-600 dark:text-zinc-400">{m.email}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-600 dark:text-zinc-400">
                {m.role === "editor" ? "Can edit" : "Can view"}
              </span>
              <button
                type="button"
                className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-red-700 dark:hover:bg-zinc-800"
                aria-label={`Remove ${m.name}`}
                onClick={() =>
                  start(async () => {
                    await removeMemberAction(documentId, m.userId)
                    setMembers(await getSharingAction(documentId))
                  })
                }
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-6 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Globe className="size-5 text-zinc-500" aria-hidden />
            <div>
              <p id="public-label" className="text-sm font-medium">
                Public link
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Anyone with the link can read it.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(slug)}
            aria-labelledby="public-label"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await setPublicAction(documentId, !slug)
                if (res.ok) setSlug(res.data.slug)
              })
            }
            className={`relative h-6 w-11 rounded-full transition ${slug ? "bg-ink-600" : "bg-zinc-300 dark:bg-zinc-700"}`}
          >
            <span
              className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition ${slug ? "left-5.5" : "left-0.5"}`}
            />
          </button>
        </div>
        {publicUrl && (
          <div className="mt-3 flex gap-2">
            <Input
              readOnly
              value={publicUrl}
              aria-label="Public link"
              onFocus={(e) => e.currentTarget.select()}
            />
            <Button
              variant="secondary"
              aria-label="Copy link"
              onClick={async () => {
                await navigator.clipboard.writeText(publicUrl)
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              }}
            >
              {copied ? (
                <Check className="size-4" aria-hidden />
              ) : (
                <Copy className="size-4" aria-hidden />
              )}
            </Button>
          </div>
        )}
      </div>
    </Dialog>
  )
}
