import { z } from "zod"

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(1234),
  DATABASE_URL: z.string().url(),
  COLLAB_SECRET: z.string().min(32, "COLLAB_SECRET must be at least 32 characters"),
  REDIS_URL: z.string().url().optional(),
  /** Unique per instance so Redis can tell nodes apart. Defaults to the hostname. */
  INSTANCE_ID: z.string().optional(),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
})

export type Env = z.infer<typeof envSchema>

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source)
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n")
    throw new Error(`Invalid collab server configuration:\n${issues}`)
  }
  return parsed.data
}
