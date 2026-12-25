import "server-only"
import { schema } from "@inkwell/db"
import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { nextCookies } from "better-auth/next-js"
import { db } from "./db"
import { env } from "./env"

function createAuth() {
  return betterAuth({
    secret: env().BETTER_AUTH_SECRET,
    baseURL: env().BETTER_AUTH_URL,
    database: drizzleAdapter(db(), {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 14,
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: true, maxAge: 60 },
    },
    rateLimit: {
      enabled:
        (env().AUTH_RATE_LIMIT ?? (process.env.NODE_ENV === "production" ? "on" : "off")) === "on",
      window: 60,
      max: 30,
    },
    telemetry: { enabled: false },
    plugins: [nextCookies()],
  })
}

type Auth = ReturnType<typeof createAuth>
const globalForAuth = globalThis as unknown as { inkwellAuth?: Auth }

export function auth(): Auth {
  if (!globalForAuth.inkwellAuth) globalForAuth.inkwellAuth = createAuth()
  return globalForAuth.inkwellAuth
}
