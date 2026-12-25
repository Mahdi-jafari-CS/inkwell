import Link from "next/link"
import { buttonClass } from "@/components/ui-classes"

export default function DocumentNotFound() {
  return (
    <main
      id="main"
      className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center"
    >
      <h1 className="text-2xl font-semibold">This document isn&apos;t available</h1>
      <p className="max-w-sm text-zinc-600 dark:text-zinc-400">
        It may have been deleted, or the owner hasn&apos;t shared it with you.
      </p>
      <Link href="/docs" className={buttonClass("primary")}>
        Back to documents
      </Link>
    </main>
  )
}
