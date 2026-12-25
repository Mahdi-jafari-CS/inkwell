"use client"
import { Avatar } from "../ui"
import type { ConnectionState, Peer } from "./use-collab"
import { cn } from "@/lib/utils"

export function Presence({ peers }: { peers: Peer[] }) {
  const shown = peers.slice(0, 5)
  const extra = peers.length - shown.length
  return (
    <div
      className="flex items-center"
      aria-label={`${peers.length} ${peers.length === 1 ? "person" : "people"} here`}
      role="group"
    >
      <div className="flex -space-x-1.5">
        {shown.map((p) => (
          <Avatar
            key={p.clientId}
            name={p.name}
            color={p.color}
            title={p.self ? `${p.name} (you)` : p.name}
          />
        ))}
      </div>
      {extra > 0 && <span className="ml-2 text-xs text-zinc-600 dark:text-zinc-400">+{extra}</span>}
      <ul className="sr-only">
        {peers.map((p) => (
          <li key={p.clientId}>{p.self ? `${p.name} (you)` : p.name}</li>
        ))}
      </ul>
    </div>
  )
}

export function ConnectionPill({
  state,
  synced,
  unsyncedChanges,
}: {
  state: ConnectionState
  synced: boolean
  unsyncedChanges: number
}) {
  const label =
    state === "offline"
      ? "Offline: changes are kept on this device"
      : state === "connecting" || !synced
        ? "Connecting…"
        : unsyncedChanges > 0
          ? "Saving…"
          : "All changes saved"
  return (
    <span
      role="status"
      aria-live="polite"
      data-testid="connection"
      data-state={state === "connected" && synced && unsyncedChanges === 0 ? "saved" : state}
      className="hidden items-center gap-1.5 text-xs text-zinc-600 md:inline-flex dark:text-zinc-400"
    >
      <span
        aria-hidden
        className={cn(
          "size-2 rounded-full",
          state === "offline"
            ? "bg-amber-500"
            : state === "connected" && synced
              ? "bg-emerald-500"
              : "animate-pulse bg-zinc-400",
        )}
      />
      {label}
    </span>
  )
}
