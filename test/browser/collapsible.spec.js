import { expect, setMotion, test, visit } from "./support.js"

test.describe("collapsible summaries", () => {
  const chevron = (page) =>
    page.locator(
      "#example-1 [data-example-preview] details[data-slot=collapsible]:has([data-slot=collapsible-indicator])",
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

  for (const mode of ["system", "device", "reduced", "none"]) {
    test(`interrupting a disclosure respects the motion setting (${mode}) @LCUI-165-disclosure-${mode}`, async ({
      page,
    }) => {
      await setMotion(page, mode)
      const details = chevron(page)
      const summary = details.locator("summary")
      await summary.focus()
      // Sample each press in the same task, even when the fade lasts just 100 ms.
      const result = await details.evaluate((node) => {
        const height = () =>
          node
            .getAnimations()
            .some((animation) => animation.effect.getKeyframes().some((frame) => "height" in frame))
        const button = node.querySelector("summary")
        button.click()
        const opening = height()
        button.click()
        const closing = height()
        const property = getComputedStyle(node, "::details-content").transitionProperty
        button.click()
        return {
          opening,
          closing,
          property,
          fallback: !CSS.supports("interpolate-size: allow-keywords"),
        }
      })
      const moves = mode === "system" && result.fallback
      expect([result.opening, result.closing]).toEqual([moves, moves])
      if (mode !== "system") expect(result.property).toBe("opacity")
      await expect(details).toHaveAttribute("open")
      await expect(details).not.toHaveAttribute("data-closing")
      await expect(summary).toBeFocused()
      await summary.press("Enter")
      await expect(details).not.toHaveAttribute("open")
      await expect(summary).toBeFocused()
    })
  }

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

test.describe("an accordion", () => {
  // By its title: an item easing shut leaves the group for a moment.
  const item = (page, title) =>
    page.locator("details.lc-collapsible", { has: page.getByText(title, { exact: true }) })
  const open = (page) => page.locator("details.lc-collapsible[name=faq][open]")

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/collapsible")
  })

  test("opening one eases the open one shut, and one stays open", async ({ page }) => {
    const first = item(page, "Can I book a seat?")
    await expect(first).toHaveAttribute("open")
    // Every state the first one passes through, so its exit is seen however quickly it plays.
    await first.evaluate((details) => {
      window.accordionStates = []
      new MutationObserver(() =>
        window.accordionStates.push(
          `${details.open ? "open" : "closed"}${details.hasAttribute("data-closing") ? " closing" : ""}`,
        ),
      ).observe(details, { attributes: true })
    })
    await item(page, "Is there Wi-Fi?").locator("summary").click()
    await expect(item(page, "Is there Wi-Fi?")).toHaveAttribute("open")
    await expect(first).not.toHaveAttribute("open")
    expect(await page.evaluate(() => window.accordionStates)).toContain("open closing")
    await expect(first).toHaveAttribute("name", "faq")
    await expect(open(page)).toHaveCount(1)
  })

  test("reopening the one that is easing shut keeps it, and closes the other", async ({ page }) => {
    // A slow exit, so the second press lands while the first one is still easing shut.
    await page.addStyleTag({
      content:
        ".lc-collapsible[data-closing]::details-content { transition-duration: 3s !important; }",
    })
    const first = item(page, "Can I book a seat?")
    await item(page, "Is there Wi-Fi?").locator("summary").click()
    await expect(first).toHaveAttribute("data-closing")
    await first.locator("summary").click()
    await expect(first).toHaveAttribute("open")
    await expect(first).not.toHaveAttribute("data-closing")
    await expect(first).toHaveAttribute("name", "faq")
    await expect(item(page, "Is there Wi-Fi?")).not.toHaveAttribute("open")
    await expect(open(page)).toHaveCount(1)
  })

  test("a script that opens one closes the other", async ({ page }) => {
    await item(page, "Can I take calls?").evaluate((details) => {
      details.open = true
    })
    await expect(item(page, "Can I book a seat?")).not.toHaveAttribute("open")
    await expect(open(page)).toHaveCount(1)
  })
})

test.describe("a chevron at the start", () => {
  const rotation = (details) =>
    details
      .locator("[data-slot=collapsible-indicator]")
      .evaluate((icon) => getComputedStyle(icon).rotate)

  test("It points along the line while shut, down while open, and the other way in RTL", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/collapsible")
    const details = page.locator("#example-4 details.lc-collapsible")
    const summary = details.locator("summary")
    const [chevron, title] = await Promise.all([
      summary.locator("[data-slot=collapsible-indicator]").boundingBox(),
      summary.locator("[data-slot=collapsible-title]").boundingBox(),
    ])
    expect(chevron.x).toBeLessThan(title.x)
    await expect.poll(() => rotation(details)).toBe("0deg")
    await summary.click()
    await expect(details).not.toHaveAttribute("open")
    await expect.poll(() => rotation(details)).toBe("-90deg")
    await page.evaluate(() => document.documentElement.setAttribute("dir", "rtl"))
    await expect.poll(() => rotation(details)).toBe("90deg")
  })
})
