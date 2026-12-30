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
          selected: trigger.hasAttribute("data-selected"),
          width: Number.parseFloat(style.borderTopWidth),
          color: style.borderTopColor,
          fill: style.backgroundColor,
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

  test("the grouped picker search outlines the capsule in Highlight", async ({ page }) => {
    await visit(page, "components/emoji")
    await page.locator("[data-slot=picker-panel-trigger]").first().click()
    const group = page.locator("dialog[open] .lc-emoji-picker-search")
    const field = group.getByRole("searchbox")
    await expect(field).toBeFocused()
    await expect(field).toHaveCSS("outline-style", "none")
    await expect(group).toHaveCSS("outline-style", "solid")
    await expect(group).toHaveCSS("outline-color", await resolveColor(page, "Highlight"))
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

  test("a picked filter trigger (data-selected) is filled and edged in Highlight", async ({
    page,
  }) => {
    await visit(page, "components/button")
    const highlight = await resolveColor(page, "Highlight")
    const selected = (await triggers(page)).filter((trigger) => trigger.selected)
    expect(selected.length).toBeGreaterThan(0)
    for (const trigger of selected) {
      expect([trigger.color, trigger.fill], JSON.stringify(selected)).toEqual([
        highlight,
        highlight,
      ])
    }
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

  // A chosen item is filled Highlight. Tab often lands on it (a radio group's checked radio), so
  // its focus ring must still show: an outline in HighlightText inside the fill.
  const chosen = [
    ["components/toggle", "main [data-slot=toggle][aria-pressed=true]", (item) => item],
    [
      "components/checkbox",
      "main .lc-choice--chip:has(:checked)",
      (item) => item.getByRole("checkbox"),
    ],
    [
      "components/list_group",
      "main .lc-list-choice:has(input:checked)",
      (item) => item.locator("input"),
    ],
    [
      "components/pagination",
      "main [data-slot=pagination-link][aria-current=page]",
      (item) => item,
    ],
  ]
  for (const [path, selector, focusable] of chosen) {
    test(`${path}: a chosen item is filled Highlight and still shows its focus ring`, async ({
      page,
    }) => {
      await visit(page, path)
      const [highlight, highlightText] = [
        await resolveColor(page, "Highlight"),
        await resolveColor(page, "HighlightText"),
      ]
      const item = page.locator(selector).first()
      const look = () =>
        item.evaluate((element) => {
          const style = getComputedStyle(element)
          return {
            fill: style.backgroundColor,
            ring: style.outlineStyle === "none" ? "none" : style.outlineColor,
            width: Number.parseFloat(style.outlineWidth),
            text: [
              ...new Set(
                [element, ...element.querySelectorAll("*")]
                  .filter((part) =>
                    [...part.childNodes].some(
                      (node) => node.nodeType === 3 && node.textContent.trim(),
                    ),
                  )
                  .map((part) => getComputedStyle(part).color),
              ),
            ],
          }
        })
      expect((await look()).fill).toBe(highlight)
      expect((await look()).text, "its text is HighlightText").toEqual([highlightText])
      // A forced backplate behind HighlightText can hide the text even when the ink is correct.
      for (const label of await item.locator("[data-slot=choice-label]").all()) {
        await expect(label).toHaveCSS("forced-color-adjust", "none")
      }
      expect((await look()).ring).toBe("none")

      const target = focusable(item)
      await target.focus()
      await tab(page, { shift: true })
      await tab(page)
      await expect(target).toBeFocused()
      const focused = await look()
      expect(focused, JSON.stringify(focused)).toEqual({
        ...focused,
        fill: highlight,
        ring: highlightText,
      })
      expect(focused.width).toBeGreaterThan(0)
    })
  }
})

test.describe("forced colors", () => {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "forced colors is emulated in Chromium only",
  )
  test.use({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" })

  // Tests that fail today, each with the finding that owns the fix. A key is a test title, or a
  // page for the per-page boundary test. Delete the line when the finding is fixed.
  const KNOWN = {}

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

  test("the selected segment is filled Highlight", async ({ page }) => {
    knownTo("the selected segment is filled Highlight")
    await forced(page, "components/toggle_group")
    // Every group on the page, whichever attribute marks its selected item: the selected segment
    // is filled Highlight and no other segment is.
    const highlight = await resolveColor(page, "Highlight")
    const current =
      ':is([aria-current]:not([aria-current="false"]), [aria-selected="true"], [aria-checked="true"], [aria-pressed="true"], :has(input:checked))'
    const item = "[data-example-preview] .lc-toggle-group--segmented [data-slot=toggle-group-item]"
    const fills = (selector) =>
      page.evaluate(
        (selector) =>
          [...document.querySelectorAll(selector)]
            .filter((element) => element.checkVisibility({ visibilityProperty: true }))
            .map((element) => getComputedStyle(element).backgroundColor),
        selector,
      )
    const selected = await fills(`${item}${current}`)
    const others = await fills(`${item}:not(${current})`)
    expect(selected.length).toBeGreaterThan(0)
    expect(others.length).toBeGreaterThan(0)
    expect(selected.filter((fill) => fill !== highlight)).toEqual([])
    expect(others.filter((fill) => fill === highlight)).toEqual([])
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
