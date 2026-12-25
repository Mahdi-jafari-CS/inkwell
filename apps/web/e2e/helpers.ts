import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test"

let counter = 0

export function uniqueEmail(prefix: string) {
  return `${prefix}-${Date.now()}-${process.pid}-${counter++}@e2e.test`
}

/** Creates an account through the auth API, leaving the context signed in. */
export async function newUser(browser: Browser, name: string) {
  const context = await browser.newContext()
  const email = uniqueEmail(name.toLowerCase().replace(/\W+/g, "-"))
  const res = await context.request.post("/api/auth/sign-up/email", {
    data: { name, email, password: "correct-horse-battery" },
  })
  expect(res.ok(), await res.text()).toBeTruthy()
  const page = await context.newPage()
  return { context, page, email, name }
}

export async function createDocument(page: Page, title: string) {
  await page.goto("/docs")
  await page.getByRole("button", { name: "New document" }).click()
  await page.waitForURL(/\/docs\/[0-9a-f-]{36}$/)
  const titleInput = page.getByLabel("Document title")
  await titleInput.fill(title)
  await titleInput.press("Enter")
  await waitUntilSaved(page)
  return page.url().split("/").pop()!
}

export async function typeInEditor(page: Page, text: string, at: "start" | "end" = "end") {
  const content = page.locator(".cm-content")
  await content.click()
  await page.keyboard.press(at === "start" ? "ControlOrMeta+Home" : "ControlOrMeta+End")
  await page.keyboard.type(text)
}

export function editorText(page: Page) {
  return page.locator(".cm-content")
}

export async function waitUntilSaved(page: Page) {
  await expect(page.getByTestId("connection")).toHaveAttribute("data-state", "saved")
}

export async function share(page: Page, email: string, role: "editor" | "viewer") {
  await page.getByRole("button", { name: "Share" }).click()
  const dialog = page.getByRole("dialog", { name: "Share document" })
  await dialog.getByLabel("Email address").fill(email)
  await dialog.getByLabel("Role").selectOption(role)
  await dialog.getByRole("button", { name: "Invite" }).click()
  await expect(dialog.getByText(email)).toBeVisible()
  await dialog.getByRole("button", { name: "Close" }).click()
}

export async function closeAll(...contexts: BrowserContext[]) {
  await Promise.all(contexts.map((c) => c.close()))
}
