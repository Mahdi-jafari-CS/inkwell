import { Logo } from "./logo"
import { ThemeToggle } from "./theme-toggle"
import { UserMenu } from "./user-menu"

export function SiteHeader({
  user,
  children,
}: {
  user: { id: string; name: string; email: string } | null
  children?: React.ReactNode
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/85 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/85">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
        <Logo href={user ? "/docs" : "/"} />
        <div className="flex items-center gap-2">
          {children}
          <ThemeToggle />
          {user && <UserMenu user={user} />}
        </div>
      </div>
    </header>
  )
}
