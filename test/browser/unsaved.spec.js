import { expect, test, visit } from "./support.js"

// lc_form_with(warn_unsaved: true, draft: true) on the Field page, with lc_confirm_dialog beside it.
const FORM = "form[data-lc-warn-unsaved]"

const drafts = (page) =>
  page.evaluate(() =>
    Object.keys(sessionStorage)
      .filter((key) => key.startsWith("lc-draft:"))
      .map((key) => JSON.parse(sessionStorage.getItem(key))),
  )

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.unsaved = []
    window.restored = []
    document.addEventListener("lc-unsaved:change", ({ detail }) =>
      window.unsaved.push(detail.dirty),
    )
    document.addEventListener("lc-draft:restore", ({ detail }) =>
      window.restored.push(detail.names),
    )
  })
})

test("A change marks the form dirty, and putting it back makes it clean", async ({ page }) => {
  await visit(page, "components/field")
  const form = page.locator(FORM)
  const name = form.getByLabel("Name")

  await name.fill("Atlas")
  await expect(form).toHaveAttribute("data-lc-dirty")
  await form.getByRole("switch").uncheck()
  await name.fill("")
  await expect(form).toHaveAttribute("data-lc-dirty")
  await form.getByRole("switch").check()
  await expect(form).not.toHaveAttribute("data-lc-dirty")
  expect(await page.evaluate(() => window.unsaved)).toEqual([true, false])
})

test("A Turbo visit asks in the kit's dialog: Cancel stays, Leave goes", async ({ page }) => {
  await visit(page, "components/field")
  const form = page.locator(FORM)
  await form.getByLabel("Name").fill("Atlas")
  const theming = page.locator("header").getByRole("link", { name: "Theming" }).first()
  const dialog = page.locator("#lc-confirm")

  await theming.click()
  await expect(dialog).toBeVisible()
  await expect(dialog.locator("[data-slot=confirm-dialog-message]")).toHaveText("Leave this page?")
  await expect(dialog.locator("[data-slot=confirm-dialog-description]")).toHaveText(
    "Your changes haven't been saved.",
  )
  await dialog.locator("[data-slot=confirm-dialog-cancel]").click()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/\/components\/field/)
  await expect(form.getByLabel("Name")).toHaveValue("Atlas")

  expect(await drafts(page)).toHaveLength(1)
  await theming.click()
  await dialog.locator("[data-slot=confirm-dialog-accept]:visible").click()
  await expect(page).toHaveURL(/\/theming/)
  // Leave discards the changes, the draft with them.
  expect(await drafts(page)).toEqual([])
})

test("The browser asks before the page unloads with changes", async ({ page }) => {
  await visit(page, "components/field")
  const name = page.locator(FORM).getByLabel("Name")
  await name.click()
  await page.keyboard.type("Atlas")
  await expect(page.locator(FORM)).toHaveAttribute("data-lc-dirty")

  const asked = page.waitForEvent("dialog")
  await page.close({ runBeforeUnload: true })
  const dialog = await asked
  expect(dialog.type()).toBe("beforeunload")
  await dialog.dismiss()
})

test("A draft comes back after a reload and Back, never on a fresh visit", async ({
  page,
  browserName,
}) => {
  page.on("dialog", (dialog) => dialog.accept())
  await visit(page, "components/field")
  const form = page.locator(FORM)
  await form.evaluate((element) => {
    const secret = document.createElement("input")
    secret.type = "password"
    secret.name = "docs_project[secret]"
    secret.ariaLabel = "Secret"
    element.append(secret)
  })
  await form.getByLabel("Name").fill("Atlas")
  await form.getByRole("switch").uncheck()
  await form.getByLabel("Secret").fill("hunter2")
  expect(JSON.stringify(await drafts(page))).not.toContain("hunter2")

  await page.reload()
  await expect(form.getByLabel("Name")).toHaveValue("Atlas")
  await expect(form.getByRole("switch")).not.toBeChecked()
  await expect(form).toHaveAttribute("data-lc-dirty")
  // Firefox puts a reloaded form's values back itself; the others need the draft.
  if (browserName !== "firefox")
    expect(await page.evaluate(() => window.restored)).toEqual([
      ["docs_project[name]", "docs_project[public]"],
    ])

  await page.goto("/theming.html")
  await page.goBack()
  await expect(form.getByLabel("Name")).toHaveValue("Atlas")
  await expect(form.getByRole("switch")).not.toBeChecked()

  // A fresh visit starts the form over and drops the draft.
  await page.goto("/theming.html")
  await visit(page, "components/field")
  await expect(form.getByLabel("Name")).toHaveValue("")
  await expect(form.getByRole("switch")).toBeChecked()
  expect(await page.evaluate(() => window.restored)).toEqual([])
  expect(await drafts(page)).toEqual([])
})

test("Saving stops the questions and clears the draft", async ({ page }) => {
  // A Turbo Stream answer: the form saved and stays on the page.
  await page.route("**/projects", (route) =>
    route.fulfill({
      contentType: "text/vnd.turbo-stream.html",
      body: '<turbo-stream action="remove" target="nothing"></turbo-stream>',
    }),
  )
  await visit(page, "components/field")
  const form = page.locator(FORM)
  // The docs stop example forms from submitting; this one goes to the route above.
  await form.evaluate((element) =>
    element.closest("[data-example-preview]").removeAttribute("data-example-preview"),
  )
  await form.getByLabel("Name").fill("Atlas")
  expect(await drafts(page)).toHaveLength(1)

  await form.getByRole("button", { name: "Save project" }).click()
  await expect(form).not.toHaveAttribute("data-lc-dirty")
  expect(await drafts(page)).toEqual([])
  await expect(form.getByLabel("Name")).toHaveValue("Atlas")

  await page.locator("header").getByRole("link", { name: "Theming" }).first().click()
  await expect(page).toHaveURL(/\/theming/)
  await expect(page.locator("#lc-confirm")).toBeHidden()
})
