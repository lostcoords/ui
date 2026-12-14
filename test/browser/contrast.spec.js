import { readFileSync } from "node:fs"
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
    // A field rests on its fill alone; the edge it shows on hover is --input.
    if (kind === "field") {
      return [...stage.querySelectorAll("input")].map((input) => ({
        control: input.getAttribute("placeholder") || input.name,
        // Resolved beside the field: a field can't hold the probe.
        ratio: contrast(paint(behind, resolve("var(--input)", input.parentElement)), behind),
      }))
    }
    // The chosen segment is marked by its fill and its primary ink, which must read on that fill.
    if (kind === "segment") {
      const group = stage.querySelector(".lc-toggle-group")
      const track = paint(behind, getComputedStyle(group).backgroundColor)
      const selected = group.querySelector(
        "[aria-checked=true], [aria-current]:not([aria-current=false])",
      )
      const indicator = CSS.supports("anchor-name: --a") && CSS.supports("anchor-scope: all")
      const fill = paint(
        track,
        getComputedStyle(indicator ? group : selected, indicator ? "::after" : null)
          .backgroundColor,
      )
      return [
        {
          control: "selected segment",
          ratio: contrast(paint(fill, getComputedStyle(selected).color), fill),
        },
      ]
    }
    // A nav list's current link is marked by its fill and its primary ink, as a segment is.
    if (kind === "nav") {
      const nav = stage.querySelector(".lc-nav-list")
      const current = nav.querySelector('[aria-current="page"]')
      const indicator = nav.querySelector('[data-slot="nav-list-indicator"]')
      const placed = getComputedStyle(indicator).display !== "none"
      const fill = paint(behind, getComputedStyle(placed ? indicator : current).backgroundColor)
      return [
        {
          control: "current link",
          ratio: contrast(paint(fill, getComputedStyle(current).color), fill),
        },
      ]
    }
    // The current page is marked by its fill, and its number must read on it.
    if (kind === "current") {
      const current = stage.querySelector(".lc-pagination [aria-current=page]")
      const css = getComputedStyle(current)
      const fill = paint(behind, css.backgroundColor)
      return [{ control: "current page", ratio: contrast(paint(fill, css.color), fill) }]
    }
    // An unchecked switch is found by its track, and its state read from its thumb on that track
    // (WCAG 1.4.11): each is 3:1 against what it sits on.
    if (kind === "switch") {
      const input = stage.querySelector(".lc-switch:not(:checked):not(:disabled)")
      const track = paint(behind, getComputedStyle(input).backgroundColor)
      // The thumb's colour as the input computes it, resolved beside it: an input holds no probe.
      const color = getComputedStyle(input).getPropertyValue("--_lc-switch-thumb")
      const thumb = paint(track, resolve(color, input.parentElement))
      return [
        { control: "unchecked track", ratio: contrast(track, behind) },
        { control: "unchecked thumb", ratio: contrast(thumb, track) },
      ]
    }
    if (kind === "badge") {
      const badge = stage.querySelector(".lc-badge--primary")
      const css = getComputedStyle(badge)
      const fill = paint(behind, css.backgroundColor)
      return [{ control: "primary badge", ratio: contrast(paint(fill, css.color), fill) }]
    }
    return []
  }

  // Every way an example of a page (the second, by default) falls short of the floor, across
  // themes, primaries and surfaces, with how many controls were measured.
  const shortfalls = async (page, path, kind, floor, example = 1) => {
    await visit(page, `components/${path}`)
    const stage = page.locator(`#example-${example} [data-example-preview]`)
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
    ["input", "field", 3, "A hovered field's edge is 3:1 against the page and a card"],
    ["toggle_group", "segment", 4.5, "The chosen segment's ink is 4.5:1 on its fill"],
    ["nav_list", "nav", 4.5, "A nav list's current link ink is 4.5:1 on its fill"],
    ["badge", "badge", 4.5, "Primary badge ink is 4.5:1 on its soft fill"],
    [
      "switch",
      "switch",
      3,
      "An unchecked switch's track is 3:1 on the page and a card, and its thumb 3:1 on the track",
      0,
    ],
    ["pagination", "current", 4.5, "The current page's number is 4.5:1 on its fill"],
  ]

  test.beforeEach(async ({ page }) => {
    await installColor(page)
  })

  test("badge icons and labels share their ink and clear 4.5:1 in both themes", async ({
    page,
  }) => {
    const catalog = (name) =>
      JSON.parse(readFileSync(new URL(`../../packages/ui/icons/${name}.json`, import.meta.url)))
    const colors = catalog("badge-colors")
    expect(Object.keys(catalog("brands")).filter((id) => !colors[id])).toEqual([])
    await visit(page, "components/badge")
    const badge = page.locator("#main .lc-badge--inline").filter({ hasText: "TypeScript" }).first()
    const failures = await badge.evaluate((element, palettes) => {
      const { paint, contrast } = window.lcColor
      const errors = []
      const original = element.style.cssText
      for (const [index, theme] of ["light", "dark"].entries()) {
        document.documentElement.dataset.theme = theme
        const css = getComputedStyle(element)
        const icon = getComputedStyle(element.querySelector("path"))
        const label = getComputedStyle(element.querySelector("[data-slot=badge-label]"))
        element.style.cssText = original
        if (
          paint(label.color) !== paint(palettes["brand-typescript"][index]) ||
          icon.fill !== label.color
        )
          errors.push(`TypeScript lost its ${theme} colour`)
        for (const [name, [light, dark, paper = ""]] of Object.entries(palettes)) {
          element.style.setProperty("--_lc-badge-light", light)
          element.style.setProperty("--_lc-badge-dark", dark)
          element.style.setProperty("--_lc-badge-paper", paper)
          const ratio = contrast(paint(css.backgroundColor), paint(label.color))
          if (ratio < 4.5) errors.push(`${name} ${theme} ${ratio.toFixed(2)}`)
        }
      }
      return errors
    }, colors)
    expect(failures).toEqual([])
  })

  for (const [path, kind, floor, sentence, example] of floors) {
    test(sentence, async ({ page }) => {
      const { failures, measured, lowest } = await shortfalls(page, path, kind, floor, example)
      expect(measured).toBeGreaterThan(0)
      expect(failures, `lowest ${lowest.toFixed(2)}:1`).toEqual([])
    })
  }
})
