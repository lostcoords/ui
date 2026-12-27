import { checkImeKey } from "./ime.js"
import { example, expect, setMotion, test, visit } from "./support.js"

const carousel = (page) => page.getByRole("region", { name: "Photos of Sagyo Cafe" })
const viewport = (page) => carousel(page).locator("[data-slot=carousel-viewport]")
const dots = (page) => carousel(page).locator("[data-slot=carousel-dot]")
const current = (page) => carousel(page).locator("[data-slot=carousel-dot][aria-current=true]")
// The slide whose start sits at the viewport's start, in the reading direction.
const shown = (page) =>
  viewport(page).evaluate((row) => {
    const rtl = getComputedStyle(row).direction === "rtl"
    const edge = row.getBoundingClientRect()[rtl ? "right" : "left"]
    const slides = [...row.querySelectorAll("[data-slot=carousel-slide]")]
    return slides.findIndex(
      (slide) => Math.abs(slide.getBoundingClientRect()[rtl ? "right" : "left"] - edge) < 2,
    )
  })

for (const mode of ["system", "device", "reduced", "none"]) {
  test(`the current dot grows with the reader's motion setting (${mode}) @LCUI-165-dot-${mode}`, async ({
    page,
  }) => {
    await visit(page, "components/carousel")
    await setMotion(page, mode)
    await dots(page).first().focus()
    await page.keyboard.press("ArrowRight")
    const dot = dots(page).nth(1)
    await expect(dot).toBeFocused()
    await expect(dot).toHaveAttribute("aria-current", "true")
    const properties = await dot.evaluate(
      (node) => getComputedStyle(node, "::after").transitionProperty,
    )
    expect(properties.includes("scale")).toBe(mode === "system")
    expect(properties).toContain("background-color")
    await expect
      .poll(() => dot.evaluate((node) => getComputedStyle(node, "::after").scale))
      .toBe("1.25")
    await page.keyboard.press("ArrowLeft")
    await expect(current(page)).toHaveAccessibleName("Slide 1")
  })
}

test.describe("a carousel", () => {
  test.use({ reducedMotion: "reduce" })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/carousel")
  })

  test("is a carousel of slides, each one of five", async ({ page }) => {
    await expect(carousel(page)).toHaveAttribute("aria-roledescription", "carousel")
    const slides = carousel(page).getByRole("group")
    await expect(slides).toHaveCount(5)
    await expect(slides.nth(1)).toHaveAttribute("aria-label", "2 of 5")
    await expect(slides.nth(1)).toHaveAttribute("aria-roledescription", "slide")
  })

  test("a button with data-lc-carousel-show goes to its slide and reads it out", async ({
    page,
  }) => {
    const opener = page.getByRole("button", { name: "Show the last photo" })
    await expect(opener).toHaveAttribute("data-lc-carousel-index", "4")
    await opener.click()
    await expect(current(page)).toHaveAccessibleName("Slide 5")
    await expect(carousel(page).locator("[data-slot=carousel-status]")).toHaveText("5 of 5")
    await expect.poll(() => shown(page)).toBe(4)
  })

  test("next and previous move a slide, read it out, and stop at the ends", async ({ page }) => {
    const previous = carousel(page).getByRole("button", { name: "Previous slide" })
    const next = carousel(page).getByRole("button", { name: "Next slide" })
    await expect(previous).toHaveAttribute("aria-disabled", "true")
    await next.click()
    await expect(current(page)).toHaveAccessibleName("Slide 2")
    await expect.poll(() => shown(page)).toBe(1)
    await expect(carousel(page).locator("[data-slot=carousel-status]")).toHaveText("2 of 5")
    await expect(previous).not.toHaveAttribute("aria-disabled")
    await previous.click()
    await expect(current(page)).toHaveAccessibleName("Slide 1")
    await dots(page).nth(4).click()
    await expect(current(page)).toHaveAccessibleName("Slide 5")
    await expect.poll(() => shown(page)).toBe(4)
    await expect(next).toHaveAttribute("aria-disabled", "true")
  })

  test("a swipe moves the current slide without a word, and says so in an event", async ({
    page,
  }) => {
    await page.evaluate(() => {
      window.carouselChanges = []
      document.addEventListener("lc-carousel:change", (event) =>
        window.carouselChanges.push(event.detail.index),
      )
    })
    await viewport(page).evaluate((row) => row.scrollTo({ left: row.clientWidth * 2 + 100 }))
    await expect(current(page)).toHaveAccessibleName("Slide 3")
    await expect(carousel(page).locator("[data-slot=carousel-status]")).toHaveText("")
    expect(await page.evaluate(() => window.carouselChanges.at(-1))).toBe(2)
  })

  test("a dot is a 24px target", async ({ page }) => {
    const box = await dots(page).first().boundingBox()
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(24)
  })
})

test.describe("a carousel in right-to-left text", () => {
  test.use({ reducedMotion: "reduce" })

  test("next moves toward the left, and the chevrons point that way", async ({ page }) => {
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        document.documentElement.dir = "rtl"
      })
    })
    await visit(page, "components/carousel")
    const next = carousel(page).getByRole("button", { name: "Next slide" })
    await expect(next.locator("svg")).toHaveCSS("scale", "-1 1")
    await next.click()
    await expect(current(page)).toHaveAccessibleName("Slide 2")
    await expect.poll(() => shown(page)).toBe(1)
    expect(await viewport(page).evaluate((row) => row.scrollLeft)).toBeLessThan(0)
  })
})

test.describe("a carousel without JavaScript", () => {
  test.use({ javaScriptEnabled: false })

  test("still scrolls and snaps, and shows no buttons", async ({ page }) => {
    await page.goto("/components/carousel.html")
    await expect(page.locator("#example-0 [data-slot=carousel-controls]")).toBeHidden()
    await expect(page.locator("#example-0 [data-slot=carousel-viewport]")).toHaveCSS(
      "scroll-snap-type",
      "x mandatory",
    )
  })
})

test.describe("a carousel's keys, counter and slides out of view", () => {
  test.use({ reducedMotion: "reduce" })

  const slides = (page) => carousel(page).locator("[data-slot=carousel-slide]")
  const inert = (locator) => locator.evaluateAll((slides) => slides.map((slide) => slide.inert))

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/carousel")
  })

  test("The arrow keys step through the slides and read each out", async ({ page }) => {
    await viewport(page).focus()
    await page.keyboard.press("ArrowRight")
    await expect(current(page)).toHaveAccessibleName("Slide 2")
    await expect.poll(() => shown(page)).toBe(1)
    await expect(carousel(page).locator("[data-slot=carousel-status]")).toHaveText("2 of 5")
    await page.keyboard.press("ArrowLeft")
    await expect(current(page)).toHaveAccessibleName("Slide 1")
    await expect.poll(() => shown(page)).toBe(0)
  })

  test("On a dot, an arrow key takes focus to the next dot", async ({ page }) => {
    await dots(page).first().focus()
    await page.keyboard.press("ArrowRight")
    await expect(current(page)).toHaveAccessibleName("Slide 2")
    await expect(dots(page).nth(1)).toBeFocused()
  })

  test("Only the slides in view are reachable", async ({ page }) => {
    await expect.poll(() => inert(slides(page))).toEqual([false, true, true, true, true])
    await carousel(page).getByRole("button", { name: "Next slide" }).click()
    await expect.poll(() => inert(slides(page))).toEqual([true, false, true, true, true])
    // Cards with the next one's edge showing: that edge is in view, so it can be reached.
    const peek = page.getByRole("region", { name: "Cafes nearby" })
    await expect
      .poll(() => inert(peek.locator("[data-slot=carousel-slide]")))
      .toEqual([false, false, true, true])
  })

  test("start: opens at its slide", async ({ page }) => {
    await page.evaluate(() => {
      const copy = document.querySelector("#example-0 .lc-carousel").cloneNode(true)
      copy.setAttribute("aria-label", "Started")
      copy.dataset.lcCarouselStart = "3"
      document.querySelector("#example-0").append(copy)
    })
    const started = page.getByRole("region", { name: "Started" })
    await expect
      .poll(() =>
        started.locator("[data-slot=carousel-viewport]").evaluate((row) => {
          const slide = row.querySelectorAll("[data-slot=carousel-slide]")[3]
          return Math.abs(slide.getBoundingClientRect().left - row.getBoundingClientRect().left)
        }),
      )
      .toBeLessThan(2)
    await expect(started.locator("[data-slot=carousel-status]")).toHaveText("")
  })
})

test.describe("a photo viewer opened at a photo", () => {
  test.use({ reducedMotion: "reduce" })

  const VIEWER = "A photo viewer opened at a photo"
  const viewer = (page) => page.getByRole("dialog", { name: "Photos of Sagyo Cafe" })
  const photos = (page) => viewer(page).getByRole("region", { name: "Photos of Sagyo Cafe" })
  const counter = (page) => photos(page).locator("[data-slot=carousel-counter]")
  const inView = (page) =>
    photos(page)
      .locator("[data-slot=carousel-viewport]")
      .evaluate((row) => {
        const edge = row.getBoundingClientRect().left
        return [...row.querySelectorAll("[data-slot=carousel-slide]")].findIndex(
          (slide) => Math.abs(slide.getBoundingClientRect().left - edge) < 2,
        )
      })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/carousel")
  })

  test("A thumbnail opens the viewer at its photo, with a counter and no dots", async ({
    page,
  }) => {
    await example(page, VIEWER).getByRole("button", { name: "The quiet room upstairs" }).click()
    await expect(viewer(page)).toBeVisible()
    await expect(counter(page)).toHaveText("4 / 5")
    await expect.poll(() => inView(page)).toBe(3)
    await expect(photos(page).locator("[data-slot=carousel-dot]")).toHaveCount(0)
    await expect(photos(page).locator("[data-slot=carousel-slide]").nth(3)).not.toHaveAttribute(
      "inert",
    )
    await expect(photos(page).locator("[data-slot=carousel-slide]").nth(0)).toHaveAttribute(
      "inert",
      "",
    )
    await photos(page).getByRole("button", { name: "Next photo" }).click()
    await expect(counter(page)).toHaveText("5 / 5")
    await expect(photos(page).getByRole("button", { name: "Next photo" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
  })

  test("Focus on a photo that leaves the view stays in the carousel", async ({ page }) => {
    await example(page, VIEWER).getByRole("button", { name: "Pour-over at the bar" }).click()
    await expect(counter(page)).toHaveText("3 / 5")
    const report = photos(page).locator("[data-slot=carousel-slide]").nth(2).getByRole("link")
    // The slides are inert until the row is laid out and observed; a link in one can't take focus.
    await expect(photos(page).locator("[data-slot=carousel-slide]").nth(2)).not.toHaveAttribute(
      "inert",
    )
    await report.focus()
    await page.keyboard.press("ArrowRight")
    await expect(counter(page)).toHaveText("4 / 5")
    await expect(photos(page).locator("[data-slot=carousel-viewport]")).toBeFocused()
  })

  test("The arrow keys work as the dialog opens, with focus on the dialog @LCUI-155-arrows", async ({
    page,
  }) => {
    await example(page, VIEWER).getByRole("button", { name: "Pour-over at the bar" }).click()
    await expect(counter(page)).toHaveText("3 / 5")
    await expect(viewer(page)).toBeFocused()
    await checkImeKey(page, "ArrowRight")
    await page.keyboard.press("ArrowRight")
    await expect(counter(page)).toHaveText("4 / 5")
    await page.keyboard.press("ArrowLeft")
    await expect(counter(page)).toHaveText("3 / 5")
    await page.keyboard.press("ArrowLeft")
    await expect(counter(page)).toHaveText("2 / 5")
  })

  test("Its buttons and slides take the carousel's own words, and the position is read out on open", async ({
    page,
  }) => {
    await example(page, VIEWER).getByRole("button", { name: "The quiet room upstairs" }).click()
    await expect(photos(page).getByRole("button", { name: "Previous photo" })).toBeVisible()
    await expect(photos(page).getByRole("group", { name: "Photo 4 of 5" })).toBeAttached()
    await expect(photos(page).locator("[data-slot=carousel-status]")).toHaveText("Photo 4 of 5")
  })
})

test.describe("a carousel's arrow keys in right-to-left text", () => {
  test.use({ reducedMotion: "reduce" })

  test("ArrowLeft moves to the next slide", async ({ page }) => {
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        document.documentElement.dir = "rtl"
      })
    })
    await visit(page, "components/carousel")
    await viewport(page).focus()
    await page.keyboard.press("ArrowLeft")
    await expect(current(page)).toHaveAccessibleName("Slide 2")
    await expect.poll(() => shown(page)).toBe(1)
  })
})

// Sample the dot and row in the same task as the presses. A round trip to the test
// runner can take longer than the entire smooth scroll.
const pressNext = (page, times) =>
  carousel(page).evaluate((root, n) => {
    const next = root.querySelector("[data-slot=carousel-next]")
    const row = root.querySelector("[data-slot=carousel-viewport]")
    const start = row.scrollLeft
    for (let i = 0; i < n; i++) next.click()
    const dot = root.querySelector("[data-slot=carousel-dot][aria-current=true]")
    return { target: dot?.getAttribute("aria-label"), moved: row.scrollLeft !== start }
  }, times)

test("a late scrollend keeps the latest dot selected @LCUI-216-retarget", async ({ page }) => {
  await visit(page, "components/carousel")
  const selected = await carousel(page).evaluate((root) => {
    const dots = root.querySelectorAll("[data-slot=carousel-dot]")
    const row = root.querySelector("[data-slot=carousel-viewport]")
    dots[2].click()
    dots[1].click()
    // The previous scroll finishes before the new one has painted its first frame.
    row.dispatchEvent(new Event("scrollend"))
    return dots[1].getAttribute("aria-current")
  })
  expect(selected).toBe("true")
  await expect.poll(() => shown(page)).toBe(1)
  await expect(current(page)).toHaveAccessibleName("Slide 2")
})

for (const dir of ["ltr", "rtl"]) {
  test.describe(`a carousel's quick presses (${dir})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((value) => {
        document.addEventListener("DOMContentLoaded", () => {
          document.documentElement.dir = value
        })
      }, dir)
      await visit(page, "components/carousel")
    })

    test("each press counts, and the dots follow the target at once", async ({ page }) => {
      expect(await pressNext(page, 3)).toEqual({ target: "Slide 4", moved: false })
      await expect.poll(() => shown(page)).toBe(3)
      await expect(current(page)).toHaveAccessibleName("Slide 4")
      await expect(carousel(page).locator("[data-slot=carousel-status]")).toHaveText("4 of 5")
    })

    test("presses stop at the last slide, and previous goes back from the target", async ({
      page,
    }) => {
      await pressNext(page, 9)
      await expect(current(page)).toHaveAccessibleName("Slide 5")
      await carousel(page).getByRole("button", { name: "Previous slide" }).click()
      await carousel(page).getByRole("button", { name: "Previous slide" }).click()
      await expect(current(page)).toHaveAccessibleName("Slide 3")
      await expect.poll(() => shown(page)).toBe(2)
    })

    test("a reader's swipe mid-scroll wins: the slide in view is current", async ({ page }) => {
      await pressNext(page, 4)
      await expect(current(page)).toHaveAccessibleName("Slide 5")
      await viewport(page).dispatchEvent("pointerdown")
      await viewport(page).evaluate((row) => {
        const slides = row.querySelectorAll("[data-slot=carousel-slide]")
        row.scrollTo({ left: slides[1].offsetLeft - slides[0].offsetLeft, behavior: "instant" })
      })
      await expect(current(page)).toHaveAccessibleName("Slide 2")
      // The scroll has no target left to chase: once the row has held still for twenty frames, the
      // slide in view is still current.
      await viewport(page).evaluate(
        (row) =>
          new Promise((resolve) => {
            let last = row.scrollLeft
            let still = 0
            const tick = () => {
              still = row.scrollLeft === last ? still + 1 : 0
              last = row.scrollLeft
              if (still >= 20) resolve()
              else requestAnimationFrame(tick)
            }
            requestAnimationFrame(tick)
          }),
      )
      await expect(current(page)).toHaveAccessibleName("Slide 2")
    })
  })
}

test.describe("a carousel's quick presses with reduced motion", () => {
  test.use({ reducedMotion: "reduce" })

  test("land at once on the slide counted", async ({ page }) => {
    await visit(page, "components/carousel")
    await pressNext(page, 3)
    await expect(current(page)).toHaveAccessibleName("Slide 4")
    await expect.poll(() => shown(page)).toBe(3)
  })
})
