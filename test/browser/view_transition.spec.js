import { expect, ready, test, visit } from "./support.js"

// The docs layout carries lc_view_transition_meta_tag. The view transitions page has a heading
// named "theme-switcher" that links to the theme page, whose first switcher has the same name.
const FROM = "components/view_transition"

// Before any script of the page: every view transition Turbo starts, with the pseudo-elements it
// animates once ready ("::view-transition-new(theme-switcher)"), and the names on the page Turbo
// leaves as it starts rendering the next one.
async function watchTransitions(page) {
  await page.addInitScript(() => {
    window.transitions = []
    const start = Document.prototype.startViewTransition
    if (start) {
      Document.prototype.startViewTransition = function (...args) {
        const transition = start.apply(this, args)
        const record = { parts: null, skipped: false }
        window.transitions.push(record)
        transition.ready.then(
          () => {
            record.parts = document
              .getAnimations()
              .map((animation) => animation.effect?.pseudoElement)
              .filter(Boolean)
          },
          () => {
            record.skipped = true
          },
        )
        return transition
      }
    }
    addEventListener("turbo:before-render", () => {
      const named = [...document.querySelectorAll("[data-lc-transition-name]")].filter(
        (element) => element.style.viewTransitionName,
      )
      window.namedBeforeRender = named.map((element) => element.style.viewTransitionName)
      window.namedTextBeforeRender = named.map((element) => element.textContent.trim())
    })
  })
}

// A click from script, so the page stays where the test scrolled it.
const openTheme = async (page) => {
  await page.getByRole("link", { name: "Open the theme switcher" }).evaluate((link) => link.click())
  await page.waitForFunction(() => document.title.startsWith("Theme switcher"))
  await ready(page)
}

const supported = (page) => page.evaluate(() => "startViewTransition" in document)

// The one transition the visit ran, once it is ready.
const transition = async (page) => {
  await expect.poll(() => page.evaluate(() => window.transitions.at(-1)?.parts)).not.toBeNull()
  const transitions = await page.evaluate(() => window.transitions)
  expect(transitions).toHaveLength(1)
  return transitions[0].parts
}

test.describe("view transitions across Turbo visits", () => {
  test("A named element on screen moves into its namesake on the next page", async ({ page }) => {
    await watchTransitions(page)
    await visit(page, FROM)
    test.skip(!(await supported(page)), "no view transitions in this browser")
    await openTheme(page)
    expect(await transition(page)).toEqual(
      expect.arrayContaining([
        "::view-transition-old(theme-switcher)",
        "::view-transition-new(theme-switcher)",
      ]),
    )
  })

  test("Once the visit has finished, nothing is named", async ({ page }) => {
    await watchTransitions(page)
    await visit(page, FROM)
    test.skip(!(await supported(page)), "no view transitions in this browser")
    await openTheme(page)
    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.querySelectorAll("[data-lc-transition-name]")].map(
            (element) => element.style.viewTransitionName,
          ),
        ),
      )
      .toEqual([""])
  })

  test("Only the first of a name is named, and nothing off screen", async ({ page }) => {
    await watchTransitions(page)
    await visit(page, FROM)
    test.skip(!(await supported(page)), "no view transitions in this browser")
    await page.evaluate(() => {
      const heading = document.querySelector(
        'main [data-lc-transition-name="theme-switcher"]:not([data-lc-transition-pressed-only])',
      )
      const twin = document.createElement("p")
      twin.textContent = "A second element of the same name"
      twin.dataset.lcTransitionName = "theme-switcher"
      heading.after(twin)
      const far = document.createElement("p")
      far.textContent = "Far below"
      far.dataset.lcTransitionName = "far-below"
      far.style.marginBlockStart = "400vh"
      document.querySelector("main").append(far)
    })
    await openTheme(page)
    expect(await page.evaluate(() => window.namedBeforeRender)).toEqual(["theme-switcher"])
    const parts = await transition(page)
    expect(parts).toEqual(expect.arrayContaining(["::view-transition-new(theme-switcher)"]))
    expect(parts.filter((part) => part.includes("far-below"))).toEqual([])
  })

  // Turbo renders the new page at the old one's scroll position and scrolls it to the top just
  // after: the new page's element is judged where it will be.
  test("A visit from far down the page names the new page's element at its top", async ({
    page,
  }) => {
    await watchTransitions(page)
    await visit(page, FROM)
    test.skip(!(await supported(page)), "no view transitions in this browser")
    await page.evaluate(() => {
      const heading = document.querySelector(
        'main [data-lc-transition-name="theme-switcher"]:not([data-lc-transition-pressed-only])',
      )
      heading.style.cssText = "position: fixed; inset-block-start: 5rem; inset-inline-start: 1rem"
      // Out of the example that holds it, whose box clips and sits far above the viewport now.
      document.body.append(heading)
      const spacer = document.createElement("div")
      spacer.style.blockSize = "600vh"
      document.querySelector("main").append(spacer)
      scrollTo(0, document.documentElement.scrollHeight)
    })
    await openTheme(page)
    expect(await transition(page)).toEqual(
      expect.arrayContaining(["::view-transition-new(theme-switcher)"]),
    )
    expect(await page.evaluate(() => scrollY)).toBe(0)
  })

  test("A visit with nothing named runs no transition, even after a cached preview @LCUI-191-preview", async ({
    page,
  }) => {
    await watchTransitions(page)
    await visit(page, FROM)
    test.skip(!(await supported(page)), "no view transitions in this browser")
    await page.evaluate(() => {
      for (const element of document.querySelectorAll("[data-lc-transition-name]"))
        element.removeAttribute("data-lc-transition-name")
    })
    await openTheme(page)
    expect(await page.evaluate(() => window.transitions)).toEqual([])
    // The meta asks for transitions again on the page Turbo rendered, and on the one it cached.
    const meta = () =>
      page.evaluate(() => document.head.querySelector('meta[name="view-transition"]').content)
    expect(await meta()).toBe("same-origin")
    await page.goBack()
    await page.waitForFunction(() => document.title.startsWith("View transitions"))
    await expect(page.locator("html")).not.toHaveAttribute("aria-busy")
    expect(await meta()).toBe("same-origin")

    // Hold the response until Turbo shows the cached theme page. Neither render may fade it in.
    await page.evaluate(() => (window.transitions = []))
    const release = Promise.withResolvers()
    await page.route("**/components/theme", async (route) => {
      await release.promise
      await route.continue()
    })
    await openTheme(page)
    await expect(page.locator("html")).toHaveAttribute("data-turbo-preview", "")
    release.resolve()
    await expect(page.locator("html")).not.toHaveAttribute("data-turbo-preview")
    expect(await page.evaluate(() => window.transitions)).toEqual([])
    expect(await meta()).toBe("same-origin")
  })

  test("crossfade: true runs one on every visit, with nothing named", async ({ page }) => {
    await watchTransitions(page)
    await visit(page, FROM)
    test.skip(!(await supported(page)), "no view transitions in this browser")
    await page.evaluate(() => {
      for (const element of document.querySelectorAll("[data-lc-transition-name]"))
        element.removeAttribute("data-lc-transition-name")
      document.head.querySelector("meta[data-lc-view-transition]").dataset.lcViewTransition =
        "crossfade"
    })
    await openTheme(page)
    expect(await transition(page)).toEqual(expect.arrayContaining(["::view-transition-new(root)"]))
  })

  // sagyocafe's results panel: a card scrolled out of a panel would fly over the map beside it.
  test("An element cut off by a scroller that holds it is not named", async ({ page }) => {
    await watchTransitions(page)
    await visit(page, FROM)
    test.skip(!(await supported(page)), "no view transitions in this browser")
    await page.evaluate(() => {
      const heading = document.querySelector(
        'main [data-lc-transition-name="theme-switcher"]:not([data-lc-transition-pressed-only])',
      )
      const scroller = document.createElement("div")
      scroller.style.cssText = "overflow: auto; block-size: 0.75lh"
      heading.before(scroller)
      scroller.append(heading)
    })
    await openTheme(page)
    expect(await page.evaluate(() => window.namedBeforeRender)).toEqual([])
    expect(await page.evaluate(() => window.transitions)).toEqual([])
  })

  test("An element wholly inside its scroller is named", async ({ page }) => {
    await watchTransitions(page)
    await visit(page, FROM)
    test.skip(!(await supported(page)), "no view transitions in this browser")
    await page.evaluate(() => {
      const heading = document.querySelector(
        'main [data-lc-transition-name="theme-switcher"]:not([data-lc-transition-pressed-only])',
      )
      const scroller = document.createElement("div")
      scroller.style.cssText = "overflow: auto; block-size: 10rem"
      heading.before(scroller)
      scroller.append(heading)
    })
    await openTheme(page)
    expect(await page.evaluate(() => window.namedBeforeRender)).toEqual(["theme-switcher"])
  })

  // shirabe's results: of many named alike, only the one the reader pressed moves.
  test("Pressed-only elements are named only when pressed, and win their name", async ({
    page,
  }) => {
    await watchTransitions(page)
    await visit(page, FROM)
    test.skip(!(await supported(page)), "no view transitions in this browser")
    const link = page.getByRole("link", { name: "Choose dark on the theme page" })
    await link.scrollIntoViewIfNeeded()
    await expect(link).toHaveAttribute("data-lc-transition-pressed-only", "")
    await link.evaluate((link) => link.click())
    await page.waitForFunction(() => document.title.startsWith("Theme switcher"))
    await ready(page)
    expect(await page.evaluate(() => window.namedTextBeforeRender)).toEqual([
      "Choose dark on the theme page",
    ])
    expect(await transition(page)).toEqual(
      expect.arrayContaining(["::view-transition-old(theme-switcher)"]),
    )
  })

  test("Pressing another link leaves pressed-only elements unnamed", async ({ page }) => {
    await watchTransitions(page)
    await visit(page, FROM)
    test.skip(!(await supported(page)), "no view transitions in this browser")
    await openTheme(page)
    expect(await page.evaluate(() => window.namedTextBeforeRender)).toEqual(["Theme switcher"])
  })

  test("The app's own reduced motion (html[data-motion]) names nothing and runs none", async ({
    page,
  }) => {
    await watchTransitions(page)
    await visit(page, FROM)
    test.skip(!(await supported(page)), "no view transitions in this browser")
    await page.evaluate(() => {
      document.documentElement.dataset.motion = "reduced"
    })
    await openTheme(page)
    expect(await page.evaluate(() => window.transitions)).toEqual([])
    expect(await page.evaluate(() => window.namedBeforeRender)).toEqual([])
  })

  // sagyocafe's map: a permanent element the page keeps under every visit. The transition draws the
  // page from pictures, so a click through it reaches the root, not the element, unless the
  // element is marked live.
  test.describe("a live element", () => {
    const PROBE =
      '<div id="live-probe" data-lc-transition-live style="position: fixed; inset: 120px auto auto 120px; inline-size: 200px; block-size: 100px; background: teal"></div>'

    // What is under the point (160, 160) on each frame a view transition is running.
    async function setUp(page) {
      await page.addInitScript(() => {
        window.hits = []
        const sample = () => {
          if (document.documentElement.matches(":active-view-transition"))
            window.hits.push(document.elementFromPoint(160, 160)?.id || "html")
          requestAnimationFrame(sample)
        }
        requestAnimationFrame(sample)
      })
      await page.route("**/components/theme{,.html}", async (route) => {
        const response = await route.fetch()
        const body = (await response.text()).replace("</body>", `${PROBE}</body>`)
        await route.fulfill({ response, body })
      })
      await watchTransitions(page)
      await visit(page, FROM)
      await page.evaluate((probe) => document.body.insertAdjacentHTML("beforeend", probe), PROBE)
    }

    test("stays under the pointer while the transition runs", async ({ page }) => {
      await setUp(page)
      test.skip(!(await supported(page)), "no view transitions in this browser")
      await openTheme(page)
      await transition(page)
      await expect.poll(() => page.evaluate(() => window.hits.length)).toBeGreaterThan(0)
      expect(new Set(await page.evaluate(() => window.hits))).toEqual(new Set(["live-probe"]))
      await expect(page.locator("html")).not.toHaveAttribute("data-lc-transition-live")
    })

    test("is frozen under the transition's pictures without the marker", async ({ page }) => {
      await setUp(page)
      test.skip(!(await supported(page)), "no view transitions in this browser")
      await page.evaluate(() =>
        document.getElementById("live-probe").removeAttribute("data-lc-transition-live"),
      )
      await openTheme(page)
      await transition(page)
      await expect.poll(() => page.evaluate(() => window.hits.length)).toBeGreaterThan(0)
      expect(await page.evaluate(() => window.hits)).toContain("html")
    })

    test("a snap sheet over a permanent map stays visible while its content changes", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 760 })
      await watchTransitions(page)
      await visit(page, FROM)
      test.skip(!(await supported(page)), "no view transitions in this browser")

      const incoming = await page.evaluate(async (probe) => {
        document.body.insertAdjacentHTML("beforeend", probe)
        const map = document.getElementById("live-probe")
        map.dataset.turboPermanent = ""
        window.mapBeforeVisit = map
        const example = await fetch("/components/snap_sheet.html").then((response) =>
          response.text(),
        )
        const sheet = new DOMParser()
          .parseFromString(example, "text/html")
          .querySelector("#example-0-sheet")
        sheet.id = "places-sheet"
        sheet.dataset.snap = "half"
        document.body.append(sheet)
        const next = sheet.cloneNode(true)
        next.querySelector("h3").textContent = "Komorebi Coffee"
        return map.outerHTML + next.outerHTML
      }, PROBE)
      await ready(page)
      await page.route("**/components/theme{,.html}", async (route) => {
        const response = await route.fetch()
        const body = (await response.text()).replace("</body>", `${incoming}</body>`)
        await route.fulfill({ response, body })
      })

      const sheet = page.locator("#places-sheet")
      const top = Math.round((await sheet.boundingBox()).y)
      await page.evaluate(() => {
        document.head.querySelector("meta[data-lc-view-transition]").dataset.lcViewTransition =
          "crossfade"
        window.sheetFrames = []
        const sample = () => {
          if (document.documentElement.matches(":active-view-transition")) {
            const sheet = document.getElementById("places-sheet")
            const hit = document.elementFromPoint(16, innerHeight - 16)
            window.sheetFrames.push({
              top: sheet && Math.round(sheet.getBoundingClientRect().top),
              visible:
                sheet?.contains(hit) && getComputedStyle(sheet).viewTransitionName === "none",
            })
          }
          requestAnimationFrame(sample)
        }
        requestAnimationFrame(sample)
      })

      await openTheme(page)
      await transition(page)
      await expect(sheet.getByRole("heading", { name: "Komorebi Coffee" })).toBeVisible()
      await expect.poll(() => page.evaluate(() => window.sheetFrames.length)).toBeGreaterThan(0)
      const frames = await page.evaluate(() => window.sheetFrames)
      expect(frames).toEqual(frames.map(() => ({ top, visible: true })))
      expect(
        await page.evaluate(() => document.getElementById("live-probe") === window.mapBeforeVisit),
      ).toBe(true)
    })
  })

  test.describe("under reduced motion", () => {
    test.use({ reducedMotion: "reduce" })

    test("Turbo starts no transition and nothing is named", async ({ page }) => {
      await watchTransitions(page)
      await visit(page, FROM)
      await openTheme(page)
      expect(await page.evaluate(() => window.transitions.length)).toBe(0)
      expect(await page.evaluate(() => window.namedBeforeRender)).toEqual([])
    })
  })
})
