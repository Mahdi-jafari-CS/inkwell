"use client"
import { Search } from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useRef, useState, useTransition } from "react"
import { inputClass } from "./ui"
import { cn } from "@/lib/utils"

export function SearchBox({ initial }: { initial: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const [value, setValue] = useState(initial)
  const [pending, start] = useTransition()
  const ref = useRef<HTMLInputElement>(null)

  // Search as you type, debounced.
  useEffect(() => {
    if (value === initial) return
    const t = setTimeout(() => {
      start(() => router.replace(value ? `${pathname}?q=${encodeURIComponent(value)}` : pathname))
    }, 250)
    return () => clearTimeout(t)
  }, [value, initial, pathname, router])

  // "/" focuses search, like GitHub.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA"].includes(target.tagName) &&
        !target.isContentEditable
      ) {
        e.preventDefault()
        ref.current?.focus()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  return (
    <div className="relative max-w-xl">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500"
        aria-hidden
      />
      <label htmlFor="search" className="sr-only">
        Search documents
      </label>
      <input
        ref={ref}
        id="search"
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Search documents…"
        className={cn(inputClass, "pl-9 pr-10")}
        aria-busy={pending}
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-zinc-300 px-1.5 text-xs text-zinc-500 dark:border-zinc-700">
        /
      </kbd>
    </div>
  )
}
