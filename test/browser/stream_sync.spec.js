// engines: chromium: a stream source's connection state and its message (ENGINES=differing leaves it out of WebKit and Firefox)
import { expect, ready, test, visit } from "./support.js"

// helpers/stream_sync: a page whose Turbo Stream source lost its connection says so after 3 s, and
// refreshes once when it is back. The docs export has no cable server, so the spec adds a source
// and sets and removes its `connected` attribute as Action Cable's subscription does.
async function withSource(page) {
  await page.clock.install()
  await visit(page, "components/toast")
  await page.evaluate(() => {
    window.refreshes = []
    window.Turbo.session.refresh = (url) => window.refreshes.push(url)
    const source = document.createElement("turbo-cable-stream-source")
    source.id = "fixture-source"
    source.setAttribute("signed-stream-name", "x")
    source.setAttribute("connected", "")
    document.querySelector("main").append(source)
  })
  await ready(page)
  await page.clock.runFor(100)
}
const connect = (page, on) =>
  page.evaluate(
    (on) => document.querySelector("#fixture-source").toggleAttribute("connected", on),
    on,
  )
const refreshes = (page) => page.evaluate(() => window.refreshes.length)

test.describe("stream sync", () => {
  test("A source that stays disconnected flags the page, and its return refreshes once", async ({
    page,
  }) => {
    await withSource(page)
    await connect(page, false)
    await page.clock.runFor(2000)
    await expect(page.locator("html")).not.toHaveAttribute("data-lc-stream-disconnected")
    await page.clock.runFor(1500)
    await expect(page.locator("html")).toHaveAttribute("data-lc-stream-disconnected", "")
    expect(await refreshes(page)).toBe(0)

    await connect(page, true)
    await expect(page.locator("html")).not.toHaveAttribute("data-lc-stream-disconnected")
    await expect.poll(() => refreshes(page)).toBe(1)
  })

  test("A blip shorter than 3 s neither flags nor refreshes", async ({ page }) => {
    await withSource(page)
    await connect(page, false)
    await page.clock.runFor(1000)
    await connect(page, true)
    await page.clock.runFor(5000)
    expect(await refreshes(page)).toBe(0)
    await expect(page.locator("html")).not.toHaveAttribute("data-lc-stream-disconnected")
  })

  test("A focused field holds the refresh until it is left", async ({ page }) => {
    await withSource(page)
    await page.evaluate(() => {
      const input = document.createElement("input")
      input.id = "fixture-field"
      document.querySelector("main").append(input)
      input.focus()
    })
    await connect(page, false)
    await page.clock.runFor(3500)
    await connect(page, true)
    await page.clock.runFor(3000)
    expect(await refreshes(page)).toBe(0)
    await page.evaluate(() => document.querySelector("#fixture-field").blur())
    await page.clock.runFor(1500)
    await expect.poll(() => refreshes(page)).toBe(1)
  })
})
