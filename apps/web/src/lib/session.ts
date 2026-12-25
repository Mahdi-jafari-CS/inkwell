import "server-only"
import { getRole } from "@inkwell/db"
import { atLeast, type Role } from "@inkwell/shared"
import { headers } from "next/headers"
import { notFound, redirect } from "next/navigation"
import { cache } from "react"
import { auth } from "./auth"
import { db } from "./db"

export type SessionUser = { id: string; name: string; email: string }

/** The signed-in user, or null. Cached per request. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  // Read headers first: it marks the route as dynamic before any config is needed.
  const requestHeaders = await headers()
  const session = await auth().api.getSession({ headers: requestHeaders })
  if (!session) return null
  return { id: session.user.id, name: session.user.name, email: session.user.email }
})

export async function requireUser(): Promise<SessionUser> {
  const user = await getUser()
  if (!user) redirect("/sign-in")
  return user
}

/**
 * Loads the caller's role on a document and enforces a minimum.
 * Missing documents and documents the user can't see both 404, so the
 * existence of a private document never leaks.
 */
export async function requireRole(documentId: string, minimum: Role) {
  const user = await requireUser()
  const role = await getRole(db(), documentId, user.id)
  if (!role || !atLeast(role, "viewer")) notFound()
  if (!atLeast(role, minimum)) throw new ForbiddenError()
  return { user, role }
}

export class ForbiddenError extends Error {
  constructor() {
    super("You don't have permission to do that")
    this.name = "ForbiddenError"
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
export const isUuid = (value: string) => UUID.test(value)
