import { redirect } from "next/navigation"
import { Logo } from "@/components/logo"
import { getUser } from "@/lib/session"

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getUser()) redirect("/docs")
  return (
    <main
      id="main"
      className="flex min-h-dvh items-center justify-center bg-zinc-50 px-4 py-12 dark:bg-zinc-950"
    >
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          {children}
        </div>
      </div>
    </main>
  )
}
