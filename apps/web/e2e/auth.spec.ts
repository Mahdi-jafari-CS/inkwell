import { expect, test } from "@playwright/test"
import { uniqueEmail } from "./helpers"

test("sign up, sign out and sign back in", async ({ page }) => {
  const email = uniqueEmail("auth")
  await page.goto("/")
  await page.getByRole("link", { name: /start writing/i }).click()

  await page.getByLabel("Name").fill("Ada Lovelace")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Password").fill("analytical-engine")
  await page.getByRole("button", { name: "Create account" }).click()

  await expect(page).toHaveURL(/\/docs$/)
  await expect(page.getByRole("heading", { name: "Documents" })).toBeVisible()
  await expect(page.getByText("No documents yet")).toBeVisible()

  await page.getByRole("button", { name: "Sign out" }).click()
  await expect(page).toHaveURL("/")

  await page.goto("/sign-in")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Password").fill("wrong-password")
  await page.getByRole("button", { name: "Sign in" }).click()
  await expect(page.getByRole("alert")).toBeVisible()

  await page.getByLabel("Password").fill("analytical-engine")
  await page.getByRole("button", { name: "Sign in" }).click()
  await expect(page).toHaveURL(/\/docs$/)
})

test("protects private pages", async ({ page }) => {
  await page.goto("/docs")
  await expect(page).toHaveURL(/\/sign-in/)
  const res = await page.request.get("/api/docs/6f1c1a62-8d0e-4c47-9a3e-3d6b9a2f7a10/token")
  expect(res.status()).toBe(401)
})
