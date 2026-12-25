import { drizzle } from "drizzle-orm/postgres-js"
import { migrate } from "drizzle-orm/postgres-js/migrator"
import path from "node:path"
import { fileURLToPath } from "node:url"
import postgres from "postgres"

const url = process.env.DATABASE_URL
if (!url) {
  console.error("DATABASE_URL is not set")
  process.exit(1)
}

const here = path.dirname(fileURLToPath(import.meta.url))
const migrationsFolder = process.env.MIGRATIONS_DIR ?? path.resolve(here, "../migrations")

const client = postgres(url, { max: 1, onnotice: () => {} })
try {
  await migrate(drizzle(client), { migrationsFolder })
  console.log("Migrations applied")
} finally {
  await client.end()
}
