import Link from "next/link"
import { buttonClass } from "@/components/ui-classes"

export default function NotFound() {
  return (
    <main
      id="main"
      className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center"
    >
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <Link href="/" className={buttonClass("primary")}>
        Go home
      </Link>
    </main>
  )
}
