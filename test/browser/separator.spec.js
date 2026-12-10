import { expect, test, visit } from "./support.js"

test.describe("separators", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/separator")
  })

  test("a labelled separator is named and draws a line on each side of its label", async ({
    page,
  }) => {
    const separator = page.getByRole("separator", { name: "or" })
    await expect(separator).toBeVisible()
    const sides = await separator.evaluate((node) =>
      ["::before", "::after"].map((pseudo) => {
        const style = getComputedStyle(node, pseudo)
        return [Number.parseFloat(style.width), Number.parseFloat(style.borderTopWidth)]
      }),
    )
    for (const [width, line] of sides) {
      expect(width).toBeGreaterThan(50)
      expect(line).toBeGreaterThan(0)
    }
  })

  test("a plain separator is an hr drawn as a hairline across its column", async ({ page }) => {
    const hr = page.locator("#example-0 hr.lc-separator")
    const box = await hr.boundingBox()
    const column = await hr.evaluate((node) => node.parentElement.getBoundingClientRect().width)
    expect(box.height).toBeLessThanOrEqual(1)
    expect(box.width).toBeCloseTo(column, 0)
  })

  test("a vertical separator is as tall as its row and hidden from assistive technology", async ({
    page,
  }) => {
    const separator = page.locator("#example-1 .lc-separator--vertical").first()
    await expect(separator).toHaveAttribute("aria-hidden", "true")
    const [own, row] = await separator.evaluate((node) => [
      node.getBoundingClientRect(),
      node.parentElement.getBoundingClientRect(),
    ])
    expect(own.width).toBeLessThanOrEqual(1)
    expect(own.height).toBeCloseTo(row.height, 0)
  })
})
