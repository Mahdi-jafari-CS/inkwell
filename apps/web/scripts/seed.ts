/**
 * Demo data: two users who share documents, plus a public page.
 *   pnpm --filter @inkwell/web seed
 * Safe to run more than once.
 */
import {
  createDb,
  createDocument,
  setPublicSlug,
  storeYDoc,
  upsertMember,
  schema,
} from "@inkwell/db"
import { hashPassword } from "better-auth/crypto"
import { eq } from "drizzle-orm"
import { randomUUID } from "node:crypto"
import { stateFromMarkdown } from "../src/lib/ydoc"

const url = process.env.DATABASE_URL ?? "postgres://inkwell:inkwell@localhost:5432/inkwell"
const { db, close } = createDb(url, { max: 2 })

export const DEMO_PASSWORD = "inkwell-demo"

async function ensureUser(name: string, email: string) {
  const [existing] = await db.select().from(schema.user).where(eq(schema.user.email, email))
  if (existing) return { id: existing.id, created: false }
  const id = randomUUID()
  await db.insert(schema.user).values({ id, name, email, emailVerified: true })
  await db.insert(schema.account).values({
    id: randomUUID(),
    accountId: id,
    providerId: "credential",
    userId: id,
    password: await hashPassword(DEMO_PASSWORD),
  })
  return { id, created: true }
}

async function doc(ownerId: string, title: string, markdown: string) {
  const { id } = await createDocument(db, ownerId, title)
  await storeYDoc(db, id, stateFromMarkdown(markdown), markdown)
  return id
}

const welcome = `# Welcome to Inkwell 👋

Inkwell is a **real-time collaborative markdown editor**. Open this document in two windows
(or share it with a teammate) and watch the edits and cursors appear live.

## Try it

- [x] Type on the left, see the preview on the right
- [ ] Click **Share** to invite someone as an editor or viewer
- [ ] Open **History** to compare and restore earlier versions
- [ ] Turn off your Wi-Fi, keep typing, then reconnect

## How it works

| Piece | Job |
| --- | --- |
| Yjs CRDT | Merges everyone's edits without conflicts |
| Collab server | Authenticates sockets and fans out updates |
| Redis | Lets several collab servers share one document |
| Postgres | Stores documents, versions and full-text search |

\`\`\`ts
// Every keystroke is a tiny CRDT update, not a whole-document save.
text.insert(index, "hello")
\`\`\`

> Tip: press <kbd>/</kbd> on the documents page to search.
`

const sprint = `# Sprint 14 planning

## Goals
1. Ship version history to everyone
2. Cut p95 sync latency below 80 ms

## Risks
- Redis failover hasn't been load tested yet
`

const changelog = `# Changelog

## 1.2.0
- Named versions and line-by-line diffs
- Public read-only links

## 1.1.0
- Offline editing with automatic sync
`

async function main() {
  const demo = await ensureUser("Demo User", "demo@inkwell.dev")
  const sam = await ensureUser("Sam Rivera", "sam@inkwell.dev")
  if (!demo.created) {
    console.log("Seed data already present")
    return
  }
  const welcomeId = await doc(demo.id, "Welcome to Inkwell", welcome)
  await upsertMember(db, welcomeId, sam.id, "editor")
  const sprintId = await doc(sam.id, "Sprint 14 planning", sprint)
  await upsertMember(db, sprintId, demo.id, "viewer")
  const changelogId = await doc(demo.id, "Changelog", changelog)
  await setPublicSlug(db, changelogId, "changelog-demo")
  console.log(
    `Seeded. Sign in as demo@inkwell.dev or sam@inkwell.dev with password "${DEMO_PASSWORD}".`,
  )
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => close())
