import { createDb } from "@inkwell/db"
import os from "node:os"
import pino from "pino"
import { loadEnv } from "./config"
import { createCollabServer } from "./server"

const env = loadEnv()
const logger = pino({ level: env.LOG_LEVEL, base: { service: "collab" } })
const { db, close } = createDb(env.DATABASE_URL)

const redisUrl = env.REDIS_URL ? new URL(env.REDIS_URL) : null
const identifier = env.INSTANCE_ID ?? os.hostname()

const { server } = createCollabServer({
  db,
  secret: env.COLLAB_SECRET,
  logger,
  port: env.PORT,
  redis: redisUrl
    ? {
        host: redisUrl.hostname,
        port: Number(redisUrl.port || 6379),
        password: redisUrl.password || undefined,
        identifier,
      }
    : undefined,
})

await server.listen()
logger.info(
  { port: env.PORT, instance: identifier, redis: Boolean(redisUrl) },
  "collab server listening",
)

let shuttingDown = false
async function shutdown(signal: string) {
  if (shuttingDown) return
  shuttingDown = true
  logger.info({ signal }, "shutting down: flushing documents")
  // destroy() stores every loaded document before closing connections.
  await server.destroy()
  await close()
  logger.info("bye")
  process.exit(0)
}

process.on("SIGTERM", () => void shutdown("SIGTERM"))
process.on("SIGINT", () => void shutdown("SIGINT"))
