import { describe, expect, it } from "vitest"
import { loadEnv } from "../src/config"
import { Metrics } from "../src/metrics"

describe("loadEnv", () => {
  const base = { DATABASE_URL: "postgres://u:p@localhost:5432/db", COLLAB_SECRET: "s".repeat(32) }

  it("applies defaults", () => {
    const env = loadEnv(base)
    expect(env.PORT).toBe(1234)
    expect(env.REDIS_URL).toBeUndefined()
  })

  it("explains what is wrong", () => {
    expect(() => loadEnv({ ...base, COLLAB_SECRET: "short" })).toThrow(/COLLAB_SECRET/)
    expect(() => loadEnv({ COLLAB_SECRET: "s".repeat(32) })).toThrow(/DATABASE_URL/)
  })
})

describe("Metrics", () => {
  it("renders gauges and counters in Prometheus text format", () => {
    const m = new Metrics()
    m.inc("stores_total")
    m.inc("stores_total", 2)
    const out = m.render({ open_documents: 4 })
    expect(out).toContain("# TYPE open_documents gauge\nopen_documents 4")
    expect(out).toContain("# TYPE stores_total counter\nstores_total 3")
  })
})
