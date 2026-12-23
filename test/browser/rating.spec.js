import { expect, tab, test, visit } from "./support.js"

test.describe("a rating input", () => {
  test.use({ reducedMotion: "reduce" })

  const stars = (page) => page.locator("#example-0 [data-slot=rating-star]")
  const radio = (page, name) => page.getByRole("radio", { name, exact: true })
  // How many stars are filled in the chosen colour.
  const filled = (page) =>
    stars(page).evaluateAll((labels) => {
      const probe = document.createElement("i")
      probe.style.color = "var(--warning)"
      labels[0].append(probe)
      const on = getComputedStyle(probe).color
      probe.remove()
      return labels.filter((label) => getComputedStyle(label, "::after").backgroundColor === on)
        .length
    })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/rating")
  })

  test("arrow keys choose a star, and the stars fill up to it", async ({ page }) => {
    await expect(radio(page, "4 stars")).toBeChecked()
    expect(await filled(page)).toBe(4)
    await radio(page, "4 stars").focus()
    await page.keyboard.press("ArrowRight")
    await expect(radio(page, "5 stars")).toBeChecked()
    await expect.poll(() => filled(page)).toBe(5)
    await page.keyboard.press("ArrowLeft")
    await page.keyboard.press("ArrowLeft")
    await expect(radio(page, "3 stars")).toBeChecked()
    await expect.poll(() => filled(page)).toBe(3)
  })

  test("a press on a star chooses it, and no rating takes it back", async ({ page }) => {
    await stars(page).nth(1).click()
    await expect(radio(page, "2 stars")).toBeChecked()
    await expect.poll(() => filled(page)).toBe(2)
    await page.locator("#example-0 [data-slot=rating-clear]").click()
    await expect(radio(page, "No rating")).toBeChecked()
    await expect.poll(() => filled(page)).toBe(0)
    const value = await page.evaluate(() => {
      const form = document.createElement("form")
      const fieldset = document.querySelector("#example-0 fieldset.lc-rating")
      fieldset.before(form)
      form.append(fieldset)
      return new FormData(form).get("review[stars]")
    })
    expect(value).toBe("")
  })

  test("a star is a control-sized target with a focus ring", async ({ page }) => {
    const box = await stars(page).first().boundingBox()
    expect(box.width).toBeGreaterThanOrEqual(40)
    expect(box.height).toBeGreaterThanOrEqual(40)
    // Tab, back out of the group and into it again, reaches the checked star. (WebKit rings
    // neither a radio focused from a script nor one an arrow key moves to, as with its own radios.)
    await radio(page, "4 stars").focus()
    await tab(page, { shift: true })
    await tab(page)
    await expect(radio(page, "4 stars")).toBeFocused()
    await expect(stars(page).nth(3)).not.toHaveCSS("outline-style", "none")
  })

  test("a narrow field keeps every rating target inside it", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    const field = page.locator("#example-0 fieldset.lc-rating")
    await field.evaluate((node) => {
      node.style.inlineSize = "13rem"
    })
    const clipped = await field.evaluate((node) => {
      const { left, right } = node.getBoundingClientRect()
      return Array.from(node.querySelectorAll("label")).filter((label) => {
        const box = label.getBoundingClientRect()
        return box.left < left || box.right > right
      }).length
    })
    expect(clipped).toBe(0)
  })

  test("a hovered star shows what a press would choose", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "WebKit's desktop emulation reports no hover pointer")
    await stars(page).nth(1).hover()
    await expect.poll(() => filled(page)).toBe(2)
    await page.mouse.move(0, 0)
    await expect.poll(() => filled(page)).toBe(4)
  })
})

test.describe("a shown rating", () => {
  test("reads its value and fills to it, in either direction", async ({ page }) => {
    await visit(page, "components/rating")
    const shown = page.getByRole("img", { name: "4.5 out of 5" })
    await expect(shown).toBeVisible()
    const box = await shown.boundingBox()
    const height = await shown.evaluate((node) =>
      Number.parseFloat(getComputedStyle(node).fontSize),
    )
    expect(box.width).toBeCloseTo(height * 1.25 * 5, 0)
    expect(await shown.evaluate((node) => getComputedStyle(node).backgroundImage)).toContain("90%")
    const rtl = await shown.evaluate((node) => {
      node.dir = "rtl"
      return getComputedStyle(node).backgroundImage
    })
    expect(rtl).toContain("to left")
  })
})
