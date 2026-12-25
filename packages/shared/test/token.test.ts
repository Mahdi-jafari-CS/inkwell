import { describe, expect, it } from "vitest"
import { CollabTokenError, signCollabToken, verifyCollabToken } from "../src/token"

const SECRET = "x".repeat(40)
const DOC = "6f1c1a62-8d0e-4c47-9a3e-3d6b9a2f7a10"
const claims = { sub: "u1", doc: DOC, role: "editor" as const, name: "Ada", color: "#175cd3" }

describe("collab token", () => {
  it("round-trips claims", async () => {
    const token = await signCollabToken(claims, SECRET)
    await expect(verifyCollabToken(token, SECRET, DOC)).resolves.toEqual(claims)
  })

  it("rejects a token signed with another secret", async () => {
    const token = await signCollabToken(claims, "y".repeat(40))
    await expect(verifyCollabToken(token, SECRET)).rejects.toMatchObject({ reason: "invalid" })
  })

  it("rejects a token for another document", async () => {
    const token = await signCollabToken(claims, SECRET)
    await expect(
      verifyCollabToken(token, SECRET, "00000000-0000-4000-8000-000000000000"),
    ).rejects.toMatchObject({ reason: "wrong-document" })
  })

  it("rejects an expired token", async () => {
    const token = await signCollabToken(claims, SECRET, -10)
    const err = await verifyCollabToken(token, SECRET).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(CollabTokenError)
    expect((err as CollabTokenError).reason).toBe("expired")
  })

  it("rejects garbage", async () => {
    await expect(verifyCollabToken("not-a-jwt", SECRET)).rejects.toMatchObject({
      reason: "invalid",
    })
  })

  it("refuses short secrets", async () => {
    await expect(signCollabToken(claims, "short")).rejects.toThrow(/at least 32/)
  })

  it("validates claims before signing", async () => {
    await expect(signCollabToken({ ...claims, color: "blue" }, SECRET)).rejects.toThrow()
  })
})
