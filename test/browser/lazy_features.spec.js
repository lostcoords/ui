// engines: chromium: which modules a page imports and when: no layout (ENGINES=differing leaves it out of WebKit and Firefox)
// `import "lostcoords/ui"` is a small core: a feature's helper loads only once its markup is on the
// page (helpers/features), on the first load, after a Turbo visit, from a stream or a frame, or from
// a script. While a helper is on its way, the first press or keystroke on its markup waits for it
// rather than being lost. The button page has no tooltip, hotkey, autosubmit form or in-view
// marker, so those helpers start there only once such markup arrives.
import { fieldComposition } from "./ime.js"
import { expect, ready, test, visit } from "./support.js"

// The kit helpers the page has fetched (or preloaded), by name.
const fetchedHelpers = (page) =>
  page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map(({ name }) => new URL(name).pathname.match(/\/assets\/helpers\/(\w+)-\w+\.js$/))
      .filter(Boolean)
      .map((match) => match[1]),
  )

// Holds back the named helper modules, as a slow network would, until release() is called.
async function holdBack(page, names) {
  let release
  const released = new Promise((resolve) => {
    release = resolve
  })
  const pattern = new RegExp(`/assets/helpers/(${names.join("|")})-\\w+\\.js$`)
  await page.route(pattern, async (route) => {
    await released
    await route.continue()
  })
  return release
}

const append = (page, html) =>
  page.evaluate(
    (html) =>
      window.Turbo.renderStreamMessage(
        `<turbo-stream action="append" target="lazy-target"><template>${html}</template></turbo-stream>`,
      ),
    html,
  )

const visitButtonPage = async (page) => {
  await visit(page, "components/button")
  await page.evaluate(() => {
    document
      .querySelector("main")
      .append(Object.assign(document.createElement("div"), { id: "lazy-target" }))
  })
}

test("a page fetches no helper for markup it doesn't have", async ({ page }) => {
  await visitButtonPage(page)

  const helpers = await fetchedHelpers(page)
  expect(helpers).toContain("features")
  for (const name of ["tooltip", "hotkeys", "autosubmit", "in_view", "tag_input"])
    expect(helpers, `${name} isn't on the page`).not.toContain(name)
})

test("a helper starts on the first load of a page with its markup", async ({ page }) => {
  await visit(page, "components/tooltip")
  await page.locator("main .lc-tooltip").first().hover()

  await expect(page.locator("main .lc-tooltip [popover]:popover-open").first()).toBeVisible()
})

test("a helper starts when a Turbo visit brings its markup", async ({ page }) => {
  await visitButtonPage(page)
  await page.evaluate(() => window.Turbo.visit("/components/tooltip"))
  await expect(page.locator("h1")).toHaveText("Tooltip")
  await ready(page)
  await page.locator("main .lc-tooltip").first().hover()

  await expect(page.locator("main .lc-tooltip [popover]:popover-open").first()).toBeVisible()
  expect(await fetchedHelpers(page)).toContain("tooltip")
})

test("a helper starts when a stream appends its markup", async ({ page }) => {
  await visitButtonPage(page)
  await append(page, '<p id="streamed" data-lc-in-view-watch>Seen</p>')
  await page.locator("#streamed").scrollIntoViewIfNeeded()

  await expect(page.locator("#streamed")).toHaveAttribute("data-lc-in-view", "")
})

test("a helper starts when a frame loads its markup", async ({ page }) => {
  await page.route("**/lazy-features-frame", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<html><body><turbo-frame id="loaded"><button type="button" id="framed" data-lc-hotkey="y">Framed</button></turbo-frame></body></html>',
    }),
  )
  await visitButtonPage(page)
  await page.evaluate(() => {
    window.pressed = []
    document.addEventListener("click", ({ target }) => window.pressed.push(target.id))
    const frame = document.createElement("turbo-frame")
    frame.id = "loaded"
    frame.src = "/lazy-features-frame"
    document.querySelector("main").append(frame)
  })
  await expect(page.locator("#framed")).toHaveAttribute("aria-keyshortcuts", "Y")
  await page.keyboard.press("y")

  await expect.poll(() => page.evaluate(() => window.pressed)).toEqual(["framed"])
})

test("a hotkey pressed while its helper is still on its way presses its button once it arrives @LCUI-155-hotkey", async ({
  page,
}) => {
  await visitButtonPage(page)
  const release = await holdBack(page, ["hotkeys"])
  await page.evaluate(() => {
    window.pressed = []
    document.addEventListener("click", ({ target }) => window.pressed.push(target.id))
  })
  await append(page, '<button type="button" id="hot" data-lc-hotkey="x">Hot</button>')
  await expect(page.locator("#hot")).toBeAttached()
  // A loader must not cancel a candidate key or later replay it as a shortcut.
  for (const flags of [{ isComposing: true }, { keyCode: 229 }]) {
    const delivered = await page.evaluate(
      (flags) =>
        document.body.dispatchEvent(
          new KeyboardEvent("keydown", { key: "x", bubbles: true, cancelable: true, ...flags }),
        ),
      flags,
    )
    expect(delivered).toBe(true)
  }
  await page.keyboard.press("x")
  expect(await page.evaluate(() => window.pressed)).toEqual([])

  release()
  await expect.poll(() => page.evaluate(() => window.pressed)).toEqual(["hot"])
  await expect(page.locator("#hot")).toHaveAttribute("aria-keyshortcuts", "X")
})

test("a lazy form sends only the committed text @LCUI-155-lazy", async ({ page, browserName }) => {
  await visitButtonPage(page)
  const release = await holdBack(page, ["autosubmit"])
  await page.evaluate(() => {
    window.sent = []
    document.addEventListener(
      "submit",
      (event) => {
        event.preventDefault()
        window.sent.push(new FormData(event.target).get("q"))
      },
      { capture: true },
    )
  })
  await append(
    page,
    '<form id="auto" action="/components/button" data-lc-autosubmit><input name="q" aria-label="Query"></form>',
  )
  const field = page.getByLabel("Query")
  await field.pressSequentially("ab")
  const ime = await fieldComposition(page, browserName, field)
  await ime.compose("じょ")
  await ime.commit("城")
  await expect(field).toHaveValue("ab城")
  release()
  await expect.poll(() => page.evaluate(() => window.sent)).toEqual(["ab城"])
})

test("a copy button a stream appends copies on its first click, whatever else is still loading", async ({
  page,
}) => {
  await visit(page, "components/copy_button")
  const copyButton = await page
    .locator("[data-example-preview] [data-slot=copy]")
    .first()
    .evaluate((root) => root.outerHTML)
  await page.evaluate(() => {
    document
      .querySelector("main")
      .append(Object.assign(document.createElement("div"), { id: "lazy-target" }))
    window.copied = []
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (text) => window.copied.push(text) },
    })
  })
  await holdBack(page, ["\\w+"])
  await append(page, `<div id="streamed-copy">${copyButton}</div>`)
  await page.locator("#streamed-copy button").first().click()

  await expect.poll(() => page.evaluate(() => window.copied.length)).toBe(1)
  await expect(page.locator("#streamed-copy [data-slot=copy]")).toHaveAttribute(
    "data-state",
    "copied",
  )
})

// A page that leaves while a helper is on its way cancels its import, and WebKit rejects it
// ("Importing a module script failed."): that is no failure to report, since the helper loads
// again when its markup next arrives.
test("leaving the page while a helper is on its way reports nothing", async ({ page }) => {
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  await visitButtonPage(page)
  await page.route(/\/assets\/helpers\/tooltip-\w+\.js$/, () => {})
  const requested = page.waitForRequest(/\/helpers\/tooltip-\w+\.js$/)
  await append(page, '<span class="lc-tooltip"><button type="button">Tip</button></span>')
  await requested
  await visit(page, "components/badge")
  await ready(page)

  expect(errors).toEqual([])
})

test("a helper that fails to load on a page that stays is reported, and loads when its markup comes back", async ({
  page,
}) => {
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  await visitButtonPage(page)
  await page.route(/\/assets\/helpers\/in_view-\w+\.js$/, (route) => route.abort())
  await append(page, '<p id="first" data-lc-in-view-watch>Seen</p>')
  await expect.poll(() => errors.length).toBe(1)

  await page.unrouteAll()
  await append(page, '<p id="again" data-lc-in-view-watch>Seen</p>')
  await page.locator("#again").scrollIntoViewIfNeeded()
  await expect(page.locator("#again")).toHaveAttribute("data-lc-in-view", "")
})
