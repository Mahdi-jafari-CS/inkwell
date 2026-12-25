import "server-only"
import { createDb, type Database } from "@inkwell/db"
import { env } from "./env"

const globalForDb = globalThis as unknown as { inkwellDb?: Database }

/** One connection pool per server process (survives hot reloads in dev). */
export function db(): Database {
  if (!globalForDb.inkwellDb) {
    globalForDb.inkwellDb = createDb(env().DATABASE_URL).db
  }
  return globalForDb.inkwellDb
}
