/**
 * Regenerates the README screenshots from a running, seeded stack:
 *   docker compose up -d && docker compose run --rm migrate node seed.mjs
 *   E2E_BASE_URL=http://localhost:8080 pnpm --filter @inkwell/web screenshots
 */
import { chromium, type Browser, type Page } from "@playwright/test"
import path from "node:path"

const base = process.env.E2E_BASE_URL ?? "http://localhost:3000"
const out = path.resolve(import.meta.dirname, "../../../docs/screenshots")
const viewport = { width: 1440, height: 900 }

async function signIn(browser: Browser, email: string, colorScheme: "light" | "dark" = "light") {
  const context = await browser.newContext({ viewport, colorScheme, deviceScaleFactor: 2 })
  await context.request.post(`${base}/api/auth/sign-in/email`, {
    data: { email, password: "inkwell-demo" },
  })
  return context.newPage()
}

async function shot(page: Page, name: string) {
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(out, `${name}.png`) })
}

async function openWelcome(page: Page) {
  await page.goto(`${base}/docs`)
  await page.getByRole("link", { name: /Welcome to Inkwell/ }).click()
  await page.getByTestId("connection").and(page.locator('[data-state="saved"]')).waitFor()
}

async function main() {
  const browser = await chromium.launch()

  const visitor = await (await browser.newContext({ viewport, deviceScaleFactor: 2 })).newPage()
  await visitor.goto(base)
  await shot(visitor, "landing")

  const demo = await signIn(browser, "demo@inkwell.dev")
  await demo.goto(`${base}/docs`)
  await shot(demo, "documents")

  await demo.getByLabel("Search documents").fill("redis")
  await demo.waitForURL(/q=redis/)
  await shot(demo, "search")

  // Two people in the same document: presence avatars and a live cursor.
  const sam = await signIn(browser, "sam@inkwell.dev")
  await openWelcome(demo)
  await openWelcome(sam)
  await sam.locator(".cm-content").click()
  await sam.keyboard.press("ControlOrMeta+End")
  await sam.keyboard.type("\n## Notes from Sam\n\nLooks great, shipping it on Friday!")
  await demo.locator(".cm-ySelectionInfo", { hasText: "Sam Rivera" }).waitFor({ state: "attached" })
  await shot(demo, "editor")

  await demo.getByRole("button", { name: "Share" }).click()
  await shot(demo, "share")
  await demo.keyboard.press("Escape")

  await demo.getByRole("button", { name: "Version history" }).click()
  const history = demo.getByRole("dialog", { name: "Version history" })
  await history.getByLabel("Version name").fill("First draft")
  await history.getByRole("button", { name: "Save version" }).click()
  await history.getByRole("button", { name: /First draft/ }).waitFor()
  await history.getByRole("button", { name: "Close" }).click()
  await sam.keyboard.type("\n- [ ] Record a demo video")
  await demo.getByRole("button", { name: "Version history" }).click()
  await history.getByTestId("diff").getByText("Record a demo video").waitFor()
  await shot(demo, "history")
  await demo.keyboard.press("Escape")

  const dark = await signIn(browser, "demo@inkwell.dev", "dark")
  await openWelcome(dark)
  await shot(dark, "editor-dark")

  const reader = await (await browser.newContext({ viewport, deviceScaleFactor: 2 })).newPage()
  await reader.goto(`${base}/s/changelog-demo`)
  await shot(reader, "public-page")

  await browser.close()
  console.log(`Screenshots written to ${out}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
