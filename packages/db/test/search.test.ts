import { describe, expect, it } from "vitest"
import { toPrefixQuery } from "../src/search"

describe("toPrefixQuery", () => {
  it("prefix-matches every word", () => {
    expect(toPrefixQuery("Real time coll")).toBe("real:* & time:* & coll:*")
  })
  it("strips tsquery operators so input can never break the query", () => {
    expect(toPrefixQuery("a & b | !c <-> (d):*")).toBe("a:* & b:* & c:* & d:*")
  })
  it("keeps non-latin scripts", () => {
    expect(toPrefixQuery("سلام دنیا")).toBe("سلام:* & دنیا:*")
  })
  it("returns null for empty input", () => {
    expect(toPrefixQuery("  !!  ")).toBeNull()
  })
  it("caps the number of terms", () => {
    expect(toPrefixQuery("a b c d e f g h i j")?.split(" & ")).toHaveLength(8)
  })
})
