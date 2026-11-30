import { expect, installColor, test, visit } from "./support.js"

test.describe("contrast floors", () => {
  // The floors hold for the default gray primary and for a mid-tone brand primary, the hardest case
  // for a ring or badge ink (a sky blue, as a host sets it per theme).
  const primaries = [
    { name: "default primary", light: null, dark: null },
    { name: "brand primary", light: "#2e6fd4", dark: "#4b92ea" },
  ]
  const surfaces = ["--background", "--muted"]

  // Measures in the page: colors resolved and composited on a canvas, WCAG contrast between them.
  const measure = (stage, { theme, primary, surface, kind }) => {
    const { paint, contrast, resolve } = window.lcColor
    const root = document.documentElement
    root.dataset.theme = theme
    root.removeAttribute("data-palette")
    root.removeAttribute("data-surface")
    if (primary) root.style.setProperty("--primary", primary)
    else root.style.removeProperty("--primary")
    stage.style.backgroundColor = `var(${surface})`
    for (const element of [stage, ...stage.querySelectorAll("*")])
      for (const animation of element.getAnimations()) animation.finish()
    const behind = paint("#fff", getComputedStyle(stage).backgroundColor)

    if (kind === "ring") {
      const results = []
      for (const control of stage.querySelectorAll("button:not(:disabled), input:not(:disabled)")) {
        control.focus()
        const css = getComputedStyle(control)
        results.push({
          control:
            control.getAttribute("aria-label") || control.textContent.trim() || control.tagName,
          visible: control.matches(":focus-visible"),
          width: Number.parseFloat(css.outlineWidth),
          offset: Number.parseFloat(css.outlineOffset),
          ratio: contrast(paint(behind, css.outlineColor), behind),
        })
        control.blur()
      }
      return results
    }
    if (kind === "field") {
      return [...stage.querySelectorAll("input")].map((input) => ({
        control: input.getAttribute("placeholder") || input.name,
        ratio: contrast(paint(behind, getComputedStyle(input).borderTopColor), behind),
      }))
    }
    if (kind === "segment") {
      const group = stage.querySelector(".lc-toggle-group")
      const track = paint(behind, getComputedStyle(group).backgroundColor)
      const edge = paint(track, resolve("var(--lc-toggle-edge)", group))
      const selected = group.querySelector("[aria-checked=true]")
      const indicator = CSS.supports("anchor-name: --a") && CSS.supports("anchor-scope: all")
      const shadow = getComputedStyle(
        indicator ? group : selected,
        indicator ? "::after" : null,
      ).boxShadow
      return [
        {
          control: "selected segment",
          ratio: contrast(edge, track),
          edged: shadow.includes("1px"),
        },
      ]
    }
    if (kind === "badge") {
      const badge = stage.querySelector("[data-slot=badge][data-tone=primary]")
      const css = getComputedStyle(badge)
      const fill = paint(behind, css.backgroundColor)
      return [{ control: "primary badge", ratio: contrast(paint(fill, css.color), fill) }]
    }
    return []
  }

  // Every way the first example of a page falls short of the floor, across themes, primaries and
  // surfaces, with how many controls were measured.
  const shortfalls = async (page, path, kind, floor) => {
    await visit(page, `components/${path}`)
    const stage = page.locator("#example-1 [data-example-preview]")
    await expect(stage).toBeVisible()
    // A key press puts the page in keyboard modality, so a scripted focus shows the ring.
    await page.keyboard.press("Shift")
    const failures = []
    let measured = 0
    let lowest = Number.POSITIVE_INFINITY
    for (const theme of ["light", "dark"]) {
      for (const { name, ...primary } of primaries) {
        for (const surface of surfaces) {
          const results = await stage.evaluate(measure, {
            theme,
            primary: primary[theme],
            surface,
            kind,
          })
          measured += results.length
          for (const result of results) {
            lowest = Math.min(lowest, result.ratio)
            const where = `${theme} ${name} on ${surface}: ${result.control}`
            if (result.ratio < floor) failures.push(`${where} ${result.ratio.toFixed(2)}:1`)
            if (kind === "ring" && !(result.visible && result.width >= 2 && result.offset >= 2))
              failures.push(`${where} ring ${result.width}px at ${result.offset}px`)
            if (kind === "segment" && !result.edged) failures.push(`${where} has no edge`)
          }
        }
      }
    }
    return { failures, measured, lowest }
  }

  const floors = [
    [
      "button",
      "ring",
      3,
      "The focus ring is 2px, 2px off the control and 3:1 against the page and a card",
    ],
    ["input", "ring", 3, "A focused field's ring is 3:1 against the page and a card"],
    ["input", "field", 3, "A field's edge is 3:1 against the page and a card"],
    ["toggle_group", "segment", 3, "The selected segment's edge is 3:1 against its track"],
    ["badge", "badge", 4.5, "Primary badge ink is 4.5:1 on its soft fill"],
  ]

  test.beforeEach(async ({ page }) => {
    await installColor(page)
  })

  for (const [path, kind, floor, sentence] of floors) {
    test(sentence, async ({ page }) => {
      const { failures, measured, lowest } = await shortfalls(page, path, kind, floor)
      expect(measured).toBeGreaterThan(0)
      expect(failures, `lowest ${lowest.toFixed(2)}:1`).toEqual([])
    })
  }
})
