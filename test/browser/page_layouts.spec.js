import { expect, test, visit } from "./support.js"

for (const width of [320, 390, 1440]) {
  test(`page layouts keep a common header at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await visit(page, "components/foundations")
    const sample = page.locator("[data-example-preview] .lc-page--dashboard").first()
    await sample.waitFor({ state: "attached" })
    const measures = await sample.evaluate(async (node) => {
      const frame = node.cloneNode(true)
      document.body.replaceChildren(frame)
      frame.style.setProperty("--lc-font-brand", "monospace")
      frame.style.setProperty("--lc-font-expressive", "serif")
      frame.style.setProperty("--lc-font-functional", "sans-serif")
      await document.fonts.ready
      const [header, first, second] = frame.children
      const bounds = (element) => {
        const { left, right, top, width } = element.getBoundingClientRect()
        return { left, right, top, width }
      }
      return ["directory", "article", "settings", "dashboard"].map((layout) => {
        frame.className = layout === "directory" ? "lc-page" : `lc-page lc-page--${layout}`
        return {
          header: bounds(header),
          first: bounds(first),
          second: bounds(second),
          fonts: Array.from(
            frame.querySelectorAll(".lc-heading"),
            (el) => getComputedStyle(el).fontFamily,
          ),
          // Chromium includes the stable gutter in the root's clientWidth. The body fills
          // the space inside that gutter, so measure both widths on the body.
          available: document.body.clientWidth,
          scrollWidth: document.body.scrollWidth,
        }
      })
    })
    const [directory, article, settings, dashboard] = measures
    for (const result of measures) {
      for (const [edge, value] of Object.entries(directory.header)) {
        expect(result.header[edge]).toBeCloseTo(value, 1)
      }
      expect(result.scrollWidth).toBe(result.available)
      expect(result.fonts).toEqual(["monospace", "serif", "sans-serif", "sans-serif"])
    }
    expect(directory.header.width).toBeCloseTo(directory.first.width, 1)
    expect(settings.first.left).toBeCloseTo(directory.header.left, 1)
    expect(article.first.left + article.first.right).toBeCloseTo(article.available, 0)
    if (width === 1440) {
      expect(article.first.width).toBeLessThan(directory.header.width)
      expect(settings.first.width).toBeLessThan(directory.header.width)
      expect(dashboard.first.top).toBe(dashboard.second.top)
      expect(dashboard.second.right).toBeCloseTo(dashboard.header.right, 1)
      const panels = await page.locator(".lc-page").evaluate((frame) => {
        const [header, first, second] = frame.children
        second.remove()
        const single = first.getBoundingClientRect().width
        frame.dir = "rtl"
        const third = second.cloneNode(true)
        frame.append(second, third)
        const last = third.getBoundingClientRect()
        const three = { left: last.left, row: first.getBoundingClientRect().top === last.top }
        header.remove()
        third.remove()
        return {
          single,
          three,
          pair: first.getBoundingClientRect().top === second.getBoundingClientRect().top,
        }
      })
      expect(panels.single).toBeCloseTo(dashboard.header.width, 1)
      expect(panels.three.left).toBeCloseTo(dashboard.header.left, 1)
      expect(panels.three.row).toBe(true)
      expect(panels.pair).toBe(true)
    } else {
      expect(dashboard.first.top).toBeLessThan(dashboard.second.top)
    }
  })
}
