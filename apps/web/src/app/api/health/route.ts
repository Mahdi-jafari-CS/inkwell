import { ping } from "@inkwell/db"
import { NextResponse } from "next/server"
import { db } from "@/lib/db"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    await ping(db())
    return NextResponse.json({ status: "ok" })
  } catch {
    return NextResponse.json({ status: "database unavailable" }, { status: 503 })
  }
}
