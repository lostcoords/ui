import { expect, settled, test, visit } from "./support.js"

// A page's first example of a showcase section is #example-1: find each by its trigger instead.
const dialogNamed = (page, title) => page.getByRole("dialog", { name: title })

test.describe("type-to-confirm", () => {
  const sheet = (page) => page.locator("#lc-confirm")
  const accept = (page) => sheet(page).locator("[data-slot=confirm-dialog-accept]:visible")
  const phrase = (page) => sheet(page).locator("[data-slot=confirm-dialog-phrase] input")
  const confirmed = (page) =>
    page
      .locator("form[data-turbo-confirm-phrase]")
      .evaluate((form) => form.dataset.confirmed ?? null)

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/dialog")
    const button = page.getByRole("button", { name: "Delete workspace", exact: true })
    await button.scrollIntoViewIfNeeded()
    await button.click()
    await expect(sheet(page)).toBeVisible()
  })

  test("the accept button waits for the phrase, exactly, and the field has focus", async ({
    page,
  }) => {
    await expect(sheet(page).locator("[data-slot=confirm-dialog-phrase-label]")).toHaveText(
      "Type atlas to confirm",
    )
    await expect(phrase(page)).toBeFocused()
    await expect(accept(page)).toBeDisabled()
    await phrase(page).fill("atla")
    await expect(accept(page)).toBeDisabled()
    await phrase(page).fill("atlas")
    await expect(accept(page)).toBeEnabled()
    await accept(page).click()
    await expect.poll(() => confirmed(page)).toBe("true")
  })

  test("Enter in the field accepts only once it matches", async ({ page }) => {
    await phrase(page).fill("no")
    await phrase(page).press("Enter")
    await expect(sheet(page)).toBeVisible()
    await phrase(page).fill("atlas")
    await phrase(page).press("Enter")
    await expect.poll(() => confirmed(page)).toBe("true")
  })

  test("a question without a phrase shows no field, and the button works", async ({ page }) => {
    await page.keyboard.press("Escape")
    await expect(sheet(page)).toBeHidden()
    const archive = page.getByRole("button", { name: "Archive", exact: true })
    await archive.click()
    await expect(sheet(page)).toBeVisible()
    await expect(phrase(page)).toBeHidden()
    await expect(accept(page)).toBeEnabled()
  })
})

test.describe("a dialog's header and padding", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/dialog")
    const trigger = page.getByRole("button", { name: "Welcome", exact: true })
    await trigger.scrollIntoViewIfNeeded()
    await trigger.click()
  })

  test("title_align: :center centres the title, with the ✕ in the corner", async ({ page }) => {
    const dialog = dialogNamed(page, "Welcome to Atlas")
    await expect(dialog).toBeVisible()
    const [title, close, box] = await Promise.all([
      dialog.locator("[data-slot=dialog-title]").boundingBox(),
      dialog.locator("[data-slot=dialog-dismiss]").boundingBox(),
      dialog.boundingBox(),
    ])
    expect(Math.abs(title.x + title.width / 2 - (box.x + box.width / 2))).toBeLessThan(2)
    expect(close.x + close.width).toBeGreaterThan(box.x + box.width - 40)
  })

  test("--lc-dialog-body-padding and --lc-dialog-title-font restyle the body and the title", async ({
    page,
  }) => {
    const dialog = dialogNamed(page, "Welcome to Atlas")
    await expect(dialog).toBeVisible()
    await expect(dialog.locator("[data-slot=dialog-body]")).toHaveCSS("padding-left", "0px")
    const family = await dialog
      .locator("[data-slot=dialog-title]")
      .evaluate((title) => getComputedStyle(title).fontFamily)
    expect(family).toMatch(/mono/i)
  })

  test("--lc-dialog-title-leading sets the title's line height, which is the role's otherwise", async ({
    page,
  }) => {
    const title = dialogNamed(page, "Welcome to Atlas").locator("[data-slot=dialog-title]")
    const lines = () =>
      title.evaluate((el) => ({
        height: Number.parseFloat(getComputedStyle(el).lineHeight),
        size: Number.parseFloat(getComputedStyle(el).fontSize),
      }))
    const solid = await lines()
    expect(solid.height, JSON.stringify(solid)).toBe(solid.size)
    await title.evaluate((el) =>
      el.closest("dialog").style.setProperty("--lc-dialog-title-leading", "unset"),
    )
    const role = await lines()
    expect(role.height, JSON.stringify(role)).toBeGreaterThan(role.size * 1.2)
  })
})

test("a toast in an open dialog sits at its top edge, at any placement", async ({ page }) => {
  await visit(page, "components/toast")
  await page.evaluate(async () => {
    const { openDialog } = await import("lostcoords/ui/helpers/dialog")
    const dialog = document.createElement("dialog")
    dialog.id = "toast-cover"
    document.body.append(dialog)
    openDialog(dialog)
    const region = document.querySelector("[data-slot=toast-region][data-placement^=bottom]")
    const toast = document.querySelector("template[id$=-toast]").content.firstElementChild
    region.append(toast.cloneNode(true))
  })
  const region = page.locator("dialog#toast-cover > [data-slot=toast-region]")
  await expect(region).toBeVisible()
  const top = await region.evaluate((element) => element.getBoundingClientRect().top)
  expect(top).toBeLessThan(80)
})

test.describe("a close that the server renders", () => {
  test("an element with data-lc-dialog-close=render closes its dialog as a stream brings it", async ({
    page,
  }) => {
    await visit(page, "components/dialog")
    const trigger = page.getByRole("button", { name: "New project", exact: true })
    await trigger.scrollIntoViewIfNeeded()
    await trigger.click()
    const dialog = dialogNamed(page, "Create project")
    await expect(dialog).toBeVisible()
    await dialog.locator("[data-slot=dialog-body]").evaluate((body) => (body.id = "stream-target"))
    await page.evaluate(() => {
      window.Turbo.renderStreamMessage(
        '<turbo-stream action="append" target="stream-target"><template><div data-lc-dialog-close="render" hidden></div></template></turbo-stream>',
      )
    })
    await expect(dialog).toBeHidden()
    await expect(page.locator("[data-lc-dialog-close=render]")).toHaveCount(0)
  })
})

test.describe("a sheet on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  const open = async (page) => {
    await visit(page, "components/dialog")
    const trigger = page.getByRole("button", { name: "Filters", exact: true })
    await trigger.scrollIntoViewIfNeeded()
    await trigger.click()
    const sheet = dialogNamed(page, "Filters")
    await expect(sheet).toBeVisible()
    return sheet
  }

  test("a header with sheet.close lays its title out beside the ✕, centred", async ({ page }) => {
    const sheet = await open(page)
    const [title, close, viewport] = await Promise.all([
      sheet
        .locator("[data-slot=sheet-header] h2, [data-slot=sheet-header] .lc-heading")
        .boundingBox(),
      sheet.locator("[data-slot=sheet-close]").boundingBox(),
      page.locator("html").boundingBox(),
    ])
    expect(title.x).toBeGreaterThanOrEqual(close.x + close.width)
    expect(Math.abs(title.x + title.width / 2 - (viewport.x + viewport.width / 2))).toBeLessThan(2)
  })

  test("--lc-sheet-padding-block-end replaces the safe-area padding", async ({ page }) => {
    const sheet = await open(page)
    await sheet.evaluate((element) =>
      element.style.setProperty("--lc-sheet-padding-block-end", "0px"),
    )
    await expect(sheet).toHaveCSS("padding-bottom", "0px")
    await sheet.evaluate((element) =>
      element.style.setProperty("--lc-sheet-padding-block-end", "13px"),
    )
    await expect(sheet).toHaveCSS("padding-bottom", "13px")
  })

  test("a sheet focused by script draws no focus outline", async ({ page }) => {
    const sheet = await open(page)
    await page.keyboard.press("Tab")
    await sheet.evaluate((element) => {
      element.tabIndex = -1
      element.focus()
    })
    await expect(sheet).toBeFocused()
    await expect(sheet).toHaveCSS("outline-style", "none")
  })
})

test.describe("a context dialog with side: and align:", () => {
  const open = async (page) => {
    await visit(page, "components/dialog")
    const trigger = page.getByRole("button", { name: "Share", exact: true })
    await trigger.scrollIntoViewIfNeeded()
    return trigger
  }

  test("a tall panel opens below its trigger, its end edge on the trigger's", async ({ page }) => {
    const trigger = await open(page)
    await page.evaluate(() => window.scrollTo(0, 0))
    await trigger.evaluate((element) => {
      element.style.cssText = "position: fixed; top: 140px; right: 40px"
      element.click()
    })
    const dialog = dialogNamed(page, "Share this group")
    await expect(dialog).toBeVisible()
    await expect.poll(async () => (await dialog.boundingBox()).y).toBeGreaterThan(90)
    const [panel, anchor] = await Promise.all([dialog.boundingBox(), trigger.boundingBox()])
    expect(panel.y).toBeGreaterThanOrEqual(anchor.y + anchor.height)
    expect(Math.abs(panel.x + panel.width - (anchor.x + anchor.width))).toBeLessThan(2)
  })

  test("it flips above the trigger where there is no room below", async ({ page }) => {
    const trigger = await open(page)
    await trigger.evaluate((element) => {
      element.style.cssText = "position: fixed; bottom: 40px; right: 40px"
      element.click()
    })
    const dialog = dialogNamed(page, "Share this group")
    await expect(dialog).toBeVisible()
    await settled(page)
    const [panel, anchor] = await Promise.all([dialog.boundingBox(), trigger.boundingBox()])
    expect(panel.y + panel.height).toBeLessThanOrEqual(anchor.y)
  })
})
