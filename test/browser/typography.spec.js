import { expect, ready, test, visit } from "./support.js"

test.describe("inline code", () => {
  // The first inline <code> in the page's main column, and the first code block.
  const measure = async (page, path, theme) => {
    await visit(page, path)
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value
    }, theme)
    return page.evaluate(() => {
      const reference = [...document.querySelectorAll("#main code")].find(
        (code) => !code.closest("pre"),
      )
      const block = document.querySelector("#main pre code")
      const style = getComputedStyle(reference)
      const blockStyle = getComputedStyle(block)
      return {
        font: style.fontFamily,
        background: style.backgroundColor,
        padding: [style.paddingBlockStart, style.paddingInlineStart],
        radius: style.borderRadius,
        block: [blockStyle.backgroundColor, blockStyle.paddingTop, blockStyle.paddingLeft],
      }
    })
  }

  for (const path of ["/theming.html", "/components/foundations.html"]) {
    for (const theme of ["light", "dark"]) {
      const label = `${path} ${theme}`

      test(`${label}: inline references use a monospace font`, async ({ page }) => {
        expect((await measure(page, path, theme)).font).toContain("mono")
      })

      test(`${label}: inline references have a visible background`, async ({ page }) => {
        expect((await measure(page, path, theme)).background).not.toBe("rgba(0, 0, 0, 0)")
      })

      test(`${label}: inline references have padding`, async ({ page }) => {
        const { padding } = await measure(page, path, theme)
        for (const value of padding)
          expect(Number.parseFloat(value), padding.join()).toBeGreaterThan(0)
      })

      test(`${label}: inline references have rounded corners`, async ({ page }) => {
        expect(Number.parseFloat((await measure(page, path, theme)).radius)).toBeGreaterThan(0)
      })

      test(`${label}: code blocks keep their existing treatment`, async ({ page }) => {
        expect((await measure(page, path, theme)).block.join()).toBe("rgba(0, 0, 0, 0),0px,0px")
      })
    }
  }

  for (const width of [1440, 390, 320]) {
    test(`${width}px: inline paths and variables fit the page`, async ({ page }) => {
      await page.setViewportSize({ width, height: 1000 })
      await visit(page, "theming")
      const widths = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
      expect(widths[0], JSON.stringify(widths)).toBeLessThanOrEqual(widths[1])
    })
  }
})

test.describe("heading anchors", () => {
  test("An anchored section lands below the sticky header", async ({ page }) => {
    await page.goto("/components/avatar.html#example-1")
    await ready(page)
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0)
    const edges = await page.locator("#example-1").evaluate((section) => ({
      section: section.getBoundingClientRect().top,
      header: document.querySelector("[data-slot=app-header]").getBoundingClientRect().bottom,
    }))
    expect(edges.section, JSON.stringify(edges)).toBeGreaterThanOrEqual(edges.header - 16)
    expect(edges.section, "the section is at the top of the screen, not further down").toBeLessThan(
      edges.header + 64,
    )
  })

  for (const id of ["usage", "examples", "example-2", "api"]) {
    test(`The #${id} heading links to itself`, async ({ page }) => {
      await visit(page, "components/avatar")
      const href = await page
        .locator(`#${id}`)
        .evaluate((target) =>
          (target.matches("h1, h2, h3, h4") ? target : target.querySelector("h2, h3"))
            .querySelector("a[data-slot=heading-anchor]")
            ?.getAttribute("href"),
        )
      expect(href).toBe(`#${id}`)
    })
  }

  test("Hovering a heading shows its # mark", async ({ page }) => {
    await visit(page, "components/avatar")
    const link = page.locator("#usage h2 a")
    await link.hover()
    await expect
      .poll(() => link.evaluate((link) => getComputedStyle(link, "::after").opacity))
      .toBe("1")
  })
})
