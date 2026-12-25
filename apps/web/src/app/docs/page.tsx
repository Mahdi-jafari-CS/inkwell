import { listDocuments, searchDocuments, type DocumentSummary } from "@inkwell/db"
import { searchQuerySchema } from "@inkwell/shared"
import { FileText, Globe, Plus } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { SearchBox } from "@/components/search-box"
import { SiteHeader } from "@/components/site-header"
import { Badge } from "@/components/ui"
import { buttonClass } from "@/components/ui-classes"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import { plainExcerpt, timeAgo } from "@/lib/utils"
import { createDocumentAction } from "./actions"

export const metadata: Metadata = { title: "Documents" }

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const user = await requireUser()
  const q = searchQuerySchema.catch("").parse((await searchParams).q ?? "")
  const results: Array<DocumentSummary & { snippet?: string }> = q
    ? await searchDocuments(db(), user.id, q)
    : await listDocuments(db(), user.id)

  return (
    <>
      <SiteHeader user={user} />
      <main id="main" className="mx-auto max-w-6xl px-4 py-10">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Documents</h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Everything you own or that was shared with you.
            </p>
          </div>
          <form action={createDocumentAction}>
            <button type="submit" className={buttonClass("primary")}>
              <Plus className="size-4" aria-hidden /> New document
            </button>
          </form>
        </div>

        <SearchBox initial={q} />

        <p className="sr-only" role="status" aria-live="polite">
          {q ? `${results.length} results for ${q}` : `${results.length} documents`}
        </p>

        {results.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-zinc-300 p-12 text-center dark:border-zinc-700">
            <FileText className="mx-auto mb-3 size-8 text-zinc-400" aria-hidden />
            <p className="font-medium">{q ? `Nothing matches “${q}”` : "No documents yet"}</p>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {q
                ? "Try fewer or shorter words."
                : "Create one and invite someone to write with you."}
            </p>
          </div>
        ) : (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Documents">
            {results.map((doc) => (
              <li key={doc.id}>
                <Link
                  href={`/docs/${doc.id}`}
                  className="group flex h-full flex-col rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-ink-500 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <h2 className="line-clamp-1 font-semibold group-hover:text-ink-700 dark:group-hover:text-ink-200">
                      {doc.title}
                    </h2>
                    {doc.isPublic && (
                      <Globe
                        className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                        aria-label="Public"
                      />
                    )}
                  </div>
                  {doc.snippet ? (
                    <p
                      className="markdown line-clamp-3 text-sm text-zinc-600 dark:text-zinc-400"
                      // ts_headline output: the document text is escaped below, only <mark> survives.
                      dangerouslySetInnerHTML={{ __html: safeSnippet(doc.snippet) }}
                    />
                  ) : (
                    <p className="line-clamp-3 text-sm text-zinc-600 dark:text-zinc-400">
                      {plainExcerpt(doc.excerpt) || <span className="italic">Empty document</span>}
                    </p>
                  )}
                  <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs text-zinc-600 dark:text-zinc-400">
                    <span>
                      {doc.role === "owner" ? "You" : doc.ownerName} · {timeAgo(doc.updatedAt)}
                    </span>
                    {doc.role !== "owner" && <Badge tone="ink">{doc.role}</Badge>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  )
}

/** Escape everything, then restore only the <mark> tags Postgres inserted. */
function safeSnippet(snippet: string) {
  return snippet
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/&lt;mark&gt;/g, "<mark>")
    .replace(/&lt;\/mark&gt;/g, "</mark>")
}
