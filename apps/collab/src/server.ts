import { Database as DatabaseExtension } from "@hocuspocus/extension-database"
import { Redis } from "@hocuspocus/extension-redis"
import { Server, type Extension } from "@hocuspocus/server"
import { loadYDoc, maybeAutoVersion, ping, storeYDoc, type Database } from "@inkwell/db"
import {
  CollabTokenError,
  verifyCollabToken,
  YTEXT_FIELD,
  type CollabClaims,
} from "@inkwell/shared"
import type { Logger } from "pino"
import * as Y from "yjs"
import { Metrics } from "./metrics"

export type ConnectionContext = { user: CollabClaims }

export type CollabServerOptions = {
  db: Database
  secret: string
  logger: Logger
  port?: number
  redis?: { host: string; port: number; password?: string; identifier: string }
  /** Debounce before persisting a document after a change (ms). */
  debounce?: number
  maxDebounce?: number
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function createCollabServer(options: CollabServerOptions) {
  const { db, secret, logger } = options
  const metrics = new Metrics()

  const extensions: Extension[] = [
    new DatabaseExtension({
      fetch: async ({ documentName }) => {
        const state = await loadYDoc(db, documentName)
        metrics.inc("inkwell_collab_document_loads_total")
        return state
      },
      store: async ({ documentName, document, state }) => {
        const text = document.getText(YTEXT_FIELD).toString()
        const update = new Uint8Array(state)
        await storeYDoc(db, documentName, update, text)
        metrics.inc("inkwell_collab_document_stores_total")
        try {
          const created = await maybeAutoVersion(db, documentName, update, text)
          if (created) metrics.inc("inkwell_collab_auto_versions_total")
        } catch (err) {
          // Version history is best effort; never fail the store because of it.
          logger.warn({ err, documentName }, "auto version failed")
        }
      },
    }),
  ]

  if (options.redis) {
    extensions.push(
      new Redis({
        host: options.redis.host,
        port: options.redis.port,
        identifier: options.redis.identifier,
        prefix: "inkwell",
        options: options.redis.password ? { password: options.redis.password } : {},
      }),
    )
  }

  const server = new Server<ConnectionContext>({
    name: options.redis?.identifier ?? "collab",
    port: options.port ?? 1234,
    quiet: true,
    stopOnSignals: false,
    debounce: options.debounce ?? 2000,
    maxDebounce: options.maxDebounce ?? 10_000,
    timeout: 30_000,
    authenticationTimeout: 10_000,
    extensions,

    async onAuthenticate({ token, documentName, connectionConfig }) {
      if (!UUID.test(documentName)) {
        metrics.inc("inkwell_collab_auth_failures_total")
        throw new Error("Unknown document")
      }
      try {
        const claims = await verifyCollabToken(token, secret, documentName)
        if (claims.role === "viewer") connectionConfig.readOnly = true
        metrics.inc("inkwell_collab_connections_total")
        logger.debug({ user: claims.sub, documentName, role: claims.role }, "authenticated")
        return { user: claims }
      } catch (err) {
        metrics.inc("inkwell_collab_auth_failures_total")
        const reason = err instanceof CollabTokenError ? err.reason : "invalid"
        logger.info({ documentName, reason }, "authentication rejected")
        throw new Error(`Not allowed: ${reason}`)
      }
    },

    async onRequest({ request, response, instance }) {
      const url = new URL(request.url ?? "/", "http://localhost")
      if (url.pathname === "/health") {
        respond(response, 200, { status: "ok" })
        throw null // handled: stop the default handler
      }
      if (url.pathname === "/ready") {
        try {
          await ping(db)
          respond(response, 200, { status: "ready", documents: instance.getDocumentsCount() })
        } catch {
          respond(response, 503, { status: "database unavailable" })
        }
        throw null
      }
      if (url.pathname === "/metrics") {
        response.writeHead(200, { "content-type": "text/plain; version=0.0.4" })
        response.end(
          metrics.render({
            inkwell_collab_open_documents: instance.getDocumentsCount(),
            inkwell_collab_open_connections: instance.getConnectionsCount(),
          }),
        )
        throw null
      }
    },
  })

  return { server, metrics }
}

function respond(res: import("node:http").ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json" })
  res.end(JSON.stringify(body))
}

/** Plain text of a stored Yjs state; handy for tests and tooling. */
export function textOf(state: Uint8Array): string {
  const doc = new Y.Doc()
  Y.applyUpdate(doc, state)
  return doc.getText(YTEXT_FIELD).toString()
}
