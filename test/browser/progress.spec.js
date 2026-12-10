import { expect, installColor, resolveColor, test, visit } from "./support.js"

// Each engine paints a <progress> and a <meter> through its own pseudo-elements, so these read the
// pixels the bar shows: a screenshot of it, drawn on a canvas in the page.
async function pixels(page, bar, fractions) {
  const png = (await bar.screenshot()).toString("base64")
  return page.evaluate(
    async ({ png, fractions }) => {
      const image = new Image()
      image.src = `data:image/png;base64,${png}`
      await image.decode()
      const canvas = document.createElement("canvas")
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext("2d", { willReadFrequently: true })
      context.drawImage(image, 0, 0)
      return fractions.map((fraction) => {
        const [r, g, b] = context.getImageData(
          Math.round(fraction * (image.width - 1)),
          Math.floor(image.height / 2),
          1,
          1,
        ).data
        return `rgb(${r}, ${g}, ${b})`
      })
    },
    { png, fractions },
  )
}

const channels = (css) =>
  css
    .match(/[\d.]+/g)
    .slice(0, 3)
    .map(Number)
const distance = (a, b) =>
  Math.max(...channels(a).map((channel, index) => Math.abs(channel - channels(b)[index])))

// Every bar on the page with what its fill should be: the tone's colour for a progress bar, and
// for a meter the colour of the region the HTML spec puts its value in.
const bars = (page, selector) =>
  page.locator(selector).evaluateAll((elements) => {
    const { paint, resolve } = window.lcColor
    const region = (meter) => {
      const { value, min, max } = meter
      const low = meter.low ?? min
      const high = meter.high ?? max
      const optimum = meter.optimum ?? (min + max) / 2
      if (optimum < low) return value <= low ? "optimum" : value <= high ? "suboptimum" : "worst"
      if (optimum > high) return value >= high ? "optimum" : value >= low ? "suboptimum" : "worst"
      return value >= low && value <= high ? "optimum" : "suboptimum"
    }
    return elements.map((bar) => {
      const root = bar.parentElement
      const meter = bar.tagName === "METER"
      const variable = meter ? `--_lc-meter-${region(bar)}` : "--_lc-gauge-fill"
      return {
        name: bar.getAttribute("aria-label"),
        fraction: meter ? (bar.value - bar.min) / (bar.max - bar.min) : bar.position,
        fill: paint(resolve(`var(${variable})`, root)),
        region: meter ? region(bar) : "progress",
      }
    })
  })

test.describe("progress and meter", () => {
  test.beforeEach(async ({ page }) => {
    await installColor(page)
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/progress")
  })

  test("each engine fills a bar to its value in its tone, and leaves the track after it", async ({
    page,
  }) => {
    const selector = "#example-0 progress, #example-2 meter, #example-3 meter"
    const expected = await bars(page, selector)
    expect(expected.map((bar) => bar.region)).toEqual([
      ...Array(5).fill("progress"),
      "optimum",
      "suboptimum",
      "worst",
      "optimum",
      "worst",
      "optimum",
    ])
    const locators = await page.locator(selector).all()
    for (const [index, bar] of expected.entries()) {
      const [fill, track] = await pixels(page, locators[index], [
        bar.fraction / 2,
        Math.min(bar.fraction + (1 - bar.fraction) / 2, 0.97),
      ])
      expect(distance(fill, bar.fill), `${bar.name}: ${fill} for ${bar.fill}`).toBeLessThan(16)
      if (bar.fraction < 0.9)
        expect(distance(track, bar.fill), `${bar.name}'s track ${track}`).toBeGreaterThan(60)
    }
  })

  test("a meter's fill follows low, high and optimum in each region, both ways round", async ({
    page,
  }) => {
    const fills = await bars(page, "#example-2 meter")
    expect(new Set(fills.map((bar) => bar.fill)).size).toBe(3)
    const ungraded = await bars(page, "#example-3 meter:not([low])")
    const primary = await page.evaluate(() =>
      window.lcColor.paint(window.lcColor.resolve("var(--primary)")),
    )
    expect(ungraded.map((bar) => bar.fill)).toEqual([primary])
  })

  test("the bar is named by its label and the value text beside it stays out of the way", async ({
    page,
  }) => {
    await expect(page.getByRole("progressbar", { name: "Uploading photos" })).toHaveAttribute(
      "value",
      "40",
    )
    await expect(page.getByRole("progressbar", { name: "Backup" })).toHaveAttribute(
      "aria-valuetext",
      "Done",
    )
    await expect(page.getByRole("meter", { name: "Travel" })).toHaveAttribute(
      "aria-valuetext",
      "¥51,000 of ¥60,000",
    )
    await expect(page.locator("#example-0 [data-slot=progress-header]").first()).toHaveAttribute(
      "aria-hidden",
      "true",
    )
    // hide_label: shows the value at the line's end and no label, and the bar keeps its name.
    const hidden = page.getByRole("progressbar", { name: "Uploading kyoto.jpg" })
    const root = page.locator("#example-0 [data-slot=progress]").filter({ has: hidden })
    await expect(root.locator("[data-slot=progress-label]")).toHaveCount(0)
    const [value, bar] = await Promise.all([
      root.locator("[data-slot=progress-value]").boundingBox(),
      hidden.boundingBox(),
    ])
    expect(Math.abs(value.x + value.width - (bar.x + bar.width))).toBeLessThan(1)
  })

  test("under reduced motion the indeterminate bar holds a stretch of fill in the middle", async ({
    page,
  }) => {
    const bar = page.locator("#example-1 progress")
    const [expected] = await bars(page, "#example-1 progress")
    expect(
      await page
        .locator("#example-1 [data-slot=progress-sweep]")
        .evaluate((sweep) => sweep.getAnimations().length),
    ).toBe(0)
    const [start, middle] = await pixels(page, bar, [0.05, 0.5])
    expect(distance(middle, expected.fill), middle).toBeLessThan(16)
    expect(distance(start, expected.fill), start).toBeGreaterThan(60)
  })
})

test("an indeterminate bar sweeps while motion is allowed, and only it animates", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await visit(page, "components/progress")
  // The page's own header and navigation follow the scroll; the examples are what this asks about.
  const running = await page.evaluate(() =>
    document
      .getAnimations()
      .filter((animation) => animation.playState === "running")
      .filter((animation) => animation.effect.target.closest("[data-example-preview]"))
      .map((animation) => [animation.effect.target.tagName, animation.animationName]),
  )
  expect(running).toEqual([["SPAN", "lc-progress-sweep"]])
})

// WCAG 1.4.11: the fill is what shows the value, so it holds 3:1 against the track beside it, in
// each theme, on the page and on a muted surface, for a mid-tone brand primary too.
test("every fill is 3:1 against its track", async ({ page }) => {
  await installColor(page)
  await page.emulateMedia({ reducedMotion: "reduce" })
  await visit(page, "components/progress")
  const failures = await page.evaluate(() => {
    const { paint, resolve, contrast } = window.lcColor
    const root = document.documentElement
    const found = []
    for (const theme of ["light", "dark"]) {
      for (const primary of [null, theme === "light" ? "#2e6fd4" : "#4b92ea"]) {
        for (const surface of ["--background", "--muted"]) {
          root.dataset.theme = theme
          if (primary) root.style.setProperty("--primary", primary)
          else root.style.removeProperty("--primary")
          for (const stage of document.querySelectorAll("[data-example-preview]")) {
            stage.style.backgroundColor = `var(${surface})`
            const behind = paint("#fff", getComputedStyle(stage).backgroundColor)
            for (const bar of stage.querySelectorAll("progress, meter")) {
              const track = paint(behind, resolve("var(--_lc-gauge-track)", bar.parentElement))
              const fills =
                bar.tagName === "METER"
                  ? ["optimum", "suboptimum", "worst"].map((name) => `var(--_lc-meter-${name})`)
                  : ["var(--_lc-gauge-fill)"]
              for (const fill of fills) {
                const ratio = contrast(paint(track, resolve(fill, bar.parentElement)), track)
                if (ratio < 3)
                  found.push(
                    `${theme} ${primary ?? "default"} on ${surface}: ${bar.getAttribute("aria-label")} ${fill} ${ratio.toFixed(2)}:1`,
                  )
              }
            }
          }
        }
      }
    }
    return found
  })
  expect(failures).toEqual([])
})

test.describe("in forced colours", () => {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "forced colors is emulated in Chromium only",
  )

  test("a fill is Highlight on a Canvas track, edged in CanvasText", async ({ page }) => {
    await installColor(page)
    await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" })
    await visit(page, "components/progress")
    const [canvas, canvasText] = [
      await resolveColor(page, "Canvas"),
      await resolveColor(page, "CanvasText"),
    ]
    // The emulated Highlight can be translucent: it shows over the Canvas track.
    const highlight = await page.evaluate(() =>
      window.lcColor.paint(window.lcColor.resolve("Canvas"), window.lcColor.resolve("Highlight")),
    )
    const bar = page.getByRole("progressbar", { name: "Uploading photos" })
    const [fill, track] = await pixels(page, bar, [0.2, 0.7])
    expect(distance(fill, highlight), `${fill} for ${highlight}`).toBeLessThan(16)
    expect(distance(track, canvas), track).toBeLessThan(16)
    await expect(bar).toHaveCSS("outline-color", canvasText)

    const [worst] = await pixels(page, page.getByRole("meter", { name: "Eating out" }), [0.5])
    expect(distance(worst, highlight), worst).toBeLessThan(16)
  })
})
