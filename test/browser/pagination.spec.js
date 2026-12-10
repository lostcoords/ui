import { expect, test, visit } from "./support.js"

test.describe("pagination", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/pagination")
  })

  test("a wide nav numbers its pages, marks the current one and names its arrows", async ({
    page,
  }) => {
    const nav = page.getByRole("navigation", { name: "Pagination" }).first()
    await expect(nav.getByRole("link", { name: "Page 3", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    )
    await expect(nav.locator("[aria-current]")).toHaveCount(1)
    await expect(nav.getByRole("link", { name: "Page 8", exact: true })).toBeVisible()
    await expect(nav.getByRole("link", { name: "Previous" })).toHaveAttribute("href", "?page=2")
    await expect(nav.getByRole("link", { name: "Next" })).toHaveAttribute("href", "?page=4")
    await expect(nav.locator("[data-slot=pagination-word]").first()).toBeVisible()
    await expect(nav.locator("[data-slot=pagination-status]")).toBeHidden()
    await expect(nav.locator("[data-slot=pagination-gap]")).toHaveText("…")
  })

  test("a narrow nav shows the arrows and the count, and keeps the arrows' names", async ({
    page,
  }) => {
    const nav = page.locator("#example-2 nav.lc-pagination")
    await expect(nav.locator("[data-slot=pagination-status]")).toHaveText("Page 9 of 36")
    await expect(nav.locator("[data-slot=pagination-status]")).toBeVisible()
    await expect(nav.locator("[data-slot=pagination-page]").first()).toBeHidden()
    await expect(nav.locator("[data-slot=pagination-gap]").first()).toBeHidden()

    const previous = nav.getByRole("link", { name: "Previous" })
    await expect(previous).toBeVisible()
    const word = await previous.locator("[data-slot=pagination-word]").boundingBox()
    expect(word.width).toBeLessThanOrEqual(1)
    const box = await previous.boundingBox()
    expect(box.height).toBeGreaterThanOrEqual(40)
  })

  test("the layout follows the nav's own width, not the window's", async ({ page }) => {
    const nav = page.locator("#example-1 nav.lc-pagination")
    const status = nav.locator("[data-slot=pagination-status]")
    await expect(status).toBeHidden()
    await nav.evaluate((element) => {
      element.style.maxInlineSize = "18rem"
    })
    await expect(status).toBeVisible()
    await expect(nav.getByRole("link", { name: "Page 36", exact: true })).toBeHidden()
  })

  test("the current page's ink reads on its fill and a hover leaves the fill alone", async ({
    page,
  }) => {
    const current = page.locator("#example-0 [aria-current=page]")
    const before = await current.evaluate((link) => getComputedStyle(link).backgroundColor)
    await current.hover()
    await expect(current).toHaveCSS("background-color", before)
    const other = page.locator("#example-0").getByRole("link", { name: "Page 4", exact: true })
    const resting = await other.evaluate((link) => getComputedStyle(link).backgroundColor)
    await other.hover()
    await expect(other).not.toHaveCSS("background-color", resting)
  })
})
