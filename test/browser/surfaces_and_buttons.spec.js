import { expect, test, visit } from "./support.js"

const css = (locator, property) =>
  locator.evaluate((node, property) => getComputedStyle(node)[property], property)

test.describe("an interactive card", () => {
  test("fills, shadows and lifts under the pointer and while data-hovered", async ({ page }) => {
    await visit(page, "components/card")
    const cards = page.locator('[data-slot="card"].lc-card--interactive')
    const [plain, hovered] = [cards.first(), cards.and(page.locator("[data-hovered]"))]
    const [rest, flat] = [await css(plain, "backgroundColor"), await css(plain, "boxShadow")]

    await plain.scrollIntoViewIfNeeded()
    await plain.hover()
    await expect.poll(() => css(plain, "backgroundColor")).not.toBe(rest)
    await expect.poll(() => css(plain, "boxShadow")).not.toBe(flat)
    await expect.poll(() => css(plain, "translate")).not.toBe("none")

    // data-hovered does the same with no pointer, and its radius and end padding follow variables.
    await page.mouse.move(0, 0)
    await expect(hovered).toHaveCSS("border-radius", /^(?!0)/)
    await expect.poll(() => css(hovered, "boxShadow")).not.toBe(flat)
    expect(await css(hovered, "paddingRight")).not.toBe(await css(hovered, "paddingLeft"))
  })

  test("the pointer on its bottom edge keeps the lift", async ({ page }) => {
    await visit(page, "components/card")
    const card = page.locator('[data-slot="card"].lc-card--interactive').first()
    await card.scrollIntoViewIfNeeded()
    const box = await card.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height - 1)
    await expect.poll(() => css(card, "translate")).not.toBe("none")
    // The lift's transition ends, and two frames run: a card that dropped back would show it.
    await card.evaluate(async (node) => {
      await Promise.all(node.getAnimations().map((animation) => animation.finished))
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    expect(await css(card, "translate")).not.toBe("none")
  })
})

test.describe("buttons", () => {
  test("an elevated one has a shadow, and a ghost or outline one the page's fill", async ({
    page,
  }) => {
    await visit(page, "components/button")
    const back = page.getByRole("link", { name: "Back", exact: true })
    const search = page.getByRole("link", { name: "Search this area" })
    for (const control of [back, search]) {
      await control.scrollIntoViewIfNeeded()
      expect(await css(control, "boxShadow")).not.toBe("none")
    }
    const page_fill = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
    expect(await css(search, "backgroundColor")).toBe(page_fill)
  })

  test("stacked puts the icon over the label, and adaptive only in a narrow container", async ({
    page,
  }) => {
    await visit(page, "components/button")
    const stacked = page.locator(".lc-button--stacked").first()
    await stacked.scrollIntoViewIfNeeded()
    expect(await css(stacked, "flexDirection")).toBe("column")
    const adaptive = page.locator(".lc-button--adaptive").first()
    // The example's container is max-w-sm (24rem), under the @max-md breakpoint.
    expect(await css(adaptive, "flexDirection")).toBe("column")
    await adaptive.evaluate((node) => (node.closest(".\\@container").style.maxWidth = "60rem"))
    await expect.poll(() => css(adaptive, "flexDirection")).toBe("row")
  })

  test("--lc-button-padding and --lc-button-radius restyle a chip", async ({ page }) => {
    await visit(page, "components/button")
    const chip = page.getByRole("button", { name: "Ana pays Bruno" })
    await chip.scrollIntoViewIfNeeded()
    const [padding, radius] = await Promise.all([
      css(chip, "paddingLeft"),
      css(chip, "borderRadius"),
    ])
    const sm = await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)
    expect(Number.parseFloat(padding)).toBeLessThan(Number.parseFloat(sm) * 0.75)
    expect(Number.parseFloat(radius)).toBeLessThan(100)
  })

  test("a spinner keeps turning under the app's motion tiers, whatever the app's own reset says", async ({
    page,
  }) => {
    await visit(page, "components/spinner")
    for (const tier of ["reduced", "none"]) {
      await page.evaluate((tier) => {
        document.documentElement.dataset.motion = tier
        document.querySelector("#reset")?.remove()
        const style = document.createElement("style")
        style.id = "reset"
        // An app's own blanket reset, unlayered and important, as Shirabe's is.
        style.textContent = `:root[data-motion] *, :root[data-motion] *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; }`
        document.head.append(style)
      }, tier)
      const spinner = page.locator(".lc-spinner").first()
      await expect.poll(() => css(spinner, "animationDuration")).toBe("1s")
      expect(await css(spinner, "animationIterationCount")).toBe("infinite")
    }
  })
})

test.describe("a skeleton", () => {
  test("takes a height and a shape", async ({ page }) => {
    await visit(page, "components/skeleton")
    const circle = page.locator(".lc-skeleton--circle")
    const box = await circle.boundingBox()
    expect(box.width).toBe(box.height)
    expect(box.height).toBe(40)
    const pill = page.locator(".lc-skeleton--round")
    expect(Number.parseFloat(await css(pill, "borderTopLeftRadius"))).toBeGreaterThan(50)
    expect((await pill.boundingBox()).height).toBe(32)
    const tall = page.locator('.lc-skeleton[style*="* 14"]')
    expect((await tall.boundingBox()).height).toBe(56)
  })
})

test.describe("a select trigger as a title", () => {
  test("text: :subheading sets the subheading size", async ({ page }) => {
    await visit(page, "components/button")
    const title = page.locator(".lc-select-trigger--subheading")
    await title.scrollIntoViewIfNeeded()
    await expect(title).toHaveCSS("font-size", "18px")
  })
})

test.describe("glass in the top layer", () => {
  test("takes the theme's ink, not the browser's", async ({ page }) => {
    await visit(page, "components/popover")
    const ink = await page.evaluate(() => {
      const probe = document.createElement("div")
      probe.className = "lc-glass"
      probe.setAttribute("popover", "manual")
      document.body.append(probe)
      probe.showPopover()
      const found = [getComputedStyle(probe).color, getComputedStyle(document.body).color]
      probe.remove()
      return found
    })
    const foreground = await page.evaluate(() => {
      const probe = document.createElement("div")
      probe.style.color = "var(--foreground)"
      document.body.append(probe)
      const color = getComputedStyle(probe).color
      probe.remove()
      return color
    })
    expect(ink[0]).toBe(foreground)
  })
})

test.describe("a toggle group an app drives", () => {
  test("selection: :app leaves the arrows and clicks to the app", async ({ page }) => {
    await visit(page, "components/toggle_group")
    const group = page.getByRole("radiogroup", { name: "Side" })
    await group.scrollIntoViewIfNeeded()
    await expect(group).not.toHaveAttribute("data-controller", /./)
    const back = group.getByRole("radio", { name: "Back" })
    await back.click()
    await expect(back).toHaveAttribute("aria-checked", "false")
    await expect(group.getByRole("radio", { name: "Front" })).toHaveAttribute(
      "aria-checked",
      "true",
    )
  })

  test("--lc-toggle-group-inset runs a scrolling row to the edge", async ({ page }) => {
    await visit(page, "components/toggle_group")
    const row = page.getByRole("radiogroup", { name: "Filters" })
    await row.scrollIntoViewIfNeeded()
    const gutter = await page.evaluate(() => {
      const probe = document.createElement("div")
      probe.style.paddingLeft = "var(--spacing-gutter)"
      document.body.append(probe)
      const value = getComputedStyle(probe).paddingLeft
      probe.remove()
      return value
    })
    await expect(row).toHaveCSS("padding-left", gutter)
    await expect(row).toHaveCSS("scroll-padding-left", gutter)
  })
})

// A scroller or a mask clips painting to its box, so a focus ring outside a control needs room
// inside the clipping parent, or it loses edges. Every parent that clips (overflow other than
// visible, or a mask) is checked at a phone and a wide width: the ring each focusable child draws
// when focused must lie inside the parent's padding box. A row that scrolls sideways is checked at
// its two ends, where its children rest.
test.describe("focus rings inside clipping parents", () => {
  const clipped = (page) =>
    page.evaluate(() => {
      const found = []
      const selector =
        ":scope > a[href], :scope > button, :scope > label, :scope > li > a[href], :scope > ul > li > a[href], :scope > [role=tab], :scope > [role=radio]"
      const clips = (style) =>
        style.maskImage !== "none" || style.overflowX !== "visible" || style.overflowY !== "visible"
      for (const parent of document.querySelectorAll("main [data-example-preview] *")) {
        if (!parent.checkVisibility() || !clips(getComputedStyle(parent))) continue
        const room = parent.getBoundingClientRect()
        const edges = getComputedStyle(parent)
        const inner = {
          left: room.left + Number.parseFloat(edges.borderLeftWidth),
          right: room.right - Number.parseFloat(edges.borderRightWidth),
          top: room.top + Number.parseFloat(edges.borderTopWidth),
          bottom: room.bottom - Number.parseFloat(edges.borderBottomWidth),
        }
        const children = [...parent.querySelectorAll(selector)].filter(
          (child) => child.getBoundingClientRect().width > 0,
        )
        const row = parent.scrollWidth > parent.clientWidth
        for (const child of row ? [children[0], children.at(-1)] : children) {
          if (!child) continue
          if (row)
            parent.scrollTo({
              left: child === children[0] ? 0 : parent.scrollWidth,
              behavior: "instant",
            })
          const box = child.getBoundingClientRect()
          child.focus({ focusVisible: true, preventScroll: true })
          const ring = getComputedStyle(child)
          const width = ring.outlineStyle === "none" ? 0 : Number.parseFloat(ring.outlineWidth)
          const reach = Math.max(0, Number.parseFloat(ring.outlineOffset) + width)
          const sideways =
            box.left - reach < inner.left - 0.5 || box.right + reach > inner.right + 0.5
          const vertical =
            box.top - reach < inner.top - 0.5 || box.bottom + reach > inner.bottom + 0.5
          if (sideways || vertical) {
            found.push(
              `${String(parent.className).slice(0, 40)} > ${child.textContent.trim().slice(0, 20)} (its ring reaches ${reach}px)`,
            )
          }
          child.blur()
        }
      }
      return found
    })

  for (const path of ["toggle_group", "tabs", "nav_list", "combobox", "search"]) {
    for (const width of [390, 1200]) {
      test(`components/${path} at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await visit(page, `components/${path}`)
        expect(await clipped(page)).toEqual([])
      })
    }
  }
})
