import { COMPONENT_PAGES, expect, test, visit } from "./support.js"

test.describe("touch targets", () => {
  // Pages a known kit defect fails today, by the finding that owns the fix. Delete a line when its
  // finding is fixed.
  const KNOWN = {}

  // Buttons and icon buttons, link-buttons, toggles, and the choice rows: checkboxes, radios and
  // switches, which are hit anywhere on their label. A summary is a collapsible's button.
  const CONTROLS = [
    "button",
    "[role=button]",
    "summary",
    "a[data-slot=button]",
    "a[data-slot=icon-button]",
    "[data-slot=toggle]",
    "[data-slot=toggle-group-item]",
    "input[type=checkbox]",
    "input[type=radio]",
  ].join(", ")

  // Every control that misses WCAG 2.5.8 as the kit reads it: 44×44, or 24×24 with no other control
  // within 24px. A control is hit over its own box, its label's and its lc-target layer's, the
  // ::before that reaches past a small control on touch. Each comes back as
  // `tag[slot] "name" width×height`.
  const undersized = (page) =>
    page.evaluate((selector) => {
      const round = (n) => Math.round(n * 10) / 10
      const box = (element) => {
        const label = element.matches("input")
          ? (element.closest("label") ?? element.labels?.[0])
          : null
        const parts = [element, label].filter(Boolean)
        const boxes = parts.map((part) => part.getBoundingClientRect())
        for (const part of parts) {
          const layer = getComputedStyle(part, "::before")
          if (layer.content === "none" || layer.position !== "absolute") continue
          const own = part.getBoundingClientRect()
          const edges = getComputedStyle(part)
          boxes.push({
            left: own.left + parseFloat(edges.borderLeftWidth) + parseFloat(layer.left),
            top: own.top + parseFloat(edges.borderTopWidth) + parseFloat(layer.top),
            right: own.right - parseFloat(edges.borderRightWidth) - parseFloat(layer.right),
            bottom: own.bottom - parseFloat(edges.borderBottomWidth) - parseFloat(layer.bottom),
          })
        }
        const left = Math.min(...boxes.map((b) => b.left))
        const top = Math.min(...boxes.map((b) => b.top))
        const right = Math.max(...boxes.map((b) => b.right))
        const bottom = Math.max(...boxes.map((b) => b.bottom))
        return { left, top, right, bottom, width: right - left, height: bottom - top }
      }
      const controls = [...document.querySelectorAll("[data-example-preview]")]
        .flatMap((example) => [...example.querySelectorAll(selector)])
        .filter(
          (element) =>
            !element.matches(":disabled, [aria-disabled=true]") &&
            !element.closest("[inert]") &&
            element.checkVisibility({ visibilityProperty: true }),
        )
        .map((element) => ({ element, box: box(element) }))
        .filter(({ box }) => box.width > 0 && box.height > 0)
      const apart = (a, b) =>
        b.left >= a.right + 24 ||
        b.right <= a.left - 24 ||
        b.top >= a.bottom + 24 ||
        b.bottom <= a.top - 24
      return controls
        .filter(({ element, box }) => {
          if (box.width >= 43.99 && box.height >= 43.99) return false
          if (box.width < 23.99 || box.height < 23.99) return true
          return !controls.every(
            (other) =>
              other.element === element ||
              other.element.contains(element) ||
              element.contains(other.element) ||
              apart(box, other.box),
          )
        })
        .map(({ element, box }) => {
          const kind = element.dataset.slot ?? element.getAttribute("role") ?? element.type ?? ""
          const name = (
            element.getAttribute("aria-label") ?? (element.labels?.[0] ?? element).textContent
          )
            .trim()
            .replace(/\s+/g, " ")
            .slice(0, 30)
          return `${element.localName}[${kind}] "${name}" ${round(box.width)}×${round(box.height)}`
        })
    }, CONTROLS)

  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "reduce" })

  for (const path of COMPONENT_PAGES) {
    const known = KNOWN[path]
    test(`${path}: every control in an example is a 44px touch target`, async ({ page }) => {
      test.fixme(Boolean(known), known)
      await visit(page, path)
      expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true)
      expect(await undersized(page)).toEqual([])
    })
  }
})
