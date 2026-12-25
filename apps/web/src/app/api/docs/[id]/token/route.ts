import { getRole } from "@inkwell/db"
import { colorFor, signCollabToken } from "@inkwell/shared"
import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { getUser, isUuid } from "@/lib/session"

export const dynamic = "force-dynamic"

/**
 * Issues a short-lived token for the collaboration server. The browser calls
 * this every time it (re)connects, so revoking someone's access takes effect
 * on their next reconnect at the latest.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await getUser()
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 })
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const role = await getRole(db(), id, user.id)
  if (!role) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const token = await signCollabToken(
    { sub: user.id, doc: id, role, name: user.name, color: colorFor(user.id) },
    env().COLLAB_SECRET,
  )
  return NextResponse.json({ token, role }, { headers: { "cache-control": "no-store" } })
}
