"use server"

import {
  createDocument,
  createVersion,
  deleteDocument,
  findUserByEmail,
  getVersion,
  listMembers,
  listVersions,
  removeMember,
  renameDocument,
  setPublicSlug,
  upsertMember,
} from "@inkwell/db"
import { shareInputSchema, titleSchema, versionLabelSchema, YTEXT_FIELD } from "@inkwell/shared"
import { randomBytes } from "node:crypto"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import * as Y from "yjs"
import { z } from "zod"
import { db } from "@/lib/db"
import { requireRole, requireUser } from "@/lib/session"
import { fromBase64 } from "@/lib/ydoc"

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string }

const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data })
const fail = (error: string): ActionResult<never> => ({ ok: false, error })

const idSchema = z.string().uuid()

export async function createDocumentAction() {
  const user = await requireUser()
  const { id } = await createDocument(db(), user.id)
  redirect(`/docs/${id}`)
}

export async function renameDocumentAction(
  documentId: string,
  title: string,
): Promise<ActionResult> {
  const parsed = titleSchema.safeParse(title)
  if (!parsed.success) return fail(parsed.error.issues[0]!.message)
  await requireRole(idSchema.parse(documentId), "editor")
  await renameDocument(db(), documentId, parsed.data)
  revalidatePath("/docs")
  return ok(undefined)
}

export async function deleteDocumentAction(documentId: string) {
  await requireRole(idSchema.parse(documentId), "owner")
  await deleteDocument(db(), documentId)
  revalidatePath("/docs")
  redirect("/docs")
}

/* --------------------------- sharing --------------------------- */

export async function getSharingAction(documentId: string) {
  await requireRole(idSchema.parse(documentId), "owner")
  return listMembers(db(), documentId)
}

export async function shareDocumentAction(
  documentId: string,
  input: { email: string; role: "editor" | "viewer" },
): Promise<ActionResult<{ name: string }>> {
  const { user } = await requireRole(idSchema.parse(documentId), "owner")
  const parsed = shareInputSchema.safeParse(input)
  if (!parsed.success) return fail(parsed.error.issues[0]!.message)
  const invitee = await findUserByEmail(db(), parsed.data.email)
  if (!invitee) return fail("There's no Inkwell account with that email yet.")
  if (invitee.id === user.id) return fail("You already own this document.")
  await upsertMember(db(), documentId, invitee.id, parsed.data.role)
  revalidatePath(`/docs/${documentId}`)
  return ok({ name: invitee.name })
}

export async function removeMemberAction(
  documentId: string,
  userId: string,
): Promise<ActionResult> {
  await requireRole(idSchema.parse(documentId), "owner")
  await removeMember(db(), documentId, z.string().min(1).parse(userId))
  revalidatePath(`/docs/${documentId}`)
  return ok(undefined)
}

export async function setPublicAction(
  documentId: string,
  enabled: boolean,
): Promise<ActionResult<{ slug: string | null }>> {
  await requireRole(idSchema.parse(documentId), "owner")
  const slug = enabled ? randomBytes(9).toString("base64url") : null
  await setPublicSlug(db(), documentId, slug)
  revalidatePath(`/docs/${documentId}`)
  return ok({ slug })
}

/* --------------------------- versions -------------------------- */

const MAX_STATE_BYTES = 2 * 1024 * 1024

export async function listVersionsAction(documentId: string) {
  await requireRole(idSchema.parse(documentId), "viewer")
  return listVersions(db(), documentId)
}

/**
 * Saves a named version from the editor's current Yjs state. The text is
 * recomputed on the server from the binary state, never taken from the client.
 */
export async function saveVersionAction(
  documentId: string,
  stateBase64: string,
  label?: string,
): Promise<ActionResult> {
  const { user } = await requireRole(idSchema.parse(documentId), "editor")
  const parsedLabel = versionLabelSchema.safeParse(label)
  if (!parsedLabel.success) return fail("Keep version names under 80 characters")
  if (stateBase64.length > (MAX_STATE_BYTES * 4) / 3)
    return fail("This document is too large to snapshot")

  let state: Uint8Array
  const doc = new Y.Doc()
  try {
    state = fromBase64(stateBase64)
    Y.applyUpdate(doc, state)
  } catch {
    return fail("Could not read the document state")
  }
  await createVersion(db(), {
    documentId,
    ydoc: Y.encodeStateAsUpdate(doc),
    contentText: doc.getText(YTEXT_FIELD).toString(),
    kind: "manual",
    label: parsedLabel.data || null,
    createdBy: user.id,
  })
  return ok(undefined)
}

export async function getVersionTextAction(
  documentId: string,
  versionId: string,
): Promise<ActionResult<string>> {
  await requireRole(idSchema.parse(documentId), "viewer")
  const version = await getVersion(db(), documentId, idSchema.parse(versionId))
  if (!version) return fail("That version no longer exists")
  return ok(version.contentText)
}
