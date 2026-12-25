"use client"
import { colorFor } from "@inkwell/shared"
import { LogOut } from "lucide-react"
import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { authClient } from "@/lib/auth-client"
import { Avatar } from "./ui"

export function UserMenu({ user }: { user: { id: string; name: string; email: string } }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <div className="flex items-center gap-3">
      <div className="hidden text-right sm:block">
        <p className="text-sm font-medium leading-tight">{user.name}</p>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">{user.email}</p>
      </div>
      <Avatar name={user.name} color={colorFor(user.id)} size={32} />
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            await authClient.signOut()
            router.push("/")
            router.refresh()
          })
        }
        className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
        aria-label="Sign out"
      >
        <LogOut className="size-4" aria-hidden />
      </button>
    </div>
  )
}
