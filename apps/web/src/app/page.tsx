import { History, Lock, Search, Share2, Users, Zap } from "lucide-react"
import Link from "next/link"
import { redirect } from "next/navigation"
import { SiteHeader } from "@/components/site-header"
import { buttonClass } from "@/components/ui-classes"
import { getUser } from "@/lib/session"

const features = [
  {
    icon: Users,
    title: "Live cursors",
    body: "See who's here and where they're typing. Edits merge without conflicts, even offline.",
  },
  {
    icon: Share2,
    title: "Share with roles",
    body: "Invite editors or viewers, or publish a read-only public link.",
  },
  {
    icon: History,
    title: "Version history",
    body: "Automatic snapshots, named versions, a line-by-line diff and one-click restore.",
  },
  {
    icon: Search,
    title: "Instant search",
    body: "Full-text search across everything you can read, with highlighted matches.",
  },
  {
    icon: Zap,
    title: "Scales out",
    body: "Sync servers share updates through Redis, so you can run as many as you need.",
  },
  {
    icon: Lock,
    title: "Safe by default",
    body: "Signed short-lived tokens, read-only viewers enforced on the server, sanitized markdown.",
  },
]

export default async function Home() {
  const user = await getUser()
  if (user) redirect("/docs")

  return (
    <>
      <SiteHeader user={null}>
        <Link href="/sign-in" className={buttonClass("ghost", "sm")}>
          Sign in
        </Link>
      </SiteHeader>
      <main id="main">
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-20 text-center sm:pt-28">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-zinc-200 px-3 py-1 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:text-zinc-300">
            <span className="size-2 rounded-full bg-emerald-500" aria-hidden /> Real-time markdown,
            built on CRDTs
          </p>
          <h1 className="mx-auto max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">
            Write together, <span className="text-ink-600 dark:text-ink-200">in real time.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-zinc-600 dark:text-zinc-400">
            Inkwell is a collaborative markdown editor with live cursors, sharing, version history
            and search.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link href="/sign-up" className={buttonClass("primary")}>
              Start writing, it&apos;s free
            </Link>
            <Link href="/sign-in" className={buttonClass("secondary")}>
              I have an account
            </Link>
          </div>
        </section>

        <section
          aria-labelledby="features"
          className="border-t border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/40"
        >
          <div className="mx-auto max-w-6xl px-4 py-16">
            <h2 id="features" className="sr-only">
              Features
            </h2>
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ icon: Icon, title, body }) => (
                <li
                  key={title}
                  className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <Icon className="mb-4 size-6 text-ink-600 dark:text-ink-200" aria-hidden />
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <footer className="border-t border-zinc-200 py-8 text-center text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
        Built by Mahdi Jafari ·{" "}
        <a className="underline" href="https://github.com/Mahdi-jafari-CS/inkwell">
          Source on GitHub
        </a>
      </footer>
    </>
  )
}
