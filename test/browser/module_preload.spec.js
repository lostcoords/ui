// engines: chromium: the head's modulepreload tags (ENGINES=differing leaves it out of WebKit and Firefox)
// A page asks for every module it loads at once (lc_module_preload_tags in <head>,
// lc_controller_preload_tags last in <body>), so no import waits on the module that names it. The
// browser learns of an import only once the module that names it has arrived, so a page asked for
// everything in one round trip when every module it fetched had its modulepreload link before the
// first module arrived. Modules are held back as on a slow network, so that moment is clear.
import { expect, ready, test, visit } from "./support.js"

const ROUND_TRIP = 400

// When each modulepreload link joined the document, by path.
const recordPreloads = (page) =>
  page.addInitScript(() => {
    window.preloadsAdded = {}
    new MutationObserver((records) => {
      for (const { addedNodes } of records) {
        for (const node of addedNodes) {
          if (node.rel === "modulepreload")
            window.preloadsAdded[new URL(node.href).pathname] ??= performance.now()
        }
      }
    }).observe(document, { childList: true, subtree: true })
  })

// Answers each request the pattern matches ROUND_TRIP ms late.
const slow = (page, pattern) =>
  page.route(pattern, (route) => {
    setTimeout(() => route.continue(), ROUND_TRIP)
  })

// The modules the page fetched, each with when it arrived and when its preload link was added.
const moduleFetches = (page) =>
  page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter(({ name }) => /^\/assets\/.+\.js$/.test(new URL(name).pathname))
      .map(({ name, responseEnd }) => {
        const path = new URL(name).pathname
        return { path, responseEnd, preloadAdded: window.preloadsAdded[path] }
      }),
  )

// The modules that had no preload link yet when the first module arrived.
const late = (fetches) => {
  const firstArrival = Math.min(...fetches.map(({ responseEnd }) => responseEnd))
  return fetches
    .filter(({ preloadAdded }) => !(preloadAdded < firstArrival))
    .map(({ path }) => path)
}

for (const path of ["", "components/dialog", "components/emoji", "fixtures/header"]) {
  test(`/${path} asks for every module in one round trip`, async ({ page }) => {
    await recordPreloads(page)
    await slow(page, "**/assets/**/*.js")
    await visit(page, path)
    const fetches = await moduleFetches(page)

    expect(fetches.length).toBeGreaterThan(15)
    expect(late(fetches)).toEqual([])
  })
}

// A MutationObserver on the document while the parser builds the page checks every node it adds:
// on a phone it cost 30 ms of script on a page of 60 emoji pickers. The body's list is read once,
// when the parser has finished, which is when it would have reached the list, last in <body>.
test("nothing observes the document while the page parses", async ({ page }) => {
  await page.addInitScript(() => {
    window.observedWhileParsing = []
    const observe = MutationObserver.prototype.observe
    MutationObserver.prototype.observe = function (target, options) {
      if (document.readyState === "loading")
        window.observedWhileParsing.push(`${target.nodeName} ${JSON.stringify(options)}`)
      return observe.call(this, target, options)
    }
  })
  await visit(page, "components/emoji")

  expect(await page.evaluate(() => window.observedWhileParsing)).toEqual([])
  // The body's list was read: it names the helper the pickers' markup needs. The picker's own
  // controller starts on first use, so its list waits for that.
  const links = (part) =>
    page.evaluate(
      (part) => document.querySelectorAll(`link[rel="modulepreload"][href*="${part}"]`).length,
      part,
    )
  expect(await links("lazy_controllers")).toBe(1)
  expect(await links("lc_emoji_picker")).toBe(0)
})

// lc_module_preload_tags after: :first_paint renders its list with data-lc-preload-after: each page
// is served with one, for a module nothing else on it preloads.
test("a list for after the first paint is asked for once the page has painted, and after a visit", async ({
  page,
}) => {
  const lists = {
    "/components/tabs": "controllers/lc_emoji_picker_controller",
    "/components/dialog": "lostcoords/ui/helpers/crop",
  }
  await recordPreloads(page)
  await page.route(
    (url) => url.pathname.replace(/\.html$/, "") in lists,
    async (route) => {
      const response = await route.fetch()
      const body = await response.text()
      const importmap = body.match(/<script[^>]*type="importmap"[^>]*>([\s\S]*?)<\/script>/)[1]
      const path = new URL(route.request().url()).pathname.replace(/\.html$/, "")
      const href = JSON.parse(importmap).imports[lists[path]]
      const list = `<template data-lc-preload-modules="${href}" data-lc-preload-after="first-paint"></template>`
      await route.fulfill({ response, body: body.replace("</body>", `${list}</body>`) })
    },
  )
  await visit(page, "components/tabs")
  const added = await page.evaluate(() => {
    const path = Object.keys(window.preloadsAdded).find((path) => path.includes("emoji_picker"))
    const paint = performance.getEntriesByName("first-contentful-paint")[0].startTime
    return { path, afterPaint: window.preloadsAdded[path] >= paint }
  })
  expect(added).toEqual({ path: expect.stringContaining("lc_emoji_picker"), afterPaint: true })

  await page.locator('a[href="/components/dialog"]').first().click()
  await expect(page.locator("h1")).toHaveText("Dialog")
  await ready(page)
  await expect(page.locator('link[rel="modulepreload"][href*="/helpers/crop-"]')).toHaveCount(1)
})

test("the modules wait for the stylesheet, so the first paint doesn't share the network with them", async ({
  page,
}) => {
  await slow(page, "**/assets/tailwind-*.css")
  await visit(page, "components/dialog")
  const { stylesheetArrived, firstModuleStart } = await page.evaluate(() => {
    const entries = performance.getEntriesByType("resource")
    const scripts = entries.filter(({ name }) => /\/assets\/.+\.js$/.test(name))
    return {
      stylesheetArrived: entries.find(({ name }) => /\/assets\/tailwind-\w+\.css$/.test(name))
        .responseStart,
      firstModuleStart: Math.min(...scripts.map(({ startTime }) => startTime)),
    }
  })

  expect(firstModuleStart).toBeGreaterThanOrEqual(stylesheetArrived)
})

test("a Turbo visit asks for the next page's controllers and their imports in one round trip, and keeps the page", async ({
  page,
}) => {
  await recordPreloads(page)
  await visit(page, "components/tabs")
  await slow(page, "**/assets/**/*.js")
  await page.evaluate(() => {
    window.keptAcrossVisit = true
    performance.clearResourceTimings()
  })

  await page.locator('a[href="/components/dialog"]').first().click()
  await expect(page.locator("h1")).toHaveText("Dialog")
  await ready(page)
  const fetches = await moduleFetches(page)

  expect(await page.evaluate(() => window.keptAcrossVisit)).toBe(true)
  expect(fetches.map(({ path }) => path)).toContainEqual(
    expect.stringMatching(/\/lc_sheet_controller-\w+\.js$/),
  )
  expect(late(fetches)).toEqual([])
})
