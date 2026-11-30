import { COMPONENT_PAGES, expect, test, visit } from "./support.js"

test.describe("right to left", () => {
  test.use({ reducedMotion: "reduce" })

  // Tests that fail today, each with the finding that owns the fix. A key is a test title, or a
  // page for the per-page overflow test. Delete the line when the finding is fixed.
  const KNOWN = {
    "the select chevron sits at the inline end":
      "ARCH-14: the chevron is a background image at a physical right, so in RTL it sits at the inline start (also FORMS-9)",
  }

  const knownTo = (key) => test.fixme(Boolean(KNOWN[key]), KNOWN[key])

  // <html dir="rtl"> from the first paint, as a right-to-left app serves it.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const set = () => {
        if (!document.documentElement) return false
        document.documentElement.dir = "rtl"
        return true
      }
      if (!set())
        new MutationObserver((_, observer) => set() && observer.disconnect()).observe(document, {
          childList: true,
        })
    })
  })

  // Every animation that can end has ended. settled() waits for all of them, and some never
  // end: a spinner, a skeleton, a scroll-driven fade, and in WebKit a transition on an element
  // that is not rendered (inside a closed collapsible), which stays pending.
  const atRest = (page) =>
    page.waitForFunction(() =>
      document.getAnimations().every((animation) => {
        const endless = animation.effect?.getComputedTiming().endTime === Number.POSITIVE_INFINITY
        const scrolled = animation.timeline && !(animation.timeline instanceof DocumentTimeline)
        const unseen = animation.effect?.target && !animation.effect.target.checkVisibility()
        return (
          endless || scrolled || unseen || !["running", "pending"].includes(animation.playState)
        )
      }),
    )

  // Left edges in document order: in right-to-left text each comes before (to the right of) the next.
  const runsRightToLeft = (lefts) =>
    lefts.every((left, index) => index === 0 || left < lefts[index - 1])

  test("a menu opens from the inline-end edge", async ({ page }) => {
    knownTo("a menu opens from the inline-end edge")
    await visit(page, "components/menu")
    const trigger = page.getByRole("button", { name: "Actions for Alex", exact: true }).first()
    await trigger.click()
    const panel = page.locator(`#${await trigger.getAttribute("aria-controls")}`)
    await expect(panel).toBeVisible()
    await atRest(page)
    const [from, menu] = [await trigger.boundingBox(), await panel.boundingBox()]
    // Inline end is the left in right-to-left text: the panel hangs from the trigger's left edge
    // and grows toward the right.
    expect(Math.abs(menu.x - from.x), JSON.stringify({ from, menu })).toBeLessThanOrEqual(1)
    expect(menu.x + menu.width, JSON.stringify({ from, menu })).toBeGreaterThan(from.x + from.width)
  })

  // The span of columns, in CSS pixels from the clip's left edge, where anything is painted that
  // differs from the clip's first pixel. Read from a screenshot, so it does not matter how the
  // kit draws it.
  const ink = async (page, clip) => {
    const png = await page.screenshot({ clip, caret: "hide" })
    return page.evaluate(
      async ([png, width]) => {
        const bytes = Uint8Array.from(atob(png), (character) => character.charCodeAt(0))
        const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }))
        const canvas = document.createElement("canvas")
        canvas.width = bitmap.width
        canvas.height = bitmap.height
        const context = canvas.getContext("2d")
        context.drawImage(bitmap, 0, 0)
        const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height)
        const differs = (index) =>
          [0, 1, 2].reduce((sum, c) => sum + Math.abs(data[index + c] - data[c]), 0) > 48
        const columns = []
        for (let x = 0; x < bitmap.width; x++)
          for (let y = 0; y < bitmap.height; y++)
            if (differs((y * bitmap.width + x) * 4)) {
              columns.push(x)
              break
            }
        const scale = bitmap.width / width
        return columns.length ? { from: columns[0] / scale, to: columns.at(-1) / scale } : null
      },
      [png.toString("base64"), clip.width],
    )
  }

  test("a toggle group's indicator sits under the checked item", async ({ page }) => {
    knownTo("a toggle group's indicator sits under the checked item")
    await visit(page, "components/toggle_group")
    await atRest(page)
    // The indicator is the track's ::after where anchor positioning exists; elsewhere the
    // checked item paints its own surface. Its box is read from its used insets. In a track
    // that scrolls sideways Chromium reports the far inset against the scrolled content, so
    // the indicator is in place when its left or its right inset matches the item's.
    const groups = await page.evaluate(() => {
      const current =
        ':is([aria-current]:not([aria-current="false"]), [aria-selected="true"], [aria-checked="true"], [aria-pressed="true"], :has(input:checked))'
      const slides = CSS.supports("(anchor-name: --a) and (anchor-scope: all)")
      const clear = (color) => color === "transparent" || /^rgba\(.*, 0\)$/.test(color)
      return [...document.querySelectorAll("[data-example-preview] .lc-toggle-group")].flatMap(
        (group) => {
          const item = group.querySelector(`.lc-toggle-group-item${current}`)
          if (!item) return []
          const track = group.getBoundingClientRect()
          const box = item.getBoundingClientRect()
          const checked = {
            left: box.left - track.left - group.clientLeft,
            right: track.right - box.right - group.clientLeft,
            top: box.top - track.top - group.clientTop,
            width: box.width,
            height: box.height,
          }
          if (!slides)
            return [
              {
                checked,
                indicator: clear(getComputedStyle(item).backgroundColor) ? null : checked,
              },
            ]
          const after = getComputedStyle(group, "::after")
          const indicator = Object.fromEntries(
            Object.keys(checked).map((side) => [side, Number.parseFloat(after[side])]),
          )
          return [{ checked, indicator }]
        },
      )
    })
    expect(groups.length).toBeGreaterThan(0)
    for (const { checked, indicator } of groups) {
      const told = JSON.stringify({ checked, indicator })
      const off = (side) => Math.abs((indicator?.[side] ?? Number.NaN) - checked[side])
      expect(Math.max(off("top"), off("width"), off("height")), told).toBeLessThanOrEqual(1)
      expect(Math.min(off("left"), off("right")), told).toBeLessThanOrEqual(1)
    }
  })

  test("the dock, pager arrows and breadcrumb separators mirror", async ({ page }) => {
    knownTo("the dock, pager arrows and breadcrumb separators mirror")
    const facts = {}

    await visit(page, "components/dock")
    await atRest(page)
    facts.dock = await page.evaluate(() => {
      const nav = document.querySelector("[data-example-preview] [data-slot=dock] nav")
      const box = (element) => {
        const { left, top, width, height } = element.getBoundingClientRect()
        return [left, top, width, height].map(Math.round)
      }
      return {
        links: [...nav.querySelectorAll("[data-slot=nav-link]")].map((link) => box(link)[0]),
        current: box(nav.querySelector("[aria-current=page]")),
        indicator: box(nav.querySelector("[data-slot=nav-indicator]")),
      }
    })

    // An icon is mirrored when its own x axis points left on screen.
    await visit(page, "components/pager")
    facts.pager = await page.evaluate(() => {
      const pager = document.querySelector("[data-example-preview] [data-slot=pager]")
      return {
        links: ["[rel=prev]", "[rel=next]"].map((link) =>
          Math.round(pager.querySelector(link).getBoundingClientRect().left),
        ),
        arrowsMirrored: [...pager.querySelectorAll("svg")].map((icon) => icon.getScreenCTM().a < 0),
      }
    })

    await visit(page, "components/breadcrumb")
    facts.breadcrumb = await page.evaluate(() => {
      const breadcrumb = document.querySelector("[data-example-preview] [data-slot=breadcrumb]")
      return {
        items: [...breadcrumb.querySelectorAll("[data-slot=breadcrumb-item]")].map((item) =>
          Math.round(item.getBoundingClientRect().left),
        ),
        separatorsMirrored: [...breadcrumb.querySelectorAll("svg")].map(
          (icon) => icon.getScreenCTM().a < 0,
        ),
      }
    })

    const told = JSON.stringify(facts)
    expect(facts.dock.links.length, told).toBeGreaterThan(1)
    expect(runsRightToLeft(facts.dock.links), told).toBe(true)
    expect(facts.dock.indicator, told).toEqual(facts.dock.current)
    expect(runsRightToLeft(facts.pager.links), told).toBe(true)
    expect(facts.pager.arrowsMirrored, told).toEqual([true, true])
    expect(facts.breadcrumb.items.length, told).toBeGreaterThan(1)
    expect(runsRightToLeft(facts.breadcrumb.items), told).toBe(true)
    expect(facts.breadcrumb.separatorsMirrored.length, told).toBeGreaterThan(0)
    expect(facts.breadcrumb.separatorsMirrored.every(Boolean), told).toBe(true)
  })

  test("the select chevron sits at the inline end", async ({ page }) => {
    knownTo("the select chevron sits at the inline end")
    await visit(page, "components/select")
    const select = page.locator("[data-example-preview] select[data-slot=select]").first()
    await select.scrollIntoViewIfNeeded()
    // The option text is made transparent, so what is painted inside the border is the chevron.
    // A band through the middle keeps the border and its corners out.
    const padding = await select.evaluate((element) => {
      element.style.color = "transparent"
      return Number.parseFloat(getComputedStyle(element).paddingInlineEnd)
    })
    const box = await select.boundingBox()
    const inset = 3
    const clip = {
      x: box.x + inset,
      y: box.y + box.height * 0.3,
      width: box.width - inset * 2,
      height: box.height * 0.4,
    }
    const chevron = await ink(page, clip)
    // Inline end is the left: the chevron lies inside the select's inline-end padding.
    const told = JSON.stringify({ chevron, padding, width: box.width })
    expect(chevron, "a chevron is painted").not.toBeNull()
    expect(chevron.to + inset, told).toBeLessThanOrEqual(padding)
  })

  test("roving focus: ArrowLeft moves to the next item in RTL", async ({ page }) => {
    knownTo("roving focus: ArrowLeft moves to the next item in RTL")
    await visit(page, "components/toggle_group")
    const items = page
      .locator("[data-example-preview] [role=radiogroup]")
      .first()
      .getByRole("radio")
    const index = await items.evaluateAll((radios) =>
      radios.findIndex((radio) => radio.getAttribute("aria-checked") === "true"),
    )
    expect(index).toBeGreaterThanOrEqual(0)
    expect(index).toBeLessThan((await items.count()) - 1)
    await items.nth(index).focus()
    await page.keyboard.press("ArrowLeft")
    await expect(items.nth(index + 1)).toBeFocused()
  })

  // What reaches past the page or past an example's panel. In right-to-left text overflow runs
  // to the left, where the document can scroll to it, or to the right, where nothing can.
  const overflow = (page) =>
    page.evaluate(() => {
      const root = document.documentElement
      const found = []
      if (root.scrollWidth > root.clientWidth)
        found.push(`the document is ${root.scrollWidth}px wide in a ${root.clientWidth}px viewport`)
      const clips = (element) => getComputedStyle(element).overflowX !== "visible"
      const reported = []
      for (const panel of document.querySelectorAll("[data-example-preview]")) {
        const edge = panel.getBoundingClientRect()
        for (const element of panel.querySelectorAll("*")) {
          if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
            continue
          const box = element.getBoundingClientRect()
          if (box.width === 0 || box.height === 0) continue
          if (box.right <= edge.right + 1 && box.left >= edge.left - 1) continue
          if (reported.some((other) => other.contains(element))) continue
          // Content inside a scroller or a clipping frame does not widen the page.
          let frame = element.parentElement
          while (frame && frame !== panel.parentElement && !clips(frame))
            frame = frame.parentElement
          if (frame && frame !== panel.parentElement) continue
          reported.push(element)
          found.push(
            `${element.tagName.toLowerCase()}${element.dataset.slot ? `[data-slot=${element.dataset.slot}]` : ""} in ${element.closest("section[id]")?.id ?? "the page"} spans ${Math.round(box.left)} to ${Math.round(box.right)}, its panel ${Math.round(edge.left)} to ${Math.round(edge.right)}`,
          )
        }
      }
      return found
    })

  for (const path of COMPONENT_PAGES) {
    test(`${path}: no example overflows the page horizontally in RTL`, async ({ page }) => {
      knownTo(path)
      await visit(page, path)
      await atRest(page)
      expect(await overflow(page)).toEqual([])
    })
  }
})
