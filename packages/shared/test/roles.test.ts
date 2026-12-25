import { describe, expect, it } from "vitest"
import { atLeast, canEdit, canManage, canView, strongest } from "../src/roles"

describe("roles", () => {
  it("ranks owner > editor > viewer", () => {
    expect(atLeast("owner", "editor")).toBe(true)
    expect(atLeast("editor", "owner")).toBe(false)
    expect(atLeast("viewer", "viewer")).toBe(true)
  })

  it("treats no role as no access", () => {
    expect(canView(null)).toBe(false)
    expect(canEdit(undefined)).toBe(false)
  })

  it("maps capabilities", () => {
    expect([canView("viewer"), canEdit("viewer"), canManage("viewer")]).toEqual([
      true,
      false,
      false,
    ])
    expect([canView("editor"), canEdit("editor"), canManage("editor")]).toEqual([true, true, false])
    expect([canView("owner"), canEdit("owner"), canManage("owner")]).toEqual([true, true, true])
  })

  it("picks the strongest grant", () => {
    expect(strongest(null, "viewer", undefined)).toBe("viewer")
    expect(strongest("viewer", "owner", "editor")).toBe("owner")
    expect(strongest()).toBeNull()
  })
})
