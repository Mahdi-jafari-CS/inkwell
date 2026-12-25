import { createDocument, getDocumentState, listVersions, type Database } from "@inkwell/db"
import { createTestDatabase } from "@inkwell/db/testing"
import { schema } from "@inkwell/db"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { createCollabServer, textOf } from "../src/server"
import { connect, logger, SECRET, token, waitFor, type Client } from "./helpers"

let db: Database
let drop: () => Promise<void>
const servers: Array<{ destroy(): Promise<void> }> = []
const clients: Client[] = []
let port = 0

async function startServer(extra: { redisId?: string } = {}) {
  const { server } = createCollabServer({
    db,
    secret: SECRET,
    logger,
    port: 0,
    debounce: 50,
    maxDebounce: 200,
    redis: extra.redisId
      ? {
          host: process.env.REDIS_HOST ?? "127.0.0.1",
          port: Number(process.env.REDIS_PORT ?? 6379),
          identifier: extra.redisId,
        }
      : undefined,
  })
  await server.listen()
  servers.push(server)
  return server
}

function track(c: Client) {
  clients.push(c)
  return c
}

beforeAll(async () => {
  const t = await createTestDatabase()
  db = t.db
  drop = t.drop
  await db.insert(schema.user).values([{ id: "owner", name: "Owner", email: "owner@example.com" }])
  const server = await startServer()
  port = server.address.port
})

afterAll(async () => {
  for (const c of clients) c.destroy()
  for (const s of servers) await s.destroy()
  await drop?.()
})

describe("authentication", () => {
  it("rejects a connection without a valid token", async () => {
    const { id } = await createDocument(db, "owner")
    const c = track(connect(port, id, "garbage"))
    await expect(c.authError).resolves.toBe("permission-denied")
  })

  it("rejects a token issued for another document", async () => {
    const a = await createDocument(db, "owner")
    const b = await createDocument(db, "owner")
    const c = track(connect(port, b.id, await token(a.id, "owner", "owner")))
    await expect(c.authError).resolves.toBe("permission-denied")
  })

  it("rejects a token signed with another secret", async () => {
    const { id } = await createDocument(db, "owner")
    const c = track(connect(port, id, await token(id, "owner", "owner", "z".repeat(40))))
    await expect(c.authError).resolves.toBe("permission-denied")
  })

  it("rejects document names that are not ids", async () => {
    const c = track(
      connect(
        port,
        "../etc/passwd",
        await token("6f1c1a62-8d0e-4c47-9a3e-3d6b9a2f7a10", "owner", "owner"),
      ),
    )
    await expect(c.authError).resolves.toBe("permission-denied")
  })
})

describe("editing and persistence", () => {
  it("syncs edits between two clients and persists them", async () => {
    const { id } = await createDocument(db, "owner")
    const a = track(connect(port, id, await token(id, "owner", "owner")))
    const b = track(connect(port, id, await token(id, "owner", "editor")))
    await Promise.all([a.synced, b.synced])

    a.text.insert(0, "# Hello")
    await waitFor(() => b.text.toString() === "# Hello")
    b.text.insert(b.text.length, " world")
    await waitFor(() => a.text.toString() === "# Hello world")

    await waitFor(async () => (await getDocumentState(db, id))?.contentText === "# Hello world")
    const state = await getDocumentState(db, id)
    expect(textOf(state!.ydoc!)).toBe("# Hello world")
  })

  it("loads persisted content for a client that joins later", async () => {
    const { id } = await createDocument(db, "owner")
    const a = track(connect(port, id, await token(id, "owner", "owner")))
    await a.synced
    a.text.insert(0, "remember me")
    await waitFor(async () => (await getDocumentState(db, id))?.contentText === "remember me")
    a.destroy()

    // A fresh server has nothing in memory, so content must come from Postgres.
    const fresh = await startServer()
    const b = track(connect(fresh.address.port, id, await token(id, "owner", "viewer")))
    await b.synced
    expect(b.text.toString()).toBe("remember me")
  })

  it("takes the first automatic version once there is content", async () => {
    const { id } = await createDocument(db, "owner")
    const a = track(connect(port, id, await token(id, "owner", "owner")))
    await a.synced
    a.text.insert(0, "first draft")
    await waitFor(async () => (await listVersions(db, id)).length === 1)
  })
})

describe("viewers", () => {
  it("receives live changes but cannot change the document", async () => {
    const { id } = await createDocument(db, "owner")
    const editor = track(connect(port, id, await token(id, "owner", "owner")))
    const viewer = track(connect(port, id, await token(id, "viewer-1", "viewer")))
    await Promise.all([editor.synced, viewer.synced])

    editor.text.insert(0, "official")
    await waitFor(() => viewer.text.toString() === "official")

    viewer.text.insert(0, "HACKED ")
    await new Promise((r) => setTimeout(r, 500))
    expect(editor.text.toString()).toBe("official")
    await waitFor(async () => (await getDocumentState(db, id))?.contentText === "official")
  })
})

describe("horizontal scaling", () => {
  it("syncs clients connected to different server instances through Redis", async () => {
    const nodeA = await startServer({ redisId: "node-a" })
    const nodeB = await startServer({ redisId: "node-b" })
    const { id } = await createDocument(db, "owner")

    const alice = track(connect(nodeA.address.port, id, await token(id, "owner", "owner")))
    const bob = track(connect(nodeB.address.port, id, await token(id, "owner", "editor")))
    await Promise.all([alice.synced, bob.synced])

    alice.text.insert(0, "from node A")
    await waitFor(() => bob.text.toString() === "from node A")
    bob.text.insert(bob.text.length, ", and node B")
    await waitFor(() => alice.text.toString() === "from node A, and node B")

    // Presence (awareness) crosses nodes too, which drives the live cursors.
    alice.provider.setAwarenessField("user", { name: "Alice" })
    await waitFor(() =>
      [...bob.provider.awareness!.getStates().values()].some((s) => s.user?.name === "Alice"),
    )
  })
})

describe("operational endpoints", () => {
  it("serves health, readiness and metrics", async () => {
    const base = `http://127.0.0.1:${port}`
    expect(await (await fetch(`${base}/health`)).json()).toEqual({ status: "ok" })
    const ready = await fetch(`${base}/ready`)
    expect(ready.status).toBe(200)
    const metrics = await (await fetch(`${base}/metrics`)).text()
    expect(metrics).toContain("inkwell_collab_open_documents")
    expect(metrics).toContain("inkwell_collab_auth_failures_total")
  })
})
