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
          ["22px", "28px", "0px", "0px"],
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

      // A section is 32px on a phone and grows to 48px by a 1040px screen.
      test(`${label}: section rhythm is ${width >= 1040 ? 48 : 32}/12/16px`, async ({ page }) => {
        await open(page, width, theme)
        expect((await section(page)).gaps.join()).toBe(`${width >= 1040 ? 48 : 32}px,12px,16px`)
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

      test(`${label}: Japanese headings ease their leading with size (the title at 1.3) and text runs at 1.7 with 0.02em tracking; captions keep their leading`, async ({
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
          ["39px", "0px"],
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
    // A phone, where a section is its smallest: 8 spacing units.
    await page.setViewportSize({ width: 390, height: 844 })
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

test.describe("type and text options", () => {
  const tones = (page) =>
    page.locator("[data-example-preview]").filter({ has: page.locator("#kyoto-days") })
  const css = (locator, property) =>
    locator.evaluate((element, name) => getComputedStyle(element)[name], property)

  test("strong keeps the full ink in muted text, and --lc-text-ink sets a text's own", async ({
    page,
  }) => {
    await visit(page, "components/foundations")
    const stage = tones(page)
    const foreground = await css(stage.locator("p", { hasText: "Unknown" }).first(), "color")
    expect(await css(stage.locator("p strong").first(), "color")).not.toBe(
      await css(stage.locator("p.lc-text--muted").first(), "color"),
    )
    expect(await css(stage.locator("p strong").first(), "color")).toBe(
      await css(stage.locator("h3.lc-heading").first(), "color"),
    )
    expect(foreground).not.toBe(await css(stage.locator("p.lc-text--on-primary").first(), "color"))
  })

  test("size_from: grows a heading from sm up, and a tone colours it", async ({ page }) => {
    await visit(page, "components/foundations")
    const heading = tones(page).locator(".lc-heading--sm-title")
    await page.setViewportSize({ width: 375, height: 800 })
    expect(await css(heading, "fontSize")).toBe("22px")
    await page.setViewportSize({ width: 1024, height: 800 })
    expect(await css(heading, "fontSize")).toBe("30px")
    expect(await css(tones(page).locator(".lc-heading--success"), "color")).not.toBe(
      await css(heading, "color"),
    )
  })

  test("data-lc-anchor-target keeps a gap above the section", async ({ page }) => {
    await visit(page, "components/foundations")
    expect(await css(tones(page).locator("#kyoto-days"), "scrollMarginBlockStart")).toBe("24px")
  })

  test("a small link and a large prose with its own heading and marker variables", async ({
    page,
  }) => {
    await visit(page, "components/link")
    const small = page.locator(".lc-link--small").first()
    expect(await css(small, "fontSize")).toBe("14px")
    await visit(page, "components/foundations")
    const prose = page.locator(".lc-prose--large")
    expect(await css(prose, "fontSize")).toBe("18px")
    expect(await css(prose.locator("h2"), "fontSize")).toBe("22.5px")
    const marker = await prose
      .locator("li")
      .first()
      .evaluate((li) => getComputedStyle(li, "::marker").color)
    expect(marker).not.toBe(await css(prose, "color"))
  })
})

test.describe("sizing tokens", () => {
  const measure = (page, value, property = "inline-size") =>
    page.evaluate(
      ([value, property]) => {
        const probe = document.createElement("div")
        probe.style.setProperty(property, value)
        document.body.append(probe)
        const size = getComputedStyle(probe).getPropertyValue(property)
        probe.remove()
        return size
      },
      [value, property],
    )

  test("icons are 16px beside text and 20px in rows, on whole pixels", async ({ page }) => {
    await visit(page, "components/foundations")
    expect(await measure(page, "var(--spacing-icon)", "width")).toBe("16px")
    expect(await measure(page, "var(--spacing-icon-lg)", "width")).toBe("20px")
  })

  test("section spacing grows from 32px to 48px; the group and region steps sit around it", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    await visit(page, "components/foundations")
    const phone = await Promise.all(
      ["group", "section", "region"].map((step) =>
        measure(page, `var(--spacing-${step})`, "width"),
      ),
    )
    expect(phone).toEqual(["24px", "32px", "64px"])
    await page.setViewportSize({ width: 1440, height: 800 })
    const desktop = await Promise.all(
      ["group", "section", "region"].map((step) =>
        measure(page, `var(--spacing-${step})`, "width"),
      ),
    )
    expect(desktop).toEqual(["24px", "48px", "96px"])
  })

  test("display is fluid from 36/40px to 48/52px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    await visit(page, "components/foundations")
    const display = () =>
      page.evaluate(() => {
        const probe = document.createElement("p")
        probe.className = "text-display"
        document.body.append(probe)
        const { fontSize, lineHeight } = getComputedStyle(probe)
        probe.remove()
        return [fontSize, lineHeight]
      })
    expect(await display()).toEqual(["36px", "40px"])
    await page.setViewportSize({ width: 1440, height: 800 })
    expect(await display()).toEqual(["48px", "52px"])
  })

  test("a label is one weight, the role's", async ({ page }) => {
    await visit(page, "components/foundations")
    const weight = await page.evaluate(() => {
      const probe = document.createElement("p")
      probe.className = "lc-text lc-text--label"
      document.body.append(probe)
      const value = [
        getComputedStyle(probe).fontWeight,
        getComputedStyle(document.documentElement)
          .getPropertyValue("--text-label--font-weight")
          .trim(),
      ]
      probe.remove()
      return value
    })
    expect(weight).toEqual(["500", "500"])
  })
})
