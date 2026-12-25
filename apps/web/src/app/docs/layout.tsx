import { requireUser } from "@/lib/session"

export default async function DocsLayout({ children }: { children: React.ReactNode }) {
  await requireUser()
  return children
}
