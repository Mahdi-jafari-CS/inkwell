import { getDocumentMeta, getRole } from "@inkwell/db"
import { colorFor } from "@inkwell/shared"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { EditorShell } from "@/components/editor/editor-shell"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { isUuid, requireUser } from "@/lib/session"

type Props = { params: Promise<{ id: string }> }

async function load(id: string) {
  const user = await requireUser()
  if (!isUuid(id)) notFound()
  const role = await getRole(db(), id, user.id)
  if (!role) notFound()
  const meta = await getDocumentMeta(db(), id)
  if (!meta) notFound()
  return { user, role, meta }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { meta } = await load((await params).id)
  return { title: meta.title }
}

export default async function DocumentPage({ params }: Props) {
  const { id } = await params
  const { user, role, meta } = await load(id)
  return (
    <EditorShell
      key={id}
      documentId={id}
      title={meta.title}
      role={role}
      ownerName={meta.ownerName}
      publicSlug={role === "owner" ? meta.publicSlug : null}
      collabUrl={env().COLLAB_PUBLIC_URL}
      user={{ name: user.name, color: colorFor(user.id) }}
    />
  )
}
