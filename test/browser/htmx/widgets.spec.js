import { chunks, expect, test, visit } from "./support.js"

// The widget specs of the kit's docs pages, on the pages built from the cases: the htmx host loads
// each controller and helper by its selector, and the widgets work as they do under Turbo.

test.describe("tabs", () => {
  const tabs = (page) => page.locator("#case-default [role=tab]")

  test.beforeEach(async ({ page }) => {
    await visit(page, "tabs")
  })

  test("a click chooses a tab and shows its panel", async ({ page }) => {
    await tabs(page).nth(1).click()
    await expect(tabs(page).nth(1)).toHaveAttribute("aria-selected", "true")
    await expect(page.locator("#case-default [role=tabpanel]:not([hidden])")).toHaveText(
      "Pay once a year",
    )
  })

  test("Arrow Right selects the next tab, End and Home wrap", async ({ page }) => {
    await tabs(page).first().focus()
    await page.keyboard.press("ArrowRight")
    await expect(tabs(page).nth(1)).toHaveAttribute("aria-selected", "true")
    await page.keyboard.press("ArrowRight")
    await expect(tabs(page).first()).toHaveAttribute("aria-selected", "true")
    await page.keyboard.press("End")
    await expect(tabs(page).last()).toBeFocused()
  })
})

test.describe("dialog", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "dialog")
  })

  // The page holds a dialog that opens on load, which is modal until it is closed.
  test("one that is open on load shows, and Escape closes it", async ({ page }) => {
    const now = page.locator("#case-open-no-trigger").getByRole("dialog", { name: "Now" })
    await expect(now).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(now).toBeHidden()
  })

  test("its trigger opens it, Escape and the close button close it", async ({ page }) => {
    await page.keyboard.press("Escape")
    const section = page.locator("#case-default")
    await section.getByRole("button", { name: "Edit", exact: true }).click()
    // The cases of one component repeat their ids, so the first #edit is the default case's.
    const dialog = page.locator("dialog#edit").first()
    await expect(dialog).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    await section.getByRole("button", { name: "Edit", exact: true }).click()
    await dialog.getByRole("button", { name: "Close Edit profile" }).click()
    await expect(dialog).toBeHidden()
  })
})

test.describe("combobox", () => {
  test("typing shows the options that match, and choosing one fills the field", async ({
    page,
  }) => {
    await visit(page, "combobox")
    const section = page.locator("#case-choices")
    const input = section.getByRole("combobox").and(page.locator("input")).first()
    await input.click()
    await expect(page.getByRole("listbox").first()).toBeVisible()
    const options = page.getByRole("listbox").first().getByRole("option")
    const first = await options.first().textContent()
    await options.first().click()
    await expect(input).toHaveValue(first.trim())
  })
})

// A page asks for the code of what it shows and no more: the bundle is split into a chunk for each
// controller and helper, which the selector of each loads.
test.describe("loading by selector", () => {
  test("a page with tabs loads the tabs controller, and none for a combobox it doesn't have", async ({
    page,
  }) => {
    const asked = chunks(page)
    await visit(page, "tabs")
    expect(asked).toContain("lc_tabs_controller")
    expect(asked).not.toContain("lc_combobox_controller")
    expect(asked).not.toContain("dialog_openers")
  })

  test("a page with no component of its own loads only the layout's", async ({ page }) => {
    const asked = chunks(page)
    await visit(page, "badge")
    // The toast region every page of the site carries.
    expect([...asked].filter((name) => name.endsWith("_controller"))).toEqual([
      "lc_toast_region_controller",
    ])
  })

  test("a controller that arrives in a swap loads then", async ({ page }) => {
    await visit(page, "badge")
    const asked = chunks(page)
    await page.evaluate(() => {
      const section = document.createElement("section")
      section.innerHTML = `<div data-controller="lc-toggle"></div>`
      document.querySelector("main").append(section)
    })
    await expect.poll(() => [...asked]).toContain("lc_toggle_controller")
  })
})

test.describe("sheet", () => {
  test("one that arrives open shows, and Escape closes it", async ({ page }) => {
    await visit(page, "sheet")
    const sheet = page.locator("#case-open").getByRole("dialog", { name: "Panel" })
    await expect(sheet).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(sheet).toBeHidden()
  })
})

test.describe("menu and popover", () => {
  test("a menu opens from its trigger and Escape closes it", async ({ page }) => {
    await visit(page, "menu")
    const section = page.locator("#case-default")
    await section.getByRole("button", { name: "Actions" }).click()
    await expect(section.getByRole("menuitem", { name: "Edit" })).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(section.getByRole("menuitem", { name: "Edit" })).toBeHidden()
  })

  test("a popover opens from its trigger and Escape closes it", async ({ page }) => {
    await visit(page, "popover")
    const section = page.locator("#case-default")
    await section.getByRole("button", { name: "Filters" }).click()
    await expect(section.getByRole("dialog", { name: "Filters" })).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(section.getByRole("dialog", { name: "Filters" })).toBeHidden()
  })
})

test.describe("collapsible", () => {
  test("a click on the summary opens it", async ({ page }) => {
    await visit(page, "collapsible")
    const details = page.locator("#case-default details")
    await details.getByText("Details").click()
    await expect(details).toHaveJSProperty("open", true)
    await expect(details.getByText("Hidden until opened")).toBeVisible()
  })
})

test.describe("theme", () => {
  test("a switcher applies its choice to the page", async ({ page }) => {
    await visit(page, "theme")
    await page.locator("#case-switcher-toggle").getByRole("button", { name: "Dark theme" }).click()
    await expect(page.locator("html")).toHaveAttribute("data-lc-theme-choice", /dark|light/)
    const choice = await page.locator("html").getAttribute("data-theme")
    await page.locator("#case-switcher-toggle").getByRole("button", { name: "Dark theme" }).click()
    await expect(page.locator("html")).not.toHaveAttribute("data-theme", choice)
  })
})
