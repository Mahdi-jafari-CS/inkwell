import "server-only"
import { z } from "zod"

const schema = z.object({
  DATABASE_URL: z.string().url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:3000"),
  COLLAB_SECRET: z.string().min(32),
  /** Public WebSocket address of the collaboration server, read at runtime. */
  COLLAB_PUBLIC_URL: z.string().default("ws://localhost:1234"),
  /** Throttle auth endpoints per IP. On by default in production; CI turns it off for e2e runs. */
  AUTH_RATE_LIMIT: z.enum(["on", "off"]).optional(),
})

let cached: z.infer<typeof schema> | null = null

/** Validated server configuration. Read lazily so `next build` works without secrets. */
export function env() {
  if (!cached) {
    const parsed = schema.safeParse(process.env)
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ")
      throw new Error(`Invalid server configuration: ${issues}`)
    }
    cached = parsed.data
  }
  return cached
}
