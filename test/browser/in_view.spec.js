import { expect, test, visit } from "./support.js"

// The in-view marker (data-lc-in-view) and lc_reveal, on the Reveal page: three cards that reveal
// once, and a marker example of the page's own that is watched at half on screen, every time.
test.describe("the in-view marker", () => {
  const cards = (page) => page.locator("#example-0 .lc-reveal")
  const marked = (page) => page.locator("#example-1 [data-lc-in-view-watch]")
  const top = (page) => page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }))
  // Every element each IntersectionObserver on the page was asked to watch.
  const recordObservers = (page) =>
    page.addInitScript(() => {
      const Native = window.IntersectionObserver
      window.observed = []
      window.IntersectionObserver = class extends Native {
        constructor(...args) {
          super(...args)
          this.targets = []
          window.observed.push(this.targets)
        }
        observe(target) {
          this.targets.push(target)
          super.observe(target)
        }
      }
    })

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 700 })
  })

  test("A reveal waits unseen below the screen and rises in once it is on screen", async ({
    page,
  }) => {
    await visit(page, "components/reveal")
    await top(page)
    const last = cards(page).last()
    await expect(last).not.toHaveAttribute("data-lc-in-view")
    await expect(last).toHaveCSS("opacity", "0")
    await last.scrollIntoViewIfNeeded()
    await expect(last).toHaveAttribute("data-lc-in-view", "")
    await expect(last).toHaveCSS("opacity", "1")
  })

  test("A reveal stays shown once seen, and is watched no more", async ({ page }) => {
    await visit(page, "components/reveal")
    const last = cards(page).last()
    await last.scrollIntoViewIfNeeded()
    await expect(last).toHaveAttribute("data-lc-in-view", "")
    await top(page)
    await expect(last).not.toBeInViewport()
    await expect(last).toHaveAttribute("data-lc-in-view", "")
  })

  test("Under reduced motion a reveal is there before it is on screen, and doesn't move", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/reveal")
    await top(page)
    const last = cards(page).last()
    await expect(last).not.toBeInViewport()
    await expect(last).toHaveCSS("opacity", "1")
    await expect(last).toHaveCSS("translate", "none")
    await expect(last).toHaveCSS("transition-duration", "0s")
  })

  test("A watched element is marked while on screen, and says so as it enters and leaves", async ({
    page,
  }) => {
    await visit(page, "components/reveal")
    await top(page)
    const element = marked(page)
    await element.evaluate((element) => {
      window.inViewEvents = []
      for (const type of ["lc-in-view:enter", "lc-in-view:leave"])
        element.addEventListener(type, (event) => window.inViewEvents.push(event.type))
    })
    await expect(element).not.toHaveAttribute("data-lc-in-view")
    await element.scrollIntoViewIfNeeded()
    await expect(element).toHaveAttribute("data-lc-in-view", "")
    await top(page)
    await expect(element).not.toHaveAttribute("data-lc-in-view")
    expect(await page.evaluate(() => window.inViewEvents)).toEqual([
      "lc-in-view:enter",
      "lc-in-view:leave",
    ])
  })

  test("Its loop runs only while it is on screen", async ({ page }) => {
    await visit(page, "components/reveal")
    await top(page)
    const ball = marked(page).locator("div").first()
    await expect(ball).toHaveCSS("animation-name", "none")
    await ball.scrollIntoViewIfNeeded()
    await expect(ball).toHaveCSS("animation-name", "bounce")
  })

  test("data-lc-in-view-motion isn't watched under reduced motion, the device's or the app's tier", async ({
    page,
  }) => {
    const watchLater = () =>
      page.evaluate(() => {
        const element = document.createElement("div")
        element.id = "motion-only"
        element.textContent = "Plays"
        element.setAttribute("data-lc-in-view-watch", "")
        element.setAttribute("data-lc-in-view-motion", "")
        // Added with it and watched by the same rules but this one: once it is marked, the page has
        // looked at both.
        const control = document.createElement("div")
        control.id = "motion-control"
        control.textContent = "Always"
        control.setAttribute("data-lc-in-view-watch", "")
        document.querySelector("main").prepend(element, control)
      })
    const watched = (id) =>
      page.evaluate((id) => window.observed.flat().some((t) => t.id === id), id)

    await recordObservers(page)
    for (const tier of ["reduced", "none"]) {
      await visit(page, "components/reveal")
      await page.evaluate(
        (tier) => document.documentElement.setAttribute("data-motion", tier),
        tier,
      )
      await watchLater()
      await expect(page.locator("#motion-control")).toHaveAttribute("data-lc-in-view", "")
      expect(await watched("motion-only"), tier).toBe(false)
      await expect(page.locator("#motion-only")).not.toHaveAttribute("data-lc-in-view")
    }

    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/reveal")
    await watchLater()
    await expect(page.locator("#motion-control")).toHaveAttribute("data-lc-in-view", "")
    expect(await watched("motion-only")).toBe(false)

    await page.emulateMedia({ reducedMotion: "no-preference" })
    await visit(page, "components/reveal")
    await watchLater()
    await expect(page.locator("#motion-only")).toHaveAttribute("data-lc-in-view", "")
  })

  test("An element added later is watched, with no controller", async ({ page }) => {
    await visit(page, "components/reveal")
    await top(page)
    await page.evaluate(() => {
      const element = document.createElement("div")
      element.id = "watched-later"
      element.textContent = "Later"
      element.setAttribute("data-lc-in-view-watch", "")
      document.querySelector("main").prepend(element)
    })
    await expect(page.locator("#watched-later")).toHaveAttribute("data-lc-in-view", "")
    expect(await page.locator("[data-lc-in-view-watch][data-controller]").count()).toBe(0)
  })

  // The button page has no in-view markup, so the marker's module loads only once a script marks an
  // element that was already there.
  test("An element a script marks later is watched, on a page with no other", async ({ page }) => {
    await visit(page, "components/button")
    await page.evaluate(() => {
      const element = document.querySelector("main h1")
      element.id = "marked-later"
      element.addEventListener("lc-in-view:enter", () => {
        window.entered = true
      })
      element.setAttribute("data-lc-in-view-watch", "")
    })
    await expect(page.locator("#marked-later")).toHaveAttribute("data-lc-in-view", "")
    expect(await page.evaluate(() => window.entered)).toBe(true)
  })

  test("Elements with the same settings share one IntersectionObserver", async ({ page }) => {
    await recordObservers(page)
    await visit(page, "components/reveal")
    await expect(cards(page)).toHaveCount(3)
    const sharing = await page.evaluate(() => {
      const reveals = [...document.querySelectorAll(".lc-reveal")]
      return window.observed
        .filter((targets) => targets.some((target) => reveals.includes(target)))
        .map((targets) => targets.filter((target) => reveals.includes(target)).length)
    })
    expect(sharing).toEqual([3])
  })

  test("A Turbo morph keeps the mark", async ({ page }) => {
    await visit(page, "components/reveal")
    const element = marked(page)
    await element.scrollIntoViewIfNeeded()
    await expect(element).toHaveAttribute("data-lc-in-view", "")
    // What Turbo asks before a morph removes an attribute the server's HTML doesn't have.
    const kept = await element.evaluate((element) => {
      const event = new CustomEvent("turbo:before-morph-attribute", {
        bubbles: true,
        cancelable: true,
        detail: { attributeName: "data-lc-in-view", mutationType: "remove" },
      })
      element.dispatchEvent(event)
      return event.defaultPrevented
    })
    expect(kept).toBe(true)
  })
})
