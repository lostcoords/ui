import { COMPONENT_PAGES, expect, resolveColor, tab, test, visit } from "./support.js"

// Forced-colors mode (Windows High Contrast) drops fills and shadows and repaints colors from the
// system palette, so every state a fill alone marks needs an edge or a system color there.
test.describe("forced colors", () => {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "forced colors is emulated in Chromium only",
  )
  test.use({ viewport: { width: 1280, height: 900 } })

  const triggers = (page) =>
    page.locator("main [data-slot=select-trigger]").evaluateAll((triggers) =>
      triggers.map((trigger) => {
        const style = getComputedStyle(trigger)
        return {
          variant: trigger.dataset.variant,
          active: trigger.hasAttribute("data-active"),
          width: Number.parseFloat(style.borderTopWidth),
          color: style.borderTopColor,
        }
      }),
    )

  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" })
  })

  test("the page sees forced colors", async ({ page }) => {
    await visit(page, "components/button")
    expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true)
  })

  test("every select trigger keeps a visible edge", async ({ page }) => {
    await visit(page, "components/button")
    const all = await triggers(page)
    expect(all.length).toBeGreaterThan(0)
    for (const trigger of all) {
      expect(trigger.width, JSON.stringify(all)).toBeGreaterThan(0)
      expect(["rgba(0, 0, 0, 0)", "transparent"], JSON.stringify(all)).not.toContain(trigger.color)
    }
  })

  test("a picked filter trigger (data-active) takes a Highlight edge", async ({ page }) => {
    await visit(page, "components/button")
    const highlight = await resolveColor(page, "Highlight")
    const active = (await triggers(page)).filter((trigger) => trigger.active)
    expect(active.length).toBeGreaterThan(0)
    for (const trigger of active) expect(trigger.color, JSON.stringify(active)).toBe(highlight)
  })

  test("the keyboard focus ring is drawn in Highlight", async ({ page }) => {
    await visit(page, "components/button")
    const highlight = await resolveColor(page, "Highlight")
    const first = page.locator("main [data-slot=select-trigger]").first()
    await first.focus()
    await tab(page, { shift: true })
    await tab(page)
    await expect(first).toBeFocused()
    const ring = await first.evaluate((trigger) => {
      const style = getComputedStyle(trigger)
      return { style: style.outlineStyle, color: style.outlineColor }
    })
    expect(ring.style, JSON.stringify(ring)).not.toBe("none")
    expect(ring.color, JSON.stringify(ring)).toBe(highlight)
  })

  test("a round checkbox falls back to the system checkbox", async ({ page }) => {
    await visit(page, "components/checkbox")
    await expect(page.locator("main input.lc-checkbox--round").first()).toHaveCSS(
      "appearance",
      "auto",
    )
  })

  test("the selected segment draws a Highlight border", async ({ page }) => {
    await visit(page, "components/toggle_group")
    const highlight = await resolveColor(page, "Highlight")
    const segment = await page
      .locator(
        "main .lc-toggle-group--segmented [data-slot=toggle-group-item]:is([aria-checked=true],[aria-pressed=true],[aria-selected=true],:has(input:checked))",
      )
      .first()
      .evaluate((item) => {
        const style = getComputedStyle(item)
        return { width: Number.parseFloat(style.borderTopWidth), color: style.borderTopColor }
      })
    expect(segment.width, JSON.stringify(segment)).toBeGreaterThan(0)
    expect(segment.color, JSON.stringify(segment)).toBe(highlight)
  })
})

test.describe("forced colors", () => {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "forced colors is emulated in Chromium only",
  )
  test.use({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" })

  // Tests that fail today, each with the finding that owns the fix. A key is a test title, or a
  // page for the per-page boundary test. Delete the line when the finding is fixed.
  const KNOWN = {
    "a card keeps a border":
      "NEW: lc_card(padding: :none) adds border-0, so a flush card has no edge (ARCH-13's fix should cover it)",
    "components/alert": "ARCH-13: alerts have no forced-colors edge",
    "components/badge": "ARCH-13: badges have no forced-colors edge",
    "components/button": "ARCH-13: the glass icon button has no forced-colors edge",
    "components/card":
      "ARCH-13: an alert inside a card has no edge; NEW: the flush card (padding: :none) has none either",
    "components/description_list": "ARCH-13: the badge in a description has no forced-colors edge",
  }

  const knownTo = (key) => test.fixme(Boolean(KNOWN[key]), KNOWN[key])

  const forced = async (page, path) => {
    await page.emulateMedia({ forcedColors: "active" })
    await visit(page, path)
  }

  // Each match's four borders: true where the side has a width, a style and a colour.
  const edges = (page, selector) =>
    page.evaluate((selector) => {
      const clear = (color) => color === "transparent" || /^rgba\(.*, 0\)$/.test(color)
      return [...document.querySelectorAll(selector)]
        .filter((element) => element.checkVisibility({ visibilityProperty: true }))
        .map((element) => {
          const style = getComputedStyle(element)
          const side = (name) =>
            Number.parseFloat(style[`border${name}Width`]) > 0 &&
            style[`border${name}Style`] !== "none" &&
            !clear(style[`border${name}Color`])
          return {
            what: `${element.tagName.toLowerCase()}.${[...element.classList].filter((name) => name.startsWith("lc-")).join(".")} in ${element.closest("section[id]")?.id ?? "the page chrome"}`,
            classes: [...element.classList],
            top: side("Top"),
            right: side("Right"),
            bottom: side("Bottom"),
            left: side("Left"),
            color: style.borderTopColor,
          }
        })
    }, selector)

  test("the round checkbox shows the system checkbox", async ({ page }) => {
    knownTo("the round checkbox shows the system checkbox")
    await forced(page, "components/checkbox")
    // Checked and unchecked: the kit's own circle, fill and check mark all step aside.
    const round = await page.evaluate(() =>
      [...document.querySelectorAll("[data-example-preview] input.lc-checkbox--round")].map(
        (input) => ({
          checked: input.checked,
          appearance: getComputedStyle(input).appearance,
        }),
      ),
    )
    expect(round.some((input) => input.checked) && round.some((input) => !input.checked)).toBe(true)
    expect(round.filter((input) => input.appearance !== "auto")).toEqual([])
  })

  test("the selected segment has a visible edge", async ({ page }) => {
    knownTo("the selected segment has a visible edge")
    await forced(page, "components/toggle_group")
    // Every group on the page, whichever attribute marks its selected item: the selected segment
    // has a border on all four sides and no other segment has one.
    const current =
      ':is([aria-current]:not([aria-current="false"]), [aria-selected="true"], [aria-checked="true"], [aria-pressed="true"], :has(input:checked))'
    const item = "[data-example-preview] .lc-toggle-group--segmented [data-slot=toggle-group-item]"
    const selected = await edges(page, `${item}${current}`)
    const others = await edges(page, `${item}:not(${current})`)
    const boxed = (segment) => segment.top && segment.right && segment.bottom && segment.left
    expect(selected.length).toBeGreaterThan(0)
    expect(others.length).toBeGreaterThan(0)
    expect(selected.filter((segment) => !boxed(segment))).toEqual([])
    expect(others.filter((segment) => segment.top || segment.bottom)).toEqual([])
  })

  test("a card keeps a border", async ({ page }) => {
    knownTo("a card keeps a border")
    await forced(page, "components/card")
    const cards = await edges(page, "[data-example-preview] [data-slot=card]")
    expect(cards.length).toBeGreaterThan(0)
    expect(cards.filter((card) => !(card.top && card.right && card.bottom && card.left))).toEqual(
      [],
    )
  })

  test("hairlines become borders", async ({ page }) => {
    knownTo("hairlines become borders")
    await forced(page, "components/nav_list")
    // The hairline utilities draw with a box shadow, which forced colors drops. Each one becomes
    // a border on the side it names, on a host's element and where a component applies one.
    const sides = {
      "lc-nav-list--underline": ["bottom"],
      "lc-hairline": ["top", "right", "bottom", "left"],
      "lc-hairline-t": ["top"],
      "lc-hairline-b": ["bottom"],
      "lc-hairline-s": ["left"],
      "lc-hairline-e": ["right"],
    }
    const hairlines = await edges(
      page,
      Object.keys(sides)
        .map((name) => `.${name}`)
        .join(", "),
    )
    expect(hairlines.length).toBeGreaterThan(0)
    const missing = hairlines.filter((hairline) =>
      hairline.classes.some((name) => sides[name]?.some((side) => !hairline[side])),
    )
    expect(missing.map((hairline) => hairline.what)).toEqual([])
  })

  test("a disabled button reads as GrayText", async ({ page }) => {
    knownTo("a disabled button reads as GrayText")
    await forced(page, "components/button")
    const gray = await resolveColor(page, "GrayText")
    const disabled = await page.evaluate(() =>
      [...document.querySelectorAll("[data-example-preview] button:disabled")]
        .filter((button) => button.checkVisibility({ visibilityProperty: true }))
        .map((button) => ({
          what: `${button.dataset.slot}/${button.dataset.variant} "${button.textContent.trim().slice(0, 30)}"`,
          color: getComputedStyle(button).color,
        })),
    )
    expect(disabled.length).toBeGreaterThan(0)
    expect(disabled.filter((button) => button.color !== gray)).toEqual([])
  })

  // The surfaces a fill alone marks: forced colors drops the fill, so each needs a border or an
  // outline to stay a shape. A surface counts when it is painted in normal colours (a background
  // colour, a background image or glass); a ghost button has nothing to lose. Halves of a split
  // button share their inner edge, so three sides are enough there.
  const surfaces =
    "[data-slot=badge], [data-slot=alert], [data-slot=card], [data-slot=button], [data-slot=icon-button], [data-slot=select-trigger], [data-slot=split-button-toggle], [data-slot=input], [data-slot=select], [data-slot=textarea], [data-slot=glass], .lc-glass"

  for (const path of COMPONENT_PAGES) {
    test(`${path}: every filled surface keeps a visible boundary in forced colors`, async ({
      page,
    }) => {
      knownTo(path)
      await visit(page, path)
      await page.evaluate((surfaces) => {
        const clear = (color) => color === "transparent" || /^rgba\(.*, 0\)$/.test(color)
        for (const surface of document.querySelectorAll(
          `[data-example-preview] :is(${surfaces})`,
        )) {
          const style = getComputedStyle(surface)
          surface.toggleAttribute(
            "data-filled",
            !clear(style.backgroundColor) ||
              style.backgroundImage !== "none" ||
              surface.matches("[data-slot=glass], .lc-glass"),
          )
        }
      }, surfaces)
      await page.emulateMedia({ forcedColors: "active" })
      await expect
        .poll(() => page.evaluate(() => matchMedia("(forced-colors: active)").matches))
        .toBe(true)
      const bare = await page.evaluate(() => {
        const clear = (color) => color === "transparent" || /^rgba\(.*, 0\)$/.test(color)
        return [...document.querySelectorAll("[data-filled]")]
          .filter((surface) => surface.checkVisibility({ visibilityProperty: true }))
          .filter((surface) => {
            const style = getComputedStyle(surface)
            const sides = ["Top", "Right", "Bottom", "Left"].filter(
              (side) =>
                Number.parseFloat(style[`border${side}Width`]) > 0 &&
                style[`border${side}Style`] !== "none" &&
                !clear(style[`border${side}Color`]),
            ).length
            const outline =
              style.outlineStyle !== "none" &&
              Number.parseFloat(style.outlineWidth) > 0 &&
              !clear(style.outlineColor)
            const joined = Boolean(surface.parentElement.closest("[data-slot=split-button]"))
            return !(outline || sides >= (joined ? 3 : 4))
          })
          .map(
            (surface) =>
              `${surface.dataset.slot ?? "glass"}${surface.dataset.variant ? `/${surface.dataset.variant}` : ""} "${(surface.getAttribute("aria-label") || surface.textContent).trim().replace(/\s+/g, " ").slice(0, 30)}" in ${surface.closest("section[id]")?.id ?? "the page"}`,
          )
      })
      expect(bare).toEqual([])
    })
  }
})
