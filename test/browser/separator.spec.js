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

test.describe("separator tones", () => {
  test("a tone draws the line and its label in the tone's ink", async ({ page }) => {
    await visit(page, "components/separator")
    const inks = (name) =>
      page
        .locator("#example-2 .lc-separator")
        .filter({ hasText: name })
        .evaluate((node) => {
          const probe = document.createElement("i")
          node.append(probe)
          const ink = (value) => {
            probe.style.color = value
            return getComputedStyle(probe).color
          }
          const result = {
            label: getComputedStyle(node).color,
            line: getComputedStyle(node, "::before").borderTopColor,
            border: ink("var(--border)"),
            primary: ink("var(--primary)"),
            destructive: ink("var(--destructive)"),
          }
          probe.remove()
          return result
        })

    const fresh = await inks("New")
    expect(fresh.label).toBe(fresh.primary)
    expect(fresh.line).toBe(fresh.primary)
    const cancelled = await inks("Cancelled")
    expect(cancelled.label).toBe(cancelled.destructive)
    expect(cancelled.line).toBe(cancelled.destructive)
    expect(cancelled.line).not.toBe(cancelled.border)
  })
})
