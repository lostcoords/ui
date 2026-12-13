import { expect, test, visit } from "./support.js"

// Tabs inside the frame they swap (the nav list page's "Tabs inside the frame they swap"),
// measured frame by frame as LCUI-86 measured wariwari's: the new content must never be painted
// beside the old indicator or at the old scroll, and a tab bar that was in view must not move.

const STATS = "The stats."

// The page the Stats tab answers: the same page with its frame showing Stats, taller than the
// Overview it replaces.
async function answerStats(page) {
  const id = await page.locator("turbo-frame:has(a[href='?tab=stats'])").getAttribute("id")
  await page.route(/\?tab=stats/, async (route) => {
    const response = await route.fetch({ url: route.request().url().replace(/\?.*/, "") })
    const html = (await response.text()).replace(
      new RegExp(`(<turbo-frame[^>]*id="${id}"[^>]*>)([\\s\\S]*?)(</turbo-frame>)`),
      (_, open, body, close) =>
        open +
        body
          .replace(/ aria-current="page"/g, "")
          .replace(/ data-lc-nav-initial=""/g, "")
          .replace(/(<a[^>]*href="\?tab=stats")/, '$1 aria-current="page"')
          .replace("The overview.", `${STATS}${"<p>More stats.</p>".repeat(60)}`) +
        close,
    )
    await route.fulfill({ response, body: html })
  })
  return id
}

// A click on Stats, sampled for every frame until the new content is in and a few frames more.
// The click is the page's own (el.click()), so Playwright doesn't scroll the link into view first:
// a tab bar above the viewport is how a docked or sticky one is pressed.
async function tapStats(page, id) {
  const stats = page.locator(`#${id} a[href="?tab=stats"]`)
  await page.evaluate((id) => {
    const samples = (window.samples = [])
    const step = () => {
      const frame = document.getElementById(id)
      const nav = frame.querySelector("nav")
      const box = (element) => element.getBoundingClientRect()
      samples.push({
        y: scrollY,
        stats: frame.textContent.includes("The stats."),
        top: box(frame).top,
        indicator: box(nav.querySelector("[data-slot=nav-list-indicator]")).left,
        current: box(nav.querySelector("[aria-current=page]")).left,
      })
      if (samples.length < 90) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, id)
  await stats.evaluate((link) => link.click())
  await expect(page.locator(`#${id}`)).toContainText(STATS)
  await page.waitForFunction(() => window.samples.length >= 90)
  return page.evaluate(() => window.samples)
}

test.describe("a tab swap in a frame", () => {
  let id
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/nav_list")
    id = await answerStats(page)
  })

  test("the indicator is at its link in every frame, and in the new content's first", async ({
    page,
  }) => {
    await page.locator(`#${id}`).scrollIntoViewIfNeeded()
    const samples = await tapStats(page, id)
    const first = samples.find((sample) => sample.stats)
    expect(Math.abs(first.indicator - first.current), JSON.stringify(first)).toBeLessThan(1)
    // The old list's indicator is at its old link or the new one, never between.
    const before = samples.filter((sample) => !sample.stats)
    const [from, to] = [before[0].indicator, first.current]
    for (const sample of before)
      expect([from, to].some((left) => Math.abs(sample.indicator - left) < 1)).toBe(true)
  })

  test("a frame whose top is above the viewport has it at the sticky offset as the new content paints", async ({
    page,
  }) => {
    const top = await page
      .locator(`#${id}`)
      .evaluate((frame) => scrollY + frame.getBoundingClientRect().top)
    await page.evaluate((y) => scrollTo({ top: y + 300, behavior: "instant" }), top)
    const offset = await page.evaluate(
      () => Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0,
    )
    const samples = await tapStats(page, id)
    const first = samples.findIndex((sample) => sample.stats)
    for (const sample of samples.slice(first))
      expect(Math.abs(sample.top - offset), JSON.stringify(samples[first])).toBeLessThan(2)
  })

  test("a tab bar in view stays where it is", async ({ page }) => {
    await page.locator(`#${id}`).evaluate((frame) => {
      scrollTo({ top: scrollY + frame.getBoundingClientRect().top - 200, behavior: "instant" })
    })
    const y = await page.evaluate(() => scrollY)
    const samples = await tapStats(page, id)
    expect(samples.some((sample) => sample.stats)).toBe(true)
    for (const sample of samples) expect(sample.y).toBe(y)
  })

  // As on iOS: the tab already showing goes to the top of its section.
  test("pressing the current tab again brings its section to the sticky offset", async ({
    page,
  }) => {
    const top = await page
      .locator(`#${id}`)
      .evaluate((frame) => scrollY + frame.getBoundingClientRect().top)
    await page.evaluate((y) => scrollTo({ top: y + 300, behavior: "instant" }), top)
    await page.locator(`#${id} [aria-current=page]`).evaluate((link) => link.click())
    const offset = await page.evaluate(
      () => Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0,
    )
    await expect
      .poll(() =>
        page
          .locator(`#${id}`)
          .evaluate(
            (frame, offset) => Math.abs(frame.getBoundingClientRect().top - offset),
            offset,
          ),
      )
      .toBeLessThan(2)
  })
})
