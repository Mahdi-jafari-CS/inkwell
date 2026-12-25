import { getPublicDocument } from "@inkwell/db"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import ReactMarkdown from "react-markdown"
import rehypeSanitize from "rehype-sanitize"
import remarkGfm from "remark-gfm"
import { Logo } from "@/components/logo"
import { db } from "@/lib/db"
import { sanitizeSchema } from "@/lib/markdown"
import { plainExcerpt, stats } from "@/lib/utils"

type Props = { params: Promise<{ slug: string }> }

// Public pages are rendered on the server, so they work without JavaScript
// and search engines see the content. Always fresh: the owner may unpublish.
export const dynamic = "force-dynamic"

async function load(slug: string) {
  if (!/^[A-Za-z0-9_-]{6,32}$/.test(slug)) notFound()
  const doc = await getPublicDocument(db(), slug)
  if (!doc) notFound()
  return doc
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const doc = await load((await params).slug)
  return {
    title: doc.title,
    description: plainExcerpt(doc.contentText, 160),
    openGraph: { title: doc.title, type: "article" },
  }
}

export default async function PublicDocumentPage({ params }: Props) {
  const doc = await load((await params).slug)
  const { minutes } = stats(doc.contentText)
  return (
    <>
      <header className="border-b border-zinc-200 dark:border-zinc-800">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Logo />
          <Link
            href="/sign-up"
            className="text-sm font-medium text-ink-600 hover:underline dark:text-ink-200"
          >
            Write your own
          </Link>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-3xl px-4 py-12">
        <p className="mb-2 text-sm text-zinc-600 dark:text-zinc-400">
          {doc.ownerName} · {minutes} min read · Updated{" "}
          <time dateTime={doc.updatedAt.toISOString()}>
            {doc.updatedAt.toLocaleDateString("en", { dateStyle: "medium" })}
          </time>
        </p>
        <article className="prose prose-zinc max-w-none dark:prose-invert prose-a:text-ink-600 dark:prose-a:text-ink-200 prose-code:before:content-none prose-code:after:content-none">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[[rehypeSanitize, sanitizeSchema]]}
          >
            {doc.contentText}
          </ReactMarkdown>
        </article>
      </main>
    </>
  )
}
