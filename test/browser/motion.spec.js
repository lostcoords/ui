import { expect, near, settled, test, visit } from "./support.js"

test.describe("control motion", () => {
  const movingButton = (page) => page.locator("#example-7 [data-example-preview] button").first()

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/foundations")
  })

  test("Button movement uses the shared control timing and transitions translate", async ({
    page,
  }) => {
    const button = movingButton(page)
    await button.hover()
    const style = await button.evaluate((node) => {
      const { transitionProperty, transitionDuration } = getComputedStyle(node)
      return { transitionProperty, transitionDuration }
    })
    expect(style.transitionProperty).toContain("translate")
    expect(
      style.transitionDuration.split(", ").every((duration) => near(duration, 0.18, 0.0001)),
      style.transitionDuration,
    ).toBe(true)
  })

  test("Motion timing can be overridden on a container", async ({ page }) => {
    const button = movingButton(page)
    await button.hover()
    const duration = await button.evaluate((node) => {
      node.parentElement.style.setProperty("--lc-motion-control", "75ms")
      return getComputedStyle(node).transitionDuration
    })
    expect(
      duration.split(", ").every((value) => near(value, 0.075, 0.0001)),
      duration,
    ).toBe(true)
  })

  test.describe("with reduced motion", () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" })
    })

    test("Reduced motion removes button lift and shortens transitions", async ({ page }) => {
      const button = movingButton(page)
      await button.hover()
      await settled(page, "#main")
      const style = await button.evaluate((node) => {
        const { translate, transitionDuration } = getComputedStyle(node)
        return { translate, transitionDuration }
      })
      expect(style.translate).toBe("none")
      expect(Number.parseFloat(style.transitionDuration)).toBeLessThan(0.001)
    })

    test("Reduced motion removes press scaling", async ({ page }) => {
      const icon = page.getByRole("button", { name: "Add item", exact: true })
      await icon.hover()
      await page.mouse.down()
      await settled(page, "#main")
      const scale = await icon.evaluate((node) => getComputedStyle(node).scale)
      await page.mouse.up()
      expect(scale).toBe("none")
    })

    // A copy button's content rises into place as its state changes: not here.
    test("Reduced motion removes label and icon movement", async ({ page }) => {
      const style = await page
        .locator("#example-8 [data-slot='copy-content']")
        .first()
        .evaluate((node) => {
          node.dataset.lcCopySwap = "a"
          const { transform, animationName } = getComputedStyle(node)
          return { transform, animationName }
        })
      expect(style.transform).toBe("none")
      expect(style.animationName).toBe("none")
    })
  })

  for (const width of [390, 1440]) {
    test(`Motion examples fit at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      const widths = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
      expect(widths[0], JSON.stringify(widths)).toBeLessThanOrEqual(widths[1])
    })
  }
})

// Movement the library draws itself stops under prefers-reduced-motion, with or without the
// document reset in base.css: panels and dialogs fade in place and cards stay put on hover.
test.describe("reduced motion", () => {
  // A closed panel has no box, and without one its transform reads "none"; give it one to read its
  // pose, with no transition from the pose it was last read in.
  const pose = (page, selector, property = "transform") =>
    page
      .locator(selector)
      .first()
      .evaluate((node, name) => {
        const { display, transition } = node.style
        node.style.transition = "none"
        if (getComputedStyle(node).display === "none") node.style.display = "block"
        const value = getComputedStyle(node)[name]
        Object.assign(node.style, { display, transition })
        return value
      }, property)
  const reduce = (page) => page.emulateMedia({ reducedMotion: "reduce" })
  const card = (page) => page.locator("main [data-slot=card]:has(.lc-link--stretch)").first()
  const translate = (locator) => locator.evaluate((node) => getComputedStyle(node).translate)

  test("A closed menu waits in its exit pose", async ({ page }) => {
    await visit(page, "components/menu")
    expect(await pose(page, "main [data-slot=menu]:not(:popover-open)")).not.toBe("none")
  })

  test("Reduced motion leaves a closed menu in place", async ({ page }) => {
    await reduce(page)
    await visit(page, "components/menu")
    expect(await pose(page, "main [data-slot=menu]:not(:popover-open)")).toBe("none")
  })

  test("The menu still opens", async ({ page }) => {
    await reduce(page)
    await visit(page, "components/menu")
    await page.locator('main [data-lc-menu-target~="trigger"]').first().click()
    await expect(page.locator("main [data-slot=menu]:popover-open")).toBeVisible()
    await expect(page.locator("main [data-slot=menu]:popover-open")).toHaveCSS("opacity", "1")
  })

  test("Reduced motion leaves a closed dialog in place", async ({ page }) => {
    await reduce(page)
    await visit(page, "components/dialog")
    expect(await pose(page, "main dialog.lc-dialog:not([open])")).toBe("none")
  })

  test("A closed dialog waits in its exit pose otherwise", async ({ page }) => {
    await visit(page, "components/dialog")
    expect(await pose(page, "main dialog.lc-dialog:not([open])")).not.toBe("none")
  })

  test("A linked card lifts on hover", async ({ page }) => {
    await visit(page, "components/card")
    await card(page).hover()
    await expect.poll(() => translate(card(page))).not.toBe("none")
  })

  test("Reduced motion keeps a hovered card where it is", async ({ page }) => {
    await reduce(page)
    await visit(page, "components/card")
    await card(page).hover()
    await settled(page, "main")
    expect(await translate(card(page))).toBe("none")
  })
})
