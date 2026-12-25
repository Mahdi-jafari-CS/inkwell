import { expect, test } from "@playwright/test"
import {
  closeAll,
  createDocument,
  editorText,
  newUser,
  share,
  typeInEditor,
  waitUntilSaved,
} from "./helpers"

test("two people edit the same document in real time", async ({ browser }) => {
  const ada = await newUser(browser, "Ada Lovelace")
  const grace = await newUser(browser, "Grace Hopper")

  const id = await createDocument(ada.page, "Launch plan")
  await typeInEditor(ada.page, "# Launch plan\n\nShip on Friday.")
  await expect(
    ada.page.getByTestId("preview").getByRole("heading", { name: "Launch plan" }),
  ).toBeVisible()

  await share(ada.page, grace.email, "editor")

  await grace.page.goto(`/docs/${id}`)
  await expect(editorText(grace.page)).toContainText("Ship on Friday.")

  // Both people show up in the presence list.
  await expect(ada.page.getByRole("group", { name: "2 people here" })).toBeVisible()
  await expect(grace.page.getByRole("group", { name: "2 people here" })).toBeVisible()

  // Grace's edit appears for Ada without a reload, with her cursor label.
  await typeInEditor(grace.page, "\n\n- [ ] Write the release notes")
  await expect(editorText(ada.page)).toContainText("Write the release notes")
  await expect(ada.page.locator(".cm-ySelectionInfo", { hasText: "Grace Hopper" })).toBeAttached()

  // Simultaneous edits in different places merge, and both sides converge.
  await Promise.all([
    typeInEditor(ada.page, "Draft: ", "start"),
    typeInEditor(grace.page, "\n\nOwner: Grace"),
  ])
  await waitUntilSaved(ada.page)
  await waitUntilSaved(grace.page)
  await expect
    .poll(async () => {
      // Compare the rendered previews: the editor DOM also holds remote cursor labels.
      const [a, g] = [
        await ada.page.getByTestId("preview").innerText(),
        await grace.page.getByTestId("preview").innerText(),
      ]
      return a === g && a.includes("Draft: # Launch plan") && a.includes("Owner: Grace")
    })
    .toBe(true)

  // Content survives a reload, so it was persisted.
  await grace.page.reload()
  await expect(editorText(grace.page)).toContainText("Owner: Grace")

  await closeAll(ada.context, grace.context)
})

test("viewers see live changes but cannot edit", async ({ browser }) => {
  const owner = await newUser(browser, "Owner Person")
  const viewer = await newUser(browser, "Viewer Person")

  const id = await createDocument(owner.page, "Read only")
  await typeInEditor(owner.page, "Original text")
  await share(owner.page, viewer.email, "viewer")

  await viewer.page.goto(`/docs/${id}`)
  await expect(viewer.page.getByText(/You can view this document/)).toBeVisible()
  await expect(viewer.page.getByLabel("Document title")).toHaveCount(0)
  await expect(viewer.page.getByRole("button", { name: "Share" })).toHaveCount(0)
  await expect(viewer.page.getByTestId("preview")).toContainText("Original text")

  await typeInEditor(owner.page, " and more")
  await expect(viewer.page.getByTestId("preview")).toContainText("Original text and more")

  await closeAll(owner.context, viewer.context)
})

test("strangers can't open someone else's document", async ({ browser }) => {
  const owner = await newUser(browser, "Private Owner")
  const stranger = await newUser(browser, "Curious Stranger")
  const id = await createDocument(owner.page, "Diary")

  await stranger.page.goto(`/docs/${id}`)
  await expect(
    stranger.page.getByRole("heading", { name: "This document isn't available" }),
  ).toBeVisible()
  const res = await stranger.page.request.get(`/api/docs/${id}/token`)
  expect(res.status()).toBe(404)

  await closeAll(owner.context, stranger.context)
})
