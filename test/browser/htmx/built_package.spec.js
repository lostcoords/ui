import { expect, test, toasts, visit } from "./support.js"

// The package a release publishes (bin/build npm), bundled as an app's bundler does, with no alias
// to the sources. Its module ids once differed between files, so every document-level feature was
// dropped and nothing but the controllers worked: a dialog never opened, a toast never showed.

test.beforeEach(async ({ page }) => {
  await visit(page, "npm/index")
})

test("a dialog opens from its trigger", async ({ page }) => {
  await page.locator("[data-lc-dialog-open]").first().click()
  await expect(page.locator("dialog[open]")).toHaveCount(1)
})

test("a menu opens from its trigger", async ({ page }) => {
  await page.locator("[aria-haspopup=menu]").first().click()
  await expect(page.locator("[data-slot=menu]").first()).toBeVisible()
})

test("a toast from HX-Trigger arrives", async ({ page }) => {
  await page.locator("#header-toast").click()
  await expect(toasts(page).first()).toContainText("Saved")
})
