import { expect, near, test, visit } from "./support.js"

test.describe("foundations page", () => {
  const open = async (page, width, theme) => {
    await page.setViewportSize({ width, height: 1000 })
    await visit(page, "components/foundations")
    await page.locator("#example-0 .lc-heading--title").waitFor()
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value
    }, theme)
  }
  // The section example: its stack, the first section in it and that section's content.
  const section = (page) =>
    page.evaluate(() => {
      const stack = document.querySelector("#example-3 [data-example-preview]").firstElementChild
      const section = stack.firstElementChild
      const content = section.lastElementChild
      return {
        gaps: [stack, section, content].map((element) => getComputedStyle(element).rowGap),
        headerHeight: section.firstElementChild.getBoundingClientRect().height,
      }
    })

  for (const width of [1440, 390, 320]) {
    for (const theme of ["light", "dark"]) {
      const label = `${width}px ${theme}`

      test(`${label}: page fits the viewport`, async ({ page }) => {
        await open(page, width, theme)
        const widths = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
        expect(widths[0], JSON.stringify(widths)).toBeLessThanOrEqual(widths[1])
      })

      test(`${label}: text roles pair size and leading without external margins`, async ({
        page,
      }) => {
        await open(page, width, theme)
        const roles = await page
          .locator(
            "#example-0 [data-example-preview] .lc-heading, #example-0 [data-example-preview] .lc-text",
          )
          .evaluateAll((elements) =>
            elements.map((element) => {
              const computed = getComputedStyle(element)
              return [
                computed.fontSize,
                computed.lineHeight,
                computed.marginBlockStart,
                computed.marginBlockEnd,
              ]
            }),
          )
        const expected = [
          ["30px", "36px", "0px", "0px"],
          ["20px", "28px", "0px", "0px"],
          ["18px", "24px", "0px", "0px"],
          ["16px", "24px", "0px", "0px"],
          ["14px", "20px", "0px", "0px"],
          ["12px", "16px", "0px", "0px"],
        ]
        expect(roles.length, JSON.stringify(roles)).toBe(expected.length)
        expect(
          roles.every((role, row) =>
            role.every((value, column) => near(value, expected[row][column])),
          ),
          JSON.stringify(roles),
        ).toBe(true)
      })

      test(`${label}: section rhythm is 32/12/16px`, async ({ page }) => {
        await open(page, width, theme)
        expect((await section(page)).gaps.join()).toBe("32px,12px,16px")
      })

      test(`${label}: section heading accommodates a control`, async ({ page }) => {
        await open(page, width, theme)
        expect((await section(page)).headerHeight).toBeGreaterThanOrEqual(40)
      })

      test(`${label}: Japanese headings keep natural tracking`, async ({ page }) => {
        await open(page, width, theme)
        const tracking = await page.evaluate(() =>
          ["#example-1 [data-example-preview] .lc-heading", "#example-6 .lc-prose h2"].map(
            (selector) => getComputedStyle(document.querySelector(selector)).letterSpacing,
          ),
        )
        for (const value of tracking)
          expect(["normal", "0px"], JSON.stringify(tracking)).toContain(value)
      })

      test(`${label}: Japanese headings run at 1.4 and text at 1.7 with 0.02em tracking; captions keep their leading`, async ({
        page,
      }) => {
        await open(page, width, theme)
        const japanese = await page
          .locator(
            "#example-1 [data-example-preview] .lc-heading, #example-1 [data-example-preview] .lc-text",
          )
          .evaluateAll((elements) =>
            elements.map((element) => {
              const { lineHeight, letterSpacing } = getComputedStyle(element)
              return [lineHeight, letterSpacing === "normal" ? "0px" : letterSpacing]
            }),
          )
        const expected = [
          ["42px", "0px"],
          ["27.2px", "0.32px"],
          ["23.8px", "0.28px"],
          ["16px", "0.24px"],
        ]
        expect(japanese.length, JSON.stringify(japanese)).toBe(expected.length)
        expect(
          japanese.every((pair, row) =>
            pair.every((value, column) => near(value, expected[row][column])),
          ),
          JSON.stringify(japanese),
        ).toBe(true)
      })
    }
  }

  test("Host custom properties adjust spacing and text roles", async ({ page }) => {
    await visit(page, "components/foundations")
    const overrides = await page.evaluate(() => {
      const stack = document.querySelector("#example-3 [data-example-preview]").firstElementChild
      stack.style.setProperty("--spacing", "0.3125rem")
      const heading = document.querySelector("#example-0 .lc-heading--title")
      heading.style.setProperty("--text-title", "32px")
      return [getComputedStyle(stack).rowGap, getComputedStyle(heading).fontSize]
    })
    expect(overrides.join()).toBe("40px,32px")
  })

  test.describe("on a touch screen", () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

    test("Controls keep their 32, 40 and 48px, and a target is 44px", async ({ page }) => {
      await visit(page, "components/foundations")
      const heights = await page.evaluate(() =>
        ["control-sm", "control-md", "control-lg", "target"].map((token) => {
          const probe = document.createElement("div")
          probe.style.height = `var(--spacing-${token})`
          document.body.append(probe)
          const height = probe.getBoundingClientRect().height
          probe.remove()
          return height
        }),
      )
      expect(heights.join()).toBe("32,40,48,44")
    })
  })
})
