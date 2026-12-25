"use client"
import { memo, useDeferredValue } from "react"
import ReactMarkdown from "react-markdown"
import rehypeSanitize from "rehype-sanitize"
import remarkGfm from "remark-gfm"
import { sanitizeSchema } from "@/lib/markdown"

export const MarkdownPreview = memo(function MarkdownPreview({ source: live }: { source: string }) {
  // Rendering markdown is the slow part; let typing stay responsive on long documents.
  const source = useDeferredValue(live)
  return (
    <article
      className="prose prose-zinc max-w-none px-7 py-6 dark:prose-invert prose-headings:tracking-tight prose-a:text-ink-600 dark:prose-a:text-ink-200 prose-pre:bg-zinc-900 prose-code:before:content-none prose-code:after:content-none"
      data-testid="preview"
    >
      {source.trim() ? (
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[[rehypeSanitize, sanitizeSchema]]}
        >
          {source}
        </ReactMarkdown>
      ) : (
        <p className="italic text-zinc-500">The preview shows up here as you type.</p>
      )}
    </article>
  )
})
