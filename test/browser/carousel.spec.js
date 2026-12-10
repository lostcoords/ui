import { expect, test, visit } from "./support.js"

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
