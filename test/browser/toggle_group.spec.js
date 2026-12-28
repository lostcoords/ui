import { expect, test, visit } from "./support.js"

test.describe("toggle group selection", () => {
  const selected = (page) =>
    page
      .locator('main section[id^="example-"]')
      .first()
      .locator('[data-slot="toggle-group-item"][aria-checked="true"]')
  const item = (page, text) =>
    page.locator('label[data-slot="toggle-group-item"]', { hasText: text })
  const checkedBilling = (page) => page.locator('input[name="billing"]:checked')
  const surface = (option) =>
    option.evaluate((node) => [
      getComputedStyle(node).backgroundColor,
      getComputedStyle(node, "::after").backgroundColor,
    ])

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/toggle_group")
  })

  // A group built with nothing selected stays that way; its first option is the Tab stop. The value
  // set from outside moves the selection without a change event.
  test("a group with no value selects nothing, and follows a value set from outside", async ({
    page,
  }) => {
    await page.evaluate(() => {
      const group = document.querySelector("[data-controller~=lc-selection]").cloneNode(true)
      group.id = "unselected"
      group.removeAttribute("data-lc-selection-value-value")
      for (const option of group.querySelectorAll("[role=radio]"))
        option.setAttribute("aria-checked", "false")
      window.selectionChanges = 0
      group.addEventListener("lc-selection:change", () => window.selectionChanges++)
      document.querySelector("main").append(group)
    })
    const options = page.locator("#unselected [role=radio]")
    await expect(options.first()).toHaveAttribute("tabindex", "0")
    await expect(page.locator("#unselected [aria-checked=true]")).toHaveCount(0)
    await page.evaluate(() => {
      const group = document.querySelector("#unselected")
      group.dataset.lcSelectionValueValue = group.querySelectorAll("[role=radio]")[1].dataset.value
    })
    await expect(options.nth(1)).toHaveAttribute("aria-checked", "true")
    await expect(options.nth(1)).toHaveAttribute("tabindex", "0")
    expect(await page.evaluate(() => window.selectionChanges)).toBe(0)
  })

  // With nothing chosen there is no fill.
  test("a group's fill appears with its first choice", async ({ page }) => {
    await page.evaluate(() => {
      const group = document.querySelector("[data-controller~=lc-selection]").cloneNode(true)
      group.id = "unselected"
      group.removeAttribute("data-lc-selection-value-value")
      group.removeAttribute("data-lc-selected")
      for (const option of group.querySelectorAll("[role=radio]"))
        option.setAttribute("aria-checked", "false")
      document.querySelector("main").append(group)
    })
    const group = page.locator("#unselected")
    const choice = group.locator("[role=radio]").nth(1)
    const before = await surface(choice)
    await expect(group).not.toHaveAttribute("data-lc-selected")
    await choice.click()
    await expect(group).toHaveAttribute("data-lc-selected", "")
    await expect.poll(() => surface(choice)).not.toEqual(before)
  })

  test("Keyboard selection moves the selected option", async ({ page }) => {
    await selected(page).focus()
    await page.keyboard.press("ArrowRight")
    await expect(selected(page)).toHaveAttribute("data-value", "year")
  })

  test("A toggle group keeps exactly one selected option", async ({ page }) => {
    await selected(page).focus()
    await page.keyboard.press("ArrowRight")
    await expect(selected(page)).toHaveAttribute("data-value", "year")
    await expect(selected(page)).toHaveCount(1)
  })

  test("A named toggle group submits the checked radio", async ({ page }) => {
    await item(page, "Annual").click()
    await expect(checkedBilling(page)).toHaveValue("annual")
  })

  test("A native radio item shows its checked state", async ({ page }) => {
    await item(page, "Annual").click()
    await expect(checkedBilling(page)).toHaveValue("annual")
    await expect
      .poll(() => surface(item(page, "Annual")))
      .not.toEqual(await surface(item(page, "Monthly")))
  })

  test("the selected segment keeps its custom fill and shadow with either motion setting", async ({
    page,
  }) => {
    await page.addStyleTag({
      content: ":root { --lc-toggle-selected-bg: #ffefdb; --lc-toggle-selected-shadow: none }",
    })
    for (const [motion, choice] of [
      ["reduce", "Annual"],
      ["no-preference", "Monthly"],
    ]) {
      await page.emulateMedia({ reducedMotion: motion })
      const option = item(page, choice)
      await option.click()
      const paint = await option.evaluate((node) =>
        [getComputedStyle(node), getComputedStyle(node, "::after")].map((style) => [
          style.backgroundColor,
          style.boxShadow,
        ]),
      )
      expect(paint.sort()).toEqual([
        ["rgb(255, 239, 219)", "none"],
        ["rgba(0, 0, 0, 0)", "none"],
      ])
    }
  })

  test("the segmented indicator travels between differently sized native choices @LCUI-160-travel", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" })
    const animated = await page.evaluate(
      () =>
        CSS.supports("anchor-name: --a") &&
        CSS.supports("anchor-scope: all") &&
        CSS.supports("transition-behavior: allow-discrete"),
    )
    const annual = item(page, "Annual")
    if (!animated) {
      const [before] = await surface(annual)
      await annual.click()
      expect((await surface(annual))[0]).not.toBe(before)
      return
    }

    for (const choice of [annual, item(page, "Monthly")]) {
      await choice.evaluate(async (option) => {
        const track = option.parentElement
        const position = () => {
          const current = track.querySelector("label:has(:checked)")
          const style = getComputedStyle(current, "::after")
          const origin =
            style.position === "fixed"
              ? track.getBoundingClientRect().left + track.clientLeft
              : current.getBoundingClientRect().left + current.clientLeft
          return {
            left: origin + Number.parseFloat(style.left),
            width: Number.parseFloat(style.width),
          }
        }
        position()
        await Promise.all(
          track.getAnimations({ subtree: true }).map((animation) => animation.finished),
        )
        const start = position()
        const destinationWidth = option.getBoundingClientRect().width
        track.addEventListener(
          "change",
          () => {
            position()
            const animations = track.getAnimations({ subtree: true })
            for (const animation of animations) {
              animation.pause()
              animation.currentTime = animation.effect.getComputedTiming().duration / 2
            }
            const middle = position()
            for (const animation of animations) animation.finish()
            option.indicatorPositions = { start, middle, end: position(), destinationWidth }
          },
          { once: true },
        )
      })
      await choice.hover()
      await page.mouse.down()
      await expect
        .poll(() => choice.evaluate((option) => getComputedStyle(option).transform))
        .not.toBe("none")
      await page.mouse.up()
      const { start, middle, end, destinationWidth } = await choice.evaluate(
        (option) => option.indicatorPositions,
      )
      expect(start.width).not.toBeCloseTo(destinationWidth, 0)
      expect(end.width).toBeCloseTo(destinationWidth, 0)
      expect(middle.left).toBeGreaterThan(Math.min(start.left, end.left))
      expect(middle.left).toBeLessThan(Math.max(start.left, end.left))
      expect(middle.width).toBeGreaterThan(Math.min(start.width, end.width))
      expect(middle.width).toBeLessThan(Math.max(start.width, end.width))
    }
  })

  test("reduced motion and forced colors mark the chosen option without animating the indicator", async ({
    page,
  }) => {
    for (const [media, choice] of [
      [{ reducedMotion: "reduce" }, "Annual"],
      [{ reducedMotion: "no-preference", forcedColors: "active" }, "Monthly"],
    ]) {
      await page.emulateMedia(media)
      const option = item(page, choice)
      const [before] = await surface(option)
      await option.click()
      const [after, indicator] = await surface(option)
      expect(after).not.toBe(before)
      expect(indicator).toBe("rgba(0, 0, 0, 0)")
      expect(await option.evaluate((node) => getComputedStyle(node).animationName)).toBe("none")
    }
  })

  test("a reset during the slide leaves only the restored option filled", async ({ page }) => {
    const monthly = item(page, "Monthly")
    const annual = item(page, "Annual")
    const monthlyFill = await surface(monthly)
    const annualFill = await surface(annual)
    await annual.evaluate(async (option) => {
      const group = option.parentElement
      await Promise.all(
        group.getAnimations({ subtree: true }).map((animation) => animation.finished),
      )
      option.querySelector("input").checked = true
      getComputedStyle(option, "::after").width
      for (const animation of group.getAnimations({ subtree: true })) {
        animation.pause()
        animation.currentTime = animation.effect.getComputedTiming().duration / 2
      }
      option.closest("form").reset()
    })
    await expect(checkedBilling(page)).toHaveValue("monthly")
    expect(await surface(monthly)).toEqual(monthlyFill)
    expect(await surface(annual)).toEqual(annualFill)
  })

  test("a canceled reset keeps the chosen button and its Tab stop @LCUI-140-toggle", async ({
    page,
  }) => {
    const group = page.locator("[data-controller~=lc-selection]").first()
    await group.evaluate((group) => {
      const form = document.createElement("form")
      group.before(form)
      form.append(group)
    })
    const current = group.locator("[aria-checked=true]")
    const initial = await current.getAttribute("data-value")
    await group.locator("[aria-checked=false]").first().click()
    const chosen = await current.getAttribute("data-value")
    expect(chosen).not.toBe(initial)
    await group.evaluate((group) => {
      const form = group.closest("form")
      document.addEventListener("reset", (event) => event.preventDefault(), { once: true })
      form.reset()
    })
    await expect(current).toHaveAttribute("data-value", chosen)
    await expect(current).toHaveAttribute("tabindex", "0")
    await group.evaluate((group) => group.closest("form").reset())
    await expect(current).toHaveAttribute("data-value", initial)
    await expect(current).toHaveAttribute("tabindex", "0")
  })

  test("Native form reset restores the initial selection", async ({ page }) => {
    await item(page, "Annual").click()
    await expect(checkedBilling(page)).toHaveValue("annual")
    await page.getByRole("button", { name: "Reset", exact: true }).click()
    await expect(checkedBilling(page)).toHaveValue("monthly")
  })

  test("Disabled choices stay disabled", async ({ page }) => {
    await item(page, "Annual").click()
    await page.getByRole("button", { name: "Reset", exact: true }).click()
    await expect(checkedBilling(page)).toHaveValue("monthly")
    await expect(page.getByRole("radio", { name: "Custom", exact: true })).toBeDisabled()
  })
})

// One Tab stop, arrows wrap.
test.describe("toggle group keyboard", () => {
  test("Toggle group arrows wrap and keep one Tab stop", async ({ page }) => {
    await visit(page, "components/toggle_group")
    const options = page.locator('#example-0 [data-slot="toggle-group-item"]')
    await options.first().focus()
    await page.keyboard.press("ArrowLeft")
    await expect(options.last()).toHaveAttribute("aria-checked", "true")
    expect(
      await options.evaluateAll((nodes) => nodes.filter((node) => node.tabIndex === 0).length),
    ).toBe(1)
  })

  test("Arrow Down and Arrow Up choose as Arrow Right and Arrow Left do", async ({ page }) => {
    await visit(page, "components/toggle_group")
    const options = page.locator('#example-0 [data-slot="toggle-group-item"]')
    await options.first().focus()
    await page.keyboard.press("ArrowDown")
    await expect(options.nth(1)).toHaveAttribute("aria-checked", "true")
    await expect(options.nth(1)).toBeFocused()
    await page.keyboard.press("ArrowUp")
    await expect(options.first()).toHaveAttribute("aria-checked", "true")
  })
})

test.describe("a grid of choices", () => {
  const tops = (page) =>
    page
      .locator("#example-6 [data-slot=toggle-group-item]")
      .evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().top)))

  test("Two columns on a phone, one row from sm, the chosen one filled", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    await visit(page, "components/toggle_group")
    const [first, second, third, fourth] = await tops(page)
    expect(first).toBe(second)
    expect(third).toBeGreaterThan(first)
    expect(fourth).toBe(third)
    await expect(
      page.locator("#example-6").getByRole("radio", { name: "Unknown words" }),
    ).toBeChecked()

    await page.setViewportSize({ width: 1024, height: 800 })
    await expect.poll(async () => new Set(await tops(page)).size).toBe(1)
  })
})

test.describe("a pills group that scrolls only while narrow", () => {
  const group = (page) => page.locator("#split-between")

  // The fade is a mask, which clips painting to the group's box: a wrapped pill's outside focus
  // ring would lose its edges. So the mask is on only in the scrolling state.
  test("masks only while it scrolls, so a wrapped pill's ring is whole", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 })
    await visit(page, "components/toggle_group")
    const mask = () => group(page).evaluate((node) => getComputedStyle(node).maskImage)
    // Without scroll-driven animations the kit draws no fade at all.
    const fades = await page.evaluate(() => CSS.supports("animation-timeline: scroll(self inline)"))
    expect(await mask()).toBe("none")
    expect(await group(page).evaluate((node) => getComputedStyle(node).overflowX)).toBe("visible")

    await page.setViewportSize({ width: 390, height: 900 })
    if (fades) await expect.poll(mask).not.toBe("none")
    expect(await group(page).evaluate((node) => getComputedStyle(node).overflowX)).toBe("auto")
  })
})
