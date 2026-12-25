import { afterAll, beforeAll, describe, expect, it } from "vitest"
import * as Y from "yjs"
import type { Database } from "../src/client"
import {
  AUTO_VERSION_INTERVAL_MS,
  MAX_AUTO_VERSIONS,
  createDocument,
  createVersion,
  getPublicDocument,
  getRole,
  listDocuments,
  listMembers,
  listVersions,
  loadYDoc,
  maybeAutoVersion,
  removeMember,
  searchDocuments,
  setPublicSlug,
  storeYDoc,
  upsertMember,
} from "../src/queries"
import { user } from "../src/schema"
import { createTestDatabase } from "../src/testing"

let db: Database
let drop: () => Promise<void>

async function makeUser(id: string, name: string) {
  await db.insert(user).values({ id, name, email: `${id}@example.com` })
  return id
}

function ydocWith(text: string) {
  const doc = new Y.Doc()
  doc.getText("content").insert(0, text)
  return Y.encodeStateAsUpdate(doc)
}

beforeAll(async () => {
  const t = await createTestDatabase()
  db = t.db
  drop = t.drop
  await makeUser("ada", "Ada Lovelace")
  await makeUser("grace", "Grace Hopper")
  await makeUser("linus", "Linus T")
})

afterAll(async () => {
  await drop?.()
})

describe("access control", () => {
  it("gives the owner the owner role and strangers nothing", async () => {
    const { id } = await createDocument(db, "ada", "Plan")
    expect(await getRole(db, id, "ada")).toBe("owner")
    expect(await getRole(db, id, "grace")).toBeNull()
  })

  it("applies and updates member roles", async () => {
    const { id } = await createDocument(db, "ada", "Shared")
    await upsertMember(db, id, "grace", "viewer")
    expect(await getRole(db, id, "grace")).toBe("viewer")
    await upsertMember(db, id, "grace", "editor")
    expect(await getRole(db, id, "grace")).toBe("editor")
    expect((await listMembers(db, id)).map((m) => [m.name, m.role])).toEqual([
      ["Grace Hopper", "editor"],
    ])
    await removeMember(db, id, "grace")
    expect(await getRole(db, id, "grace")).toBeNull()
  })

  it("returns null for a document that does not exist", async () => {
    expect(await getRole(db, "00000000-0000-4000-8000-000000000000", "ada")).toBeNull()
  })
})

describe("listing and search", () => {
  it("lists owned and shared documents with the right role", async () => {
    const own = await createDocument(db, "linus", "Kernel notes")
    const other = await createDocument(db, "ada", "Engine design")
    await upsertMember(db, other.id, "linus", "viewer")
    const docs = await listDocuments(db, "linus")
    const byId = new Map(docs.map((d) => [d.id, d]))
    expect(byId.get(own.id)?.role).toBe("owner")
    expect(byId.get(other.id)?.role).toBe("viewer")
    expect(byId.get(other.id)?.ownerName).toBe("Ada Lovelace")
  })

  it("finds documents by content with prefix matching and highlights", async () => {
    const { id } = await createDocument(db, "grace", "Compiler")
    await storeYDoc(db, id, ydocWith("x"), "The first compiler translated English-like statements")
    const hits = await searchDocuments(db, "grace", "transl engl")
    expect(hits.map((h) => h.id)).toContain(id)
    expect(hits.find((h) => h.id === id)?.snippet).toContain("<mark>")
  })

  it("ranks title matches above body matches", async () => {
    const a = await createDocument(db, "grace", "Bugs")
    await storeYDoc(db, a.id, ydocWith("x"), "a moth in the relay")
    const b = await createDocument(db, "grace", "Relay")
    await storeYDoc(db, b.id, ydocWith("x"), "notes about bugs")
    const hits = await searchDocuments(db, "grace", "bugs")
    expect(hits[0]?.id).toBe(a.id)
  })

  it("never returns documents the user cannot read", async () => {
    const { id } = await createDocument(db, "ada", "Secret")
    await storeYDoc(db, id, ydocWith("x"), "analytical engine bernoulli numbers")
    expect((await searchDocuments(db, "linus", "bernoulli")).map((h) => h.id)).not.toContain(id)
  })
})

describe("yjs persistence", () => {
  it("stores and loads binary state", async () => {
    const { id } = await createDocument(db, "ada")
    expect(await loadYDoc(db, id)).toBeNull()
    const state = ydocWith("hello")
    await storeYDoc(db, id, state, "hello")
    const loaded = await loadYDoc(db, id)
    const doc = new Y.Doc()
    Y.applyUpdate(doc, loaded!)
    expect(doc.getText("content").toString()).toBe("hello")
  })

  it("serves public documents by slug only", async () => {
    const { id } = await createDocument(db, "ada", "Public")
    await storeYDoc(db, id, ydocWith("x"), "# Hi")
    expect(await getPublicDocument(db, "nope")).toBeNull()
    await setPublicSlug(db, id, "abc123")
    expect((await getPublicDocument(db, "abc123"))?.contentText).toBe("# Hi")
  })
})

describe("versions", () => {
  it("takes an automatic snapshot only after the interval and only when text changed", async () => {
    const { id } = await createDocument(db, "ada")
    const t0 = new Date("2026-01-01T10:00:00Z")
    expect(await maybeAutoVersion(db, id, ydocWith(""), "", t0)).toBe(false) // empty doc
    expect(await maybeAutoVersion(db, id, ydocWith("a"), "a", t0)).toBe(true)
    const soon = new Date(t0.getTime() + 60_000)
    expect(await maybeAutoVersion(db, id, ydocWith("ab"), "ab", soon)).toBe(false)
    const later = new Date(t0.getTime() + AUTO_VERSION_INTERVAL_MS + 1)
    expect(await maybeAutoVersion(db, id, ydocWith("a"), "a", later)).toBe(false) // unchanged
    expect(await maybeAutoVersion(db, id, ydocWith("abc"), "abc", later)).toBe(true)
    expect(await listVersions(db, id)).toHaveLength(2)
  })

  it("trims old automatic versions but keeps manual ones", async () => {
    const { id } = await createDocument(db, "ada")
    await createVersion(db, {
      documentId: id,
      ydoc: ydocWith("m"),
      contentText: "m",
      kind: "manual",
      label: "keep",
    })
    let t = Date.now()
    for (let i = 0; i < MAX_AUTO_VERSIONS + 5; i++) {
      t += AUTO_VERSION_INTERVAL_MS + 1
      await maybeAutoVersion(db, id, ydocWith(`v${i}`), `v${i}`, new Date(t))
    }
    const versions = await listVersions(db, id)
    expect(versions.filter((v) => v.kind === "auto")).toHaveLength(MAX_AUTO_VERSIONS)
    expect(versions.filter((v) => v.kind === "manual").map((v) => v.label)).toEqual(["keep"])
  })
})
