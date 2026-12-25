import { SignJWT, jwtVerify, errors } from "jose"
import { z } from "zod"
import { ROLES, type Role } from "./roles"

/**
 * Short-lived token the web app hands to the browser so it can open a
 * WebSocket to the collaboration server. The collab server never talks to
 * the auth tables: it trusts this signature, the document id and the role.
 */
export const collabClaimsSchema = z.object({
  sub: z.string().min(1),
  doc: z.string().uuid(),
  role: z.enum(ROLES),
  name: z.string().min(1).max(80),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
})

export type CollabClaims = z.infer<typeof collabClaimsSchema>

const ISSUER = "inkwell-web"
const AUDIENCE = "inkwell-collab"
export const COLLAB_TOKEN_TTL_SECONDS = 5 * 60

function key(secret: string): Uint8Array {
  if (secret.length < 32) {
    throw new Error("COLLAB_SECRET must be at least 32 characters")
  }
  return new TextEncoder().encode(secret)
}

export async function signCollabToken(
  claims: CollabClaims,
  secret: string,
  ttlSeconds = COLLAB_TOKEN_TTL_SECONDS,
): Promise<string> {
  const { sub, ...rest } = collabClaimsSchema.parse(claims)
  return new SignJWT(rest)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sub)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(key(secret))
}

export class CollabTokenError extends Error {
  constructor(
    message: string,
    readonly reason: "expired" | "invalid" | "wrong-document",
  ) {
    super(message)
    this.name = "CollabTokenError"
  }
}

export async function verifyCollabToken(
  token: string,
  secret: string,
  expectedDoc?: string,
): Promise<CollabClaims> {
  let payload: unknown
  try {
    const result = await jwtVerify(token, key(secret), {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: ["HS256"],
    })
    payload = result.payload
  } catch (err) {
    if (err instanceof errors.JWTExpired) {
      throw new CollabTokenError("Token expired", "expired")
    }
    throw new CollabTokenError("Token invalid", "invalid")
  }
  const parsed = collabClaimsSchema.safeParse(payload)
  if (!parsed.success) throw new CollabTokenError("Token claims invalid", "invalid")
  if (expectedDoc && parsed.data.doc !== expectedDoc) {
    throw new CollabTokenError("Token is for another document", "wrong-document")
  }
  return parsed.data
}

export type { Role }
