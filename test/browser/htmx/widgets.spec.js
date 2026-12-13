import { chunks, expect, test, visit } from "./support.js"

// What the htmx host does that Turbo's doesn't: it loads each controller and helper by its selector, and a swap
// sets the scroll. The widgets' behaviour is in the case files' interactions (test/browser/cases.spec.js), run
// under both hosts.

// A page asks for the code of what it shows and no more: the bundle is split into a chunk for each
// controller and helper, which the selector of each loads.
test.describe("loading by selector", () => {
  test("a page with tabs loads the tabs controller, and none for a combobox it doesn't have", async ({
    page,
  }) => {
    const asked = chunks(page)
    await visit(page, "tabs")
    expect(asked).toContain("lc_tabs_controller")
    expect(asked).not.toContain("lc_combobox_controller")
    expect(asked).not.toContain("dialog_openers")
  })

  test("a page with no component of its own loads only the layout's", async ({ page }) => {
    const asked = chunks(page)
    await visit(page, "badge")
    // The toast region every page of the site carries.
    expect([...asked].filter((name) => name.endsWith("_controller"))).toEqual([
      "lc_toast_region_controller",
    ])
  })

  test("a controller that arrives in a swap loads then", async ({ page }) => {
    await visit(page, "badge")
    const asked = chunks(page)
    await page.evaluate(() => {
      const section = document.createElement("section")
      section.innerHTML = `<div data-controller="lc-toggle"></div>`
      document.querySelector("main").append(section)
    })
    await expect.poll(() => [...asked]).toContain("lc_toggle_controller")
  })
})

// LCUI-86: a link of a nav list that swaps a region sets the page's scroll with the new content,
// as the Turbo host does (htmx:after:swap is before the paint, as lc:arrive of a frame is there).
test.describe("a tab swap", () => {
  const area = "#tab-area"

  // Samples every frame until the swap is in and a few frames more.
  async function tapStats(page) {
    await page.evaluate(() => {
      const samples = (window.samples = [])
      const step = () => {
        const area = document.querySelector("#tab-area")
        samples.push({
          y: scrollY,
          stats: area.textContent.includes("The stats."),
          top: area.getBoundingClientRect().top,
        })
        if (samples.length < 90) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    })
    await page.locator(`${area} a`, { hasText: "Stats" }).evaluate((link) => link.click())
    await expect(page.locator(area)).toContainText("The stats.")
    await page.waitForFunction(() => window.samples.length >= 90)
    return page.evaluate(() => window.samples)
  }

  test.beforeEach(async ({ page }) => {
    await visit(page, "tabswap")
  })

  test("a page scrolled below the area's top has it at the top as the new content paints", async ({
    page,
  }) => {
    await page.evaluate(() => {
      scrollTo({ top: document.querySelector("#tab-area").offsetTop + 300, behavior: "instant" })
    })
    const samples = await tapStats(page)
    const first = samples.findIndex((sample) => sample.stats)
    expect(first).toBeGreaterThan(-1)
    for (const sample of samples.slice(first))
      expect(Math.abs(sample.top), JSON.stringify(samples[first])).toBeLessThan(2)
  })

  test("a tab bar in view stays where it is", async ({ page }) => {
    await page.evaluate(() => {
      scrollTo({ top: document.querySelector("#tab-area").offsetTop - 200, behavior: "instant" })
    })
    const y = await page.evaluate(() => scrollY)
    const samples = await tapStats(page)
    expect(samples.some((sample) => sample.stats)).toBe(true)
    for (const sample of samples) expect(sample.y).toBe(y)
  })
})
