import { describe, expect, it } from "vitest"
import { safeNext } from "@/lib/redirect"
import { plainExcerpt, stats, timeAgo } from "@/lib/utils"

describe("timeAgo", () => {
  const now = new Date("2026-06-01T12:00:00Z")
  it("formats recent and older times", () => {
    expect(timeAgo(new Date("2026-06-01T11:59:40Z"), now)).toBe("just now")
    expect(timeAgo(new Date("2026-06-01T11:55:00Z"), now)).toBe("5 minutes ago")
    expect(timeAgo(new Date("2026-05-31T12:00:00Z"), now)).toBe("yesterday")
    expect(timeAgo("2026-03-01T12:00:00Z", now)).toBe("3 months ago")
  })
})

describe("stats", () => {
  it("counts words without markdown syntax or code blocks", () => {
    expect(stats("# Hello **world**\n\n```js\nconst ignored = 1\n```\n- one two").words).toBe(4)
  })
  it("reports at least a one-minute read", () => {
    expect(stats("").minutes).toBe(1)
    expect(stats("word ".repeat(660)).minutes).toBe(3)
  })
})

describe("safeNext", () => {
  it("allows same-site paths", () => {
    expect(safeNext("/docs/abc?x=1")).toBe("/docs/abc?x=1")
  })
  it("blocks open redirects", () => {
    for (const bad of [
      "https://evil.com",
      "//evil.com",
      "/\\evil.com",
      "javascript:alert(1)",
      "",
      null,
    ]) {
      expect(safeNext(bad)).toBe("/docs")
    }
  })
})

describe("plainExcerpt", () => {
  it("strips markdown syntax for previews", () => {
    expect(
      plainExcerpt(
        "# Title\n\n- [x] **done** and [a link](https://x.y)\n> quote\n```js\ncode()\n```\nend",
      ),
    ).toBe("Title done and a link quote end")
  })
  it("truncates long text with an ellipsis", () => {
    expect(plainExcerpt("word ".repeat(100), 20)).toBe("word word word word…")
  })
})
