import { expect, ready, test, visit } from "./support.js"

// The docs layout carries lc_view_transition_meta_tag, so Turbo runs every visit in a view
// transition. The view transitions page has a heading named "theme-switcher" that links to the
// theme page, whose first switcher has the same name.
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
      window.namedBeforeRender = [...document.querySelectorAll("[data-lc-transition-name]")]
        .map((element) => element.style.viewTransitionName)
        .filter(Boolean)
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
      const heading = document.querySelector('main [data-lc-transition-name="theme-switcher"]')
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
      const heading = document.querySelector('main [data-lc-transition-name="theme-switcher"]')
      heading.style.cssText = "position: fixed; inset-block-start: 5rem; inset-inline-start: 1rem"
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
