"use client"
import { HocuspocusProvider, HocuspocusProviderWebsocket } from "@hocuspocus/provider"
import { YTEXT_FIELD } from "@inkwell/shared"
import { useCallback, useEffect, useState, useSyncExternalStore } from "react"
import { IndexeddbPersistence } from "y-indexeddb"
import * as Y from "yjs"

export type Peer = { clientId: number; name: string; color: string; self: boolean }
export type ConnectionState = "connecting" | "connected" | "offline"

type Collab = {
  doc: Y.Doc
  text: Y.Text
  provider: HocuspocusProvider
  socket: HocuspocusProviderWebsocket
  local: IndexeddbPersistence
}

/**
 * Wires one document to the collaboration server.
 *
 * - Content lives in a Y.Doc; edits merge as CRDT operations.
 * - IndexedDB keeps a local copy, so the editor opens instantly and keeps
 *   working offline; changes sync when the connection comes back.
 * - The token is fetched on every (re)connect, so access changes apply quickly.
 */
export function useCollab(opts: {
  documentId: string
  url: string
  user: { name: string; color: string }
}) {
  const { documentId, url, user } = opts
  const [collab, setCollab] = useState<Collab | null>(null)
  const [authError, setAuthError] = useState<string | null>(null)

  useEffect(() => {
    const doc = new Y.Doc()
    const local = new IndexeddbPersistence(`inkwell:${documentId}`, doc)
    const socket = new HocuspocusProviderWebsocket({ url, maxDelay: 10_000 })
    const provider = new HocuspocusProvider({
      websocketProvider: socket,
      name: documentId,
      document: doc,
      token: async () => {
        const res = await fetch(`/api/docs/${documentId}/token`, { cache: "no-store" })
        if (!res.ok) throw new Error(res.status === 401 ? "signed-out" : "no-access")
        return ((await res.json()) as { token: string }).token
      },
      onAuthenticationFailed: () => setAuthError("You no longer have access to this document."),
    })
    provider.attach()
    provider.setAwarenessField("user", {
      name: user.name,
      color: user.color,
      colorLight: `${user.color}33`,
    })
    // The provider is an external resource owned by this effect; publishing it to state is the point.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollab({ doc, text: doc.getText(YTEXT_FIELD), provider, socket, local })

    return () => {
      provider.destroy()
      socket.destroy()
      void local.destroy()
      doc.destroy()
      setCollab(null)
    }
  }, [documentId, url, user.name, user.color])

  return { collab, authError }
}

/** Connection + save state, derived from provider events. */
export function useConnection(provider: HocuspocusProvider | undefined) {
  const subscribe = (notify: () => void) => {
    if (!provider) return () => {}
    provider.on("status", notify)
    provider.on("synced", notify)
    provider.on("unsyncedChanges", notify)
    return () => {
      provider.off("status", notify)
      provider.off("synced", notify)
      provider.off("unsyncedChanges", notify)
    }
  }
  const snapshot = () => {
    if (!provider) return "connecting|0|0"
    const status = provider.configuration.websocketProvider.status
    return `${status}|${provider.isSynced ? 1 : 0}|${provider.unsyncedChanges}`
  }
  const value = useSyncExternalStore(subscribe, snapshot, () => "connecting|0|0")
  const [status, synced, unsynced] = value.split("|")
  const state: ConnectionState =
    status === "connected" ? "connected" : status === "connecting" ? "connecting" : "offline"
  return { state, synced: synced === "1", unsyncedChanges: Number(unsynced) }
}

/** Everyone currently in the document, from Yjs awareness. */
export function usePeers(provider: HocuspocusProvider | undefined): Peer[] {
  const [peers, setPeers] = useState<Peer[]>([])
  useEffect(() => {
    const awareness = provider?.awareness
    if (!awareness) return
    const update = () => {
      const list: Peer[] = []
      awareness.getStates().forEach((state, clientId) => {
        const u = state.user as { name?: string; color?: string } | undefined
        if (u?.name)
          list.push({
            clientId,
            name: u.name,
            color: u.color ?? "#666",
            self: clientId === awareness.clientID,
          })
      })
      list.sort((a, b) => Number(b.self) - Number(a.self) || a.name.localeCompare(b.name))
      setPeers(list)
    }
    update()
    awareness.on("change", update)
    return () => awareness.off("change", update)
  }, [provider])
  return peers
}

/** The document's markdown, kept in sync with the shared Y.Text. */
export function useText(text: Y.Text | undefined): string {
  const subscribe = useCallback(
    (notify: () => void) => {
      if (!text) return () => {}
      text.observe(notify)
      return () => text.unobserve(notify)
    },
    [text],
  )
  return useSyncExternalStore(
    subscribe,
    () => text?.toString() ?? "",
    () => "",
  )
}
