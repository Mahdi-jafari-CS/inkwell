import { describe, expect, it } from "vitest"
import { CURSOR_COLORS, colorFor, initials } from "../src/colors"

describe("colorFor", () => {
  it("is stable for the same id", () => {
    expect(colorFor("user_123")).toBe(colorFor("user_123"))
  })
  it("always returns a palette color", () => {
    for (const id of ["a", "b", "some-long-identifier", ""]) {
      expect(CURSOR_COLORS).toContain(colorFor(id))
    }
  })
})

describe("initials", () => {
  it("uses first and last name", () => {
    expect(initials("Ada Lovelace")).toBe("AL")
    expect(initials("  grace   brewster murray hopper ")).toBe("GH")
    expect(initials("Linus")).toBe("L")
    expect(initials("")).toBe("?")
  })
})
