import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"
import { closeAll, createDocument, newUser, typeInEditor, waitUntilSaved } from "./helpers"

async function expectNoSeriousViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze()
  const serious = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  )
  expect(
    serious.map(
      (v) => `${v.id}: ${v.help} -> ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
    ),
  ).toEqual([])
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme} theme`, () => {
    test.use({ colorScheme: theme })

    test("public pages have no serious accessibility violations", async ({ page }) => {
      for (const path of ["/", "/sign-in", "/sign-up"]) {
        await page.goto(path)
        await expectNoSeriousViolations(page)
      }
    })

    test("app pages have no serious accessibility violations", async ({ browser }) => {
      const { page, context } = await newUser(browser, "Axe User")
      await page.emulateMedia({ colorScheme: theme })
      await createDocument(page, "Accessible doc")
      await typeInEditor(page, "# Heading\n\nSome **bold** text and a [link](https://example.com).")
      await waitUntilSaved(page)
      await expectNoSeriousViolations(page)
      await page.goto("/docs")
      await expectNoSeriousViolations(page)
      await closeAll(context)
    })
  })
}
