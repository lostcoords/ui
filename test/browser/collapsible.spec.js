import { expect, test, visit } from "./support.js"

test.describe("a disclosure on a phone", () => {
  test.use({ viewport: { width: 390, height: 900 } })

  test("Disclosure expands through its native summary", async ({ page }) => {
    await visit(page, "components/collapsible")
    const details = page.locator("main details").first()
    await details.locator("summary").click()
    await expect(details).toHaveAttribute("open")
  })
})

test.describe("collapsible summaries", () => {
  const chevron = (page) =>
    page.locator(
      "[data-example-preview] details[data-slot=collapsible]:has([data-slot=collapsible-indicator])",
    )
  const rotation = (page) =>
    chevron(page)
      .locator("[data-slot=collapsible-indicator]")
      .evaluate((icon) => getComputedStyle(icon).rotate)
  const open = async (page) => {
    await chevron(page).locator("summary").click()
    await expect(chevron(page)).toHaveAttribute("open")
  }

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/collapsible")
  })

  test("a closed chevron points down", async ({ page }) => {
    expect(["none", "0deg"]).toContain(await rotation(page))
  })

  test("card: false drops the card surface", async ({ page }) => {
    await expect(chevron(page)).toHaveCSS("background-color", "rgba(0, 0, 0, 0)")
  })

  test("an open chevron turns over", async ({ page }) => {
    await open(page)
    await expect.poll(() => rotation(page)).toBe("180deg")
  })

  test("a chevron summary keeps a control-sized hit target", async ({ page }) => {
    await open(page)
    const height = await chevron(page)
      .locator("summary")
      .evaluate((summary) => summary.getBoundingClientRect().height)
    expect(height).toBeGreaterThanOrEqual(40)
  })

  test("a button summary takes the button's layout", async ({ page }) => {
    await expect(page.locator("details[data-slot=collapsible] summary.lc-button")).toHaveCSS(
      "display",
      "inline-flex",
    )
  })
})
