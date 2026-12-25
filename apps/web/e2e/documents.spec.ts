import { expect, test } from "@playwright/test"
import {
  closeAll,
  createDocument,
  editorText,
  newUser,
  typeInEditor,
  waitUntilSaved,
} from "./helpers"

test("search finds documents by their content", async ({ browser }) => {
  const { page, context } = await newUser(browser, "Search User")
  await createDocument(page, "Recipes")
  await typeInEditor(page, "Saffron rice with barberries")
  await waitUntilSaved(page)
  await createDocument(page, "Groceries")
  await typeInEditor(page, "Milk, eggs")
  await waitUntilSaved(page)

  await page.goto("/docs")
  // Search reads what the collab server has persisted, which lands within a few seconds.
  await page.waitForTimeout(2500)
  await page.getByLabel("Search documents").fill("barber")
  const results = page.getByRole("list", { name: "Documents" })
  await expect(results.getByRole("link")).toHaveCount(1, { timeout: 15_000 })
  await expect(results).toContainText("Recipes")
  await expect(results.locator("mark")).toContainText(/barberries/i)

  await page.getByLabel("Search documents").fill("nothing-matches-this")
  await expect(page.getByText(/Nothing matches/)).toBeVisible()
  await closeAll(context)
})

test("save a version and restore it", async ({ browser }) => {
  const { page, context } = await newUser(browser, "History User")
  await createDocument(page, "Essay")
  await typeInEditor(page, "First draft")
  await waitUntilSaved(page)

  await page.getByRole("button", { name: "Version history" }).click()
  const dialog = page.getByRole("dialog", { name: "Version history" })
  await dialog.getByLabel("Version name").fill("Before edits")
  await dialog.getByRole("button", { name: "Save version" }).click()
  await expect(dialog.getByRole("button", { name: /Before edits/ })).toBeVisible()
  await dialog.getByRole("button", { name: "Close" }).click()

  await page.locator(".cm-content").click()
  await page.keyboard.press("ControlOrMeta+a")
  await page.keyboard.type("Completely rewritten")
  await waitUntilSaved(page)

  await page.getByRole("button", { name: "Version history" }).click()
  await dialog.getByRole("button", { name: /Before edits/ }).click()
  await expect(dialog.getByTestId("diff")).toContainText("Completely rewritten")
  await dialog.getByRole("button", { name: "Restore" }).click()
  await expect(editorText(page)).toHaveText("First draft")
  await closeAll(context)
})

test("publish a read-only public link", async ({ browser }) => {
  const { page, context } = await newUser(browser, "Publisher")
  await createDocument(page, "Release notes")
  await typeInEditor(page, "# Version 2\n\n<script>alert('xss')</script>\n\n**Faster** sync.")
  await waitUntilSaved(page)

  await page.getByRole("button", { name: "Share" }).click()
  const dialog = page.getByRole("dialog", { name: "Share document" })
  await dialog.getByRole("switch", { name: "Public link" }).click()
  const link = await dialog.getByRole("textbox", { name: "Public link" }).inputValue()
  expect(link).toMatch(/\/s\/[\w-]+$/)

  const anonymous = await browser.newContext()
  const reader = await anonymous.newPage()
  const dialogs: string[] = []
  reader.on("dialog", (d) => {
    dialogs.push(d.message())
    void d.dismiss()
  })
  // The collab server persists after a short debounce, so give it a moment.
  await expect(async () => {
    await reader.goto(link)
    await expect(reader.getByRole("heading", { name: "Version 2" })).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 15_000 })
  await expect(reader.locator("strong", { hasText: "Faster" })).toBeVisible()
  await expect(reader.locator("article script")).toHaveCount(0)
  expect(dialogs).toEqual([])

  await closeAll(context, anonymous)
})

test("owner can delete a document", async ({ browser }) => {
  const { page, context } = await newUser(browser, "Deleter")
  await createDocument(page, "Temporary")
  await page.getByRole("button", { name: "Delete document" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Delete document" }).click()
  await expect(page).toHaveURL(/\/docs$/)
  await expect(page.getByText("No documents yet")).toBeVisible()
  await closeAll(context)
})
