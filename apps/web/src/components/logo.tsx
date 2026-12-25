import Link from "next/link"

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2 font-semibold tracking-tight"
      aria-label="Inkwell home"
    >
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="8" className="fill-ink-600" />
        <path d="M10 22c4-1 8-5 10-12l2 2c-2 7-6 10-12 10z" fill="white" />
        <circle cx="11" cy="22" r="1.6" fill="white" />
      </svg>
      <span className="text-lg">Inkwell</span>
    </Link>
  )
}
