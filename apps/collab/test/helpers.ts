import { HocuspocusProvider, HocuspocusProviderWebsocket } from "@hocuspocus/provider"
import { colorFor, signCollabToken, type Role } from "@inkwell/shared"
import pino from "pino"
import WebSocket from "ws"
import * as Y from "yjs"

export const SECRET = "integration-test-secret-0123456789abcdef"
export const logger = pino({ level: "silent" })

export function token(doc: string, user: string, role: Role, secret = SECRET) {
  return signCollabToken({ sub: user, doc, role, name: user, color: colorFor(user) }, secret)
}

export type Client = {
  provider: HocuspocusProvider
  doc: Y.Doc
  text: Y.Text
  authError: Promise<string>
  synced: Promise<void>
  destroy(): void
}

export function connect(port: number, name: string, tokenValue: string): Client {
  const doc = new Y.Doc()
  const socket = new HocuspocusProviderWebsocket({
    url: `ws://127.0.0.1:${port}`,
    WebSocketPolyfill: WebSocket,
    maxAttempts: 1,
  })
  let rejectSync: (e: Error) => void = () => {}
  let resolveAuth: (r: string) => void = () => {}
  const authError = new Promise<string>((r) => (resolveAuth = r))
  let resolveSync: () => void = () => {}
  const synced = new Promise<void>((res, rej) => {
    resolveSync = res
    rejectSync = rej
  })
  const provider = new HocuspocusProvider({
    websocketProvider: socket,
    name,
    document: doc,
    token: tokenValue,
    onSynced: () => resolveSync(),
    onAuthenticationFailed: ({ reason }) => {
      resolveAuth(reason)
      rejectSync(new Error(`auth failed: ${reason}`))
    },
  })
  provider.attach()
  synced.catch(() => {})
  return {
    provider,
    doc,
    text: doc.getText("content"),
    authError,
    synced,
    destroy() {
      provider.destroy()
      socket.destroy()
    },
  }
}

export async function waitFor(check: () => boolean | Promise<boolean>, timeout = 8000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (await check()) return
    await new Promise((r) => setTimeout(r, 50))
  }
  throw new Error("Timed out waiting for condition")
}
