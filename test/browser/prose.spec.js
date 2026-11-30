import { expect, resolveColor, test, visit } from "./support.js"

test.describe("prose on the foundations page", () => {
  const open = async (page, width, theme) => {
    await page.setViewportSize({ width, height: 1000 })
    await visit(page, "components/foundations")
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value
    }, theme)
  }

  for (const width of [1440, 390, 320]) {
    for (const theme of ["light", "dark"]) {
      const label = `${width}px ${theme}`

      test(`${label}: reading rhythm is 16/28px with 20px flow`, async ({ page }) => {
        await open(page, width, theme)
        const rhythm = await page.locator("#example-5 .lc-prose").evaluate((prose) => {
          const paragraphs = [...prose.querySelectorAll(":scope > p")]
          return [
            getComputedStyle(prose).fontSize,
            getComputedStyle(prose).lineHeight,
            getComputedStyle(paragraphs[1]).marginBlockStart,
          ]
        })
        expect(rhythm.join()).toBe("16px,28px,20px")
      })

      test(`${label}: prose follows the host colour tokens`, async ({ page }) => {
        await open(page, width, theme)
        const paragraph = page.locator("#example-5 .lc-prose > p").first()
        const bodyColor = await resolveColor(page, "var(--muted-foreground)")
        // The paragraph's colour transitions when the theme changes.
        await expect
          .poll(() => paragraph.evaluate((node) => getComputedStyle(node).color))
          .toBe(bodyColor)
      })

      test(`${label}: embedded controls opt out of prose`, async ({ page }) => {
        await open(page, width, theme)
        await expect(page.locator("#example-5 .not-prose button").first()).toHaveCSS(
          "font-size",
          "14px",
        )
      })
    }
  }
})

// The prose rules have no specificity and sit in the component layer.
test("a utility on a paragraph or a heading in prose wins over the prose margin", async ({
  page,
}) => {
  await visit(page, "components/foundations")
  const margins = await page.locator("#example-5 .lc-prose").evaluate((prose) => {
    const [heading, paragraph] = [
      prose.querySelector("h3"),
      prose.querySelectorAll(":scope > p")[1],
    ]
    const utilities = document.createElement("style")
    utilities.textContent =
      "@layer utilities { .probe-none { margin-block-start: 0 } .probe-wide { margin-block-start: 2rem } }"
    document.head.append(utilities)
    heading.classList.add("probe-none")
    paragraph.classList.add("probe-wide")
    return [
      getComputedStyle(heading).marginBlockStart,
      getComputedStyle(paragraph).marginBlockStart,
    ]
  })
  expect(margins).toEqual(["0px", "32px"])
})

test.describe("inline code in prose", () => {
  // A <code> appended to the first prose paragraph on the foundations page.
  const measure = async (page) => {
    await visit(page, "components/foundations")
    return page.evaluate(() => {
      const paragraph = document.querySelector(".lc-prose p")
      const code = document.createElement("code")
      code.textContent = "--background"
      paragraph.append(code)
      const style = getComputedStyle(code)
      return {
        background: style.backgroundColor,
        padding: Number.parseFloat(style.paddingLeft),
        markers: [
          getComputedStyle(code, "::before").content,
          getComputedStyle(code, "::after").content,
        ],
      }
    })
  }

  test("Reading content uses the same inline code treatment", async ({ page }) => {
    const prose = await measure(page)
    expect(prose.background).not.toBe("rgba(0, 0, 0, 0)")
    expect(prose.padding).toBeGreaterThan(0)
  })

  test("Reading content adds no decorative backticks", async ({ page }) => {
    const { markers } = await measure(page)
    for (const marker of markers) expect(["none", "normal"], markers.join()).toContain(marker)
  })
})
