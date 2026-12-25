import { drizzle } from "drizzle-orm/postgres-js"
import { migrate } from "drizzle-orm/postgres-js/migrator"
import path from "node:path"
import { fileURLToPath } from "node:url"
import postgres from "postgres"
import { createDb } from "./client"

const here = path.dirname(fileURLToPath(import.meta.url))

/**
 * Creates an isolated, migrated database for one test file and returns a
 * cleanup function that drops it. Lets integration tests run in parallel
 * against one Postgres server without stepping on each other.
 */
export async function createTestDatabase(baseUrl = process.env.DATABASE_URL) {
  if (!baseUrl)
    throw new Error("DATABASE_URL must point at a Postgres server for integration tests")
  const name = `inkwell_test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  const admin = postgres(baseUrl, { max: 1, onnotice: () => {} })
  await admin.unsafe(`create database "${name}"`)

  const url = new URL(baseUrl)
  url.pathname = `/${name}`
  const migrator = postgres(url.toString(), { max: 1, onnotice: () => {} })
  await migrate(drizzle(migrator), { migrationsFolder: path.resolve(here, "../migrations") })
  await migrator.end()

  const { db, close } = createDb(url.toString(), { max: 5 })
  return {
    db,
    url: url.toString(),
    async drop() {
      await close()
      await admin.unsafe(`drop database if exists "${name}" with (force)`)
      await admin.end()
    },
  }
}
