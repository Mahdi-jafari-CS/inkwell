import { strongest, type Role } from "@inkwell/shared"
import { and, desc, eq, inArray, or, sql } from "drizzle-orm"
import type { Database } from "./client"
import { documentMembers, documents, documentVersions, user, type MemberRole } from "./schema"
import { toPrefixQuery } from "./search"

/* ------------------------------------------------------------------ */
/* Access                                                              */
/* ------------------------------------------------------------------ */

/** The caller's role on a document, or null when they have no access. */
export async function getRole(
  db: Database,
  documentId: string,
  userId: string,
): Promise<Role | null> {
  const rows = await db
    .select({ ownerId: documents.ownerId, memberRole: documentMembers.role })
    .from(documents)
    .leftJoin(
      documentMembers,
      and(eq(documentMembers.documentId, documents.id), eq(documentMembers.userId, userId)),
    )
    .where(eq(documents.id, documentId))
    .limit(1)
  const row = rows[0]
  if (!row) return null
  return strongest(row.ownerId === userId ? "owner" : null, row.memberRole)
}

/* ------------------------------------------------------------------ */
/* Documents                                                           */
/* ------------------------------------------------------------------ */

export type DocumentSummary = {
  id: string
  title: string
  excerpt: string
  role: Role
  ownerName: string
  isPublic: boolean
  updatedAt: Date
}

const excerptSql = sql<string>`left(${documents.contentText}, 180)`

export async function listDocuments(db: Database, userId: string): Promise<DocumentSummary[]> {
  const rows = await db
    .select({
      id: documents.id,
      title: documents.title,
      excerpt: excerptSql,
      ownerId: documents.ownerId,
      ownerName: user.name,
      memberRole: documentMembers.role,
      publicSlug: documents.publicSlug,
      updatedAt: documents.updatedAt,
    })
    .from(documents)
    .innerJoin(user, eq(user.id, documents.ownerId))
    .leftJoin(
      documentMembers,
      and(eq(documentMembers.documentId, documents.id), eq(documentMembers.userId, userId)),
    )
    .where(or(eq(documents.ownerId, userId), eq(documentMembers.userId, userId)))
    .orderBy(desc(documents.updatedAt))
    .limit(200)

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    excerpt: r.excerpt,
    role: r.ownerId === userId ? "owner" : (r.memberRole as Role),
    ownerName: r.ownerName,
    isPublic: r.publicSlug !== null,
    updatedAt: r.updatedAt,
  }))
}

export type SearchHit = DocumentSummary & { snippet: string; rank: number }

/** Full-text search across every document the user can read, best match first. */
export async function searchDocuments(
  db: Database,
  userId: string,
  input: string,
): Promise<SearchHit[]> {
  const query = toPrefixQuery(input)
  if (!query) return []
  const tsq = sql`to_tsquery('simple', ${query})`
  const rows = await db
    .select({
      id: documents.id,
      title: documents.title,
      excerpt: excerptSql,
      ownerId: documents.ownerId,
      ownerName: user.name,
      memberRole: documentMembers.role,
      publicSlug: documents.publicSlug,
      updatedAt: documents.updatedAt,
      rank: sql<number>`ts_rank(${documents.search}, ${tsq})`,
      snippet: sql<string>`ts_headline('simple', ${documents.contentText}, ${tsq}, 'StartSel=<mark>, StopSel=</mark>, MaxFragments=2, MaxWords=18, MinWords=6')`,
    })
    .from(documents)
    .innerJoin(user, eq(user.id, documents.ownerId))
    .leftJoin(
      documentMembers,
      and(eq(documentMembers.documentId, documents.id), eq(documentMembers.userId, userId)),
    )
    .where(
      and(
        or(eq(documents.ownerId, userId), eq(documentMembers.userId, userId)),
        sql`${documents.search} @@ ${tsq}`,
      ),
    )
    .orderBy(sql`ts_rank(${documents.search}, ${tsq}) desc`, desc(documents.updatedAt))
    .limit(50)

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    excerpt: r.excerpt,
    role: r.ownerId === userId ? "owner" : (r.memberRole as Role),
    ownerName: r.ownerName,
    isPublic: r.publicSlug !== null,
    updatedAt: r.updatedAt,
    rank: Number(r.rank),
    snippet: r.snippet,
  }))
}

export async function createDocument(db: Database, ownerId: string, title = "Untitled") {
  const [doc] = await db
    .insert(documents)
    .values({ ownerId, title })
    .returning({ id: documents.id })
  return doc!
}

export async function getDocumentMeta(db: Database, documentId: string) {
  const rows = await db
    .select({
      id: documents.id,
      title: documents.title,
      ownerId: documents.ownerId,
      ownerName: user.name,
      publicSlug: documents.publicSlug,
      updatedAt: documents.updatedAt,
    })
    .from(documents)
    .innerJoin(user, eq(user.id, documents.ownerId))
    .where(eq(documents.id, documentId))
    .limit(1)
  return rows[0] ?? null
}

export async function renameDocument(db: Database, documentId: string, title: string) {
  await db.update(documents).set({ title }).where(eq(documents.id, documentId))
}

export async function deleteDocument(db: Database, documentId: string) {
  await db.delete(documents).where(eq(documents.id, documentId))
}

export async function setPublicSlug(db: Database, documentId: string, slug: string | null) {
  await db.update(documents).set({ publicSlug: slug }).where(eq(documents.id, documentId))
}

export async function getPublicDocument(db: Database, slug: string) {
  const rows = await db
    .select({
      id: documents.id,
      title: documents.title,
      contentText: documents.contentText,
      ownerName: user.name,
      updatedAt: documents.updatedAt,
    })
    .from(documents)
    .innerJoin(user, eq(user.id, documents.ownerId))
    .where(eq(documents.publicSlug, slug))
    .limit(1)
  return rows[0] ?? null
}

/* ------------------------------------------------------------------ */
/* Yjs state (used by the collaboration server)                        */
/* ------------------------------------------------------------------ */

export async function loadYDoc(db: Database, documentId: string): Promise<Uint8Array | null> {
  const rows = await db
    .select({ ydoc: documents.ydoc })
    .from(documents)
    .where(eq(documents.id, documentId))
    .limit(1)
  return rows[0]?.ydoc ?? null
}

export async function storeYDoc(
  db: Database,
  documentId: string,
  state: Uint8Array,
  contentText: string,
) {
  await db.update(documents).set({ ydoc: state, contentText }).where(eq(documents.id, documentId))
}

/* ------------------------------------------------------------------ */
/* Members                                                             */
/* ------------------------------------------------------------------ */

export async function listMembers(db: Database, documentId: string) {
  return db
    .select({
      userId: user.id,
      name: user.name,
      email: user.email,
      role: documentMembers.role,
    })
    .from(documentMembers)
    .innerJoin(user, eq(user.id, documentMembers.userId))
    .where(eq(documentMembers.documentId, documentId))
    .orderBy(user.name)
}

export async function findUserByEmail(db: Database, email: string) {
  const rows = await db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(user)
    .where(eq(user.email, email.toLowerCase()))
    .limit(1)
  return rows[0] ?? null
}

export async function upsertMember(
  db: Database,
  documentId: string,
  userId: string,
  role: MemberRole,
) {
  await db
    .insert(documentMembers)
    .values({ documentId, userId, role })
    .onConflictDoUpdate({
      target: [documentMembers.documentId, documentMembers.userId],
      set: { role },
    })
}

export async function removeMember(db: Database, documentId: string, userId: string) {
  await db
    .delete(documentMembers)
    .where(and(eq(documentMembers.documentId, documentId), eq(documentMembers.userId, userId)))
}

/* ------------------------------------------------------------------ */
/* Versions                                                            */
/* ------------------------------------------------------------------ */

export const AUTO_VERSION_INTERVAL_MS = 10 * 60 * 1000
export const MAX_AUTO_VERSIONS = 50

export async function createVersion(
  db: Database,
  input: {
    documentId: string
    ydoc: Uint8Array
    contentText: string
    kind: "auto" | "manual"
    label?: string | null
    createdBy?: string | null
  },
) {
  const [row] = await db
    .insert(documentVersions)
    .values({
      documentId: input.documentId,
      ydoc: input.ydoc,
      contentText: input.contentText,
      kind: input.kind,
      label: input.label ?? null,
      createdBy: input.createdBy ?? null,
    })
    .returning({ id: documentVersions.id, createdAt: documentVersions.createdAt })
  return row!
}

/**
 * Called after every persisted change. Takes an automatic snapshot when the
 * last one is older than the interval and the text actually changed, then
 * trims old automatic snapshots. Manual versions are never trimmed.
 */
export async function maybeAutoVersion(
  db: Database,
  documentId: string,
  ydoc: Uint8Array,
  contentText: string,
  now = new Date(),
): Promise<boolean> {
  return db.transaction(async (tx) => {
    // Serialise concurrent stores of the same document (e.g. two collab nodes).
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${documentId}))`)
    const [last] = await tx
      .select({ createdAt: documentVersions.createdAt, contentText: documentVersions.contentText })
      .from(documentVersions)
      .where(eq(documentVersions.documentId, documentId))
      .orderBy(desc(documentVersions.createdAt))
      .limit(1)
    if (last && now.getTime() - last.createdAt.getTime() < AUTO_VERSION_INTERVAL_MS) return false
    if (last && last.contentText === contentText) return false
    if (!last && contentText.trim() === "") return false

    await tx
      .insert(documentVersions)
      .values({ documentId, ydoc, contentText, kind: "auto", createdAt: now })

    const stale = await tx
      .select({ id: documentVersions.id })
      .from(documentVersions)
      .where(and(eq(documentVersions.documentId, documentId), eq(documentVersions.kind, "auto")))
      .orderBy(desc(documentVersions.createdAt))
      .offset(MAX_AUTO_VERSIONS)
    if (stale.length > 0) {
      await tx.delete(documentVersions).where(
        inArray(
          documentVersions.id,
          stale.map((s) => s.id),
        ),
      )
    }
    return true
  })
}

export async function listVersions(db: Database, documentId: string) {
  return db
    .select({
      id: documentVersions.id,
      label: documentVersions.label,
      kind: documentVersions.kind,
      createdAt: documentVersions.createdAt,
      authorName: user.name,
      length: sql<number>`length(${documentVersions.contentText})`,
    })
    .from(documentVersions)
    .leftJoin(user, eq(user.id, documentVersions.createdBy))
    .where(eq(documentVersions.documentId, documentId))
    .orderBy(desc(documentVersions.createdAt))
    .limit(100)
}

export async function getVersion(db: Database, documentId: string, versionId: string) {
  const rows = await db
    .select({
      id: documentVersions.id,
      contentText: documentVersions.contentText,
      label: documentVersions.label,
      createdAt: documentVersions.createdAt,
    })
    .from(documentVersions)
    .where(and(eq(documentVersions.id, versionId), eq(documentVersions.documentId, documentId)))
    .limit(1)
  return rows[0] ?? null
}

export async function getDocumentState(db: Database, documentId: string) {
  const rows = await db
    .select({ ydoc: documents.ydoc, contentText: documents.contentText })
    .from(documents)
    .where(eq(documents.id, documentId))
    .limit(1)
  return rows[0] ?? null
}

/** Cheap connectivity check for readiness probes. */
export async function ping(db: Database): Promise<void> {
  await db.execute(sql`select 1`)
}
