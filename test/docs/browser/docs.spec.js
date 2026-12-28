import { COMPONENT_PAGES, expect, test, visit } from "../../browser/support.js"

const COMPONENT_PAGE_COUNT = COMPONENT_PAGES.length

test.describe("the catalog after simplification", () => {
  test("The sidebar links every component and foundation page", async ({ page }) => {
    await visit(page, "components/card")
    await expect(page.locator('aside nav[aria-label="Documentation"] a[href^="/components/"]')).toHaveCount(
      COMPONENT_PAGE_COUNT,
    )
  })

  test("The homepage keeps offscreen actions reachable from the keyboard", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await visit(page)
    const actions = page.getByRole("article", { name: "Quick actions" })
    const trigger = actions.getByRole("button", { name: "New project", exact: true })
    await trigger.press("Enter")
    const dialog = page.getByRole("dialog", { name: "Create project" })
    await expect(dialog.getByRole("textbox")).toBeInViewport({ ratio: 1 })
    await page.keyboard.press("Escape")
    await expect(trigger).toBeFocused()
    await expect(trigger).toBeInViewport({ ratio: 1 })
  })

  test("The homepage collapsible fits its card without spilling into adjacent content", async ({ page }) => {
    await visit(page)
    const fit = await page.locator("[aria-labelledby=bento-code-title]").evaluate((card) => {
      const details = card.querySelector("details")
      const summary = details.querySelector("summary")
      return {
        summaryOverflow: summary.scrollWidth - summary.clientWidth,
        spill: details.getBoundingClientRect().right - card.getBoundingClientRect().right,
      }
    })
    expect(fit.summaryOverflow, JSON.stringify(fit)).toBeLessThanOrEqual(0)
    expect(fit.spill, JSON.stringify(fit)).toBeLessThanOrEqual(0)
  })
})

test.describe("component pages", () => {
  test.describe("examples and their code", () => {
    test.beforeEach(async ({ page }) => {
      await visit(page, "components/button")
    })

    test("Syntax colors meet AA contrast in every palette and theme", async ({ page }) => {
      const contrast = await page.evaluate(() => {
        const root = document.documentElement
        const panel = document.querySelector('[data-controller~="lc-code-block"]')
        const canvas = document.createElement("canvas")
        canvas.width = canvas.height = 1
        const context = canvas.getContext("2d", { willReadFrequently: true })
        const luminance = (color) => {
          context.fillStyle = color
          context.fillRect(0, 0, 1, 1)
          return [...context.getImageData(0, 0, 1, 1).data]
            .slice(0, 3)
            .map((value) => {
              const channel = value / 255
              return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
            })
            .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0)
        }
        const colors = [...getComputedStyle(root)].filter((name) => name.startsWith("--syntax-"))
        const palettes = [...document.querySelectorAll('[name="palette"]')].map(
          (input) => input.value,
        )
        const pairs = []
        for (const mode of ["light", "dark"]) {
          if (mode === "dark") root.dataset.theme = "dark"
          else delete root.dataset.theme
          for (const choice of palettes) {
            if (choice === "original") delete root.dataset.palette
            else root.dataset.palette = choice
            const background = luminance(getComputedStyle(panel).backgroundColor)
            for (const color of colors) {
              const foreground = luminance(getComputedStyle(root).getPropertyValue(color))
              const ratio =
                (Math.max(background, foreground) + 0.05) /
                (Math.min(background, foreground) + 0.05)
              pairs.push({ mode, choice, color, ratio })
            }
          }
        }
        return {
          colors: colors.length,
          palettes: palettes.length,
          low: pairs.filter((pair) => pair.ratio < 4.5),
        }
      })
      expect(contrast.colors).toBeGreaterThan(0)
      expect(contrast.palettes).toBeGreaterThan(0)
      expect(contrast.low).toEqual([])
    })

    test("Example forms stay on the docs page", async ({ page }) => {
      await page.evaluate(() => {
        window.stayed = true
      })
      await page.locator("[data-example-preview] form").first().locator("button").click()
      await expect(page).toHaveURL(/\/components\/button(\.html)?$/)
      expect(await page.evaluate(() => window.stayed)).toBe(true)
    })

    test("Copied examples use the render API", async ({ page }) => {
      const sources = await page.locator("pre").allTextContents()
      expect(sources.some((source) => source.includes("lc_button_to"))).toBe(true)
    })

    test("Usage code is visible by default", async ({ page }) => {
      await expect(page.locator("#usage-code")).toBeVisible()
    })

    test("ERB code is syntax highlighted", async ({ page }) => {
      expect(await page.locator("#usage-code [data-syntax]").count()).toBeGreaterThan(0)
    })
  })

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 900 } })

    test("Home has no horizontal overflow on mobile", async ({ page }) => {
      await visit(page)
      const widths = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        window.innerWidth,
      ])
      expect(widths[0], JSON.stringify(widths)).toBeLessThanOrEqual(widths[1])
    })
  })
})

test.describe("docs page layout", () => {
  // Sidebars show on wide screens, and only beside pages that have a contents list.
  const pages = [
    { path: "/installation.html", sidebars: true, sections: true },
    { path: "/interface-design.html", sidebars: true, sections: true },
    { path: "/theming.html", sidebars: true, sections: true },
    { path: "/performance.html", sidebars: true, sections: true },
    { path: "/fast-pages.html", sidebars: true, sections: true },
    { path: "/forms.html", sidebars: true, sections: true },
    { path: "/requests.html", sidebars: true, sections: true },
    { path: "/turbo.html", sidebars: true, sections: true },
    { path: "/motion.html", sidebars: true, sections: true },
    { path: "/errors.html", sidebars: true, sections: true },
    { path: "/events.html", sidebars: true, sections: true },
    { path: "/testing.html", sidebars: true, sections: true },
    { path: "/browser-support.html", sidebars: true, sections: true },
    { path: "/components/button.html", sidebars: true, sections: true },
    { path: "/components/foundations.html", sidebars: true, sections: true },
  ]
  const open = async (page, path, width) => {
    await page.setViewportSize({ width, height: 1000 })
    await visit(page, path)
  }
  const measure = async (page, path, width) => {
    await open(page, path, width)
    return page.evaluate(() => {
      const main = document.querySelector("#main")
      const stack = main.querySelector("header").parentElement
      const heading = getComputedStyle(main.querySelector("h1"))
      const sections = [...main.querySelectorAll("section")].filter((section) =>
        !section.closest("[data-example-preview]") && section.querySelector(":scope > header > .lc-heading"),
      )
      const left = main.previousElementSibling
      const right = main.nextElementSibling
      const hasSidebars =
        left?.tagName === "ASIDE" &&
        right?.tagName === "ASIDE" &&
        left.offsetWidth > 0 &&
        right.offsetWidth > 0
      return {
        gutters: hasSidebars
          ? [
              main.getBoundingClientRect().left -
                left.querySelector("nav").getBoundingClientRect().right,
              right.querySelector("nav").getBoundingClientRect().left -
                main.getBoundingClientRect().right,
            ]
          : null,
        pageWidth: document.documentElement.scrollWidth,
        gap: getComputedStyle(stack).rowGap,
        title: [heading.fontSize, heading.lineHeight],
        sections: sections.map((section) => [
          getComputedStyle(section).rowGap,
          getComputedStyle(section.lastElementChild).rowGap,
        ]),
      }
    })
  }

  for (const { path, sidebars, sections } of pages) {
    for (const width of [1440, 390, 320]) {
      if (sidebars && width === 1440) {
        test(`${path} ${width}px: both navigation gutters match`, async ({ page }) => {
          const { gutters } = await measure(page, path, width)
          expect(gutters, "both sidebars show").not.toBe(null)
          expect(Math.abs(gutters[0] - gutters[1]), JSON.stringify(gutters)).toBeLessThan(1)
        })
      }

      test(`${path} ${width}px: docs fit the viewport`, async ({ page }) => {
        const { pageWidth } = await measure(page, path, width)
        expect(pageWidth).toBeLessThanOrEqual(width)
      })

      // A section is 32px on a phone and 48px from a 1040px screen.
      const sectionGap = width >= 1040 ? "48px" : "32px"
      test(`${path} ${width}px: sections share ${sectionGap} spacing`, async ({ page }) => {
        const { gap } = await measure(page, path, width)
        expect(gap).toBe(sectionGap)
      })

      test(`${path} ${width}px: page title uses the shared text role`, async ({ page }) => {
        const { title } = await measure(page, path, width)
        expect(title).toEqual(["30px", "36px"])
      })

      if (sections) {
        test(`${path} ${width}px: sections share 12px heading and 16px content gaps`, async ({
          page,
        }) => {
          const { sections } = await measure(page, path, width)
          expect(sections.length).toBeGreaterThan(0)
          expect(
            sections.filter(([heading, content]) => heading !== "12px" || content !== "16px"),
          ).toEqual([])
        })
      }
    }

    test(`${path}: spacing overrides reach the actual docs`, async ({ page }) => {
      await open(page, path, 320)
      const adjusted = await page.evaluate(() => {
        document.documentElement.style.setProperty("--spacing", "0.3125rem")
        const stack = document.querySelector("#main header").parentElement
        const section = [...document.querySelectorAll("#main section")].find((element) =>
          element.querySelector(":scope > header > .lc-heading"),
        )
        const gaps = [getComputedStyle(stack).rowGap]
        if (section)
          gaps.push(
            getComputedStyle(section).rowGap,
            getComputedStyle(section.lastElementChild).rowGap,
          )
        return gaps
      })
      expect(adjusted).toEqual(sections ? ["40px", "15px", "20px"] : ["40px"])
    })
  }
})

// The index is the heaviest work a docs page could do (a 250 KB download and about 100 ms of
// indexing on a phone), so a page load leaves it until the person reaches for search.
test("The docs search index downloads once the trigger is pointed at, not on page load", async ({
  page,
}) => {
  const asked = []
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/search.json") asked.push(request.url())
  })
  await visit(page, "installation")
  await page.evaluate(() => new Promise((resolve) => requestIdleCallback(resolve)))
  expect(asked).toEqual([])
  await page.getByRole("button", { name: "Search docs…" }).hover()
  await expect.poll(() => asked.length).toBe(1)
})

test.describe("what the docs search finds", () => {
  const input = (page) => page.getByRole("searchbox", { name: "Search documentation" })
  // The hrefs of the results on screen, best first.
  const visible = (page) =>
    page.evaluate(() =>
      [...document.querySelectorAll("dialog[open] [data-slot=search-result]")]
        .filter((result) => result.checkVisibility())
        .map((result) => result.getAttribute("href")),
    )

  test.beforeEach(async ({ page }) => {
    await visit(page, "installation")
    await page.getByRole("button", { name: "Search docs…" }).click()
    await expect(page.locator("dialog[open] [data-slot=search-result]").first()).toBeVisible()
  })

  test("An empty query lists the guide pages", async ({ page }) => {
    const hrefs = await visible(page)
    expect(hrefs.length).toBeGreaterThan(0)
    expect(
      hrefs.filter((href) => href.includes("#")),
      JSON.stringify(hrefs),
    ).toEqual([])
  })

  test("Typing a component name ranks its page first", async ({ page }) => {
    await input(page).fill("dialog")
    await expect.poll(async () => (await visible(page))[0]).toBe("/components/dialog")
  })

  test("Helpers appear alongside components", async ({ page }) => {
    await input(page).fill("dialog")
    await expect.poll(() => visible(page)).toContain("/components/dialog#lc_dialog")
  })

  test("Helper names match with underscores", async ({ page }) => {
    await input(page).fill("lc_button")
    await expect
      .poll(async () => (await visible(page)).some((href) => href.endsWith("#lc_button")))
      .toBe(true)
  })

  test("A typo still finds the component", async ({ page }) => {
    await input(page).fill("buton")
    await expect.poll(() => visible(page)).toContain("/components/button")
  })

  test("Words in a page's text find the section that holds them", async ({ page }) => {
    await input(page).fill("lazyLoadControllersFrom")
    await expect.poll(() => visible(page)).toContain("/installation#javascript")
  })

  test("A text match shows an excerpt with the words marked", async ({ page }) => {
    await input(page).fill("lazyLoadControllersFrom")
    await expect(
      page
        .locator("dialog[open] [data-slot=search-result] mark")
        .filter({ hasText: /lazyloadcontrollersfrom/i }),
    ).not.toHaveCount(0)
  })

  test("Helper options find the helper", async ({ page }) => {
    await input(page).fill("icon_position")
    await expect.poll(() => visible(page)).toContain("/components/button#lc_button")
  })
})

test.describe("the docs article", () => {
  test("its prose runs at the reading measure, not the width of the column", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await visit(page, "installation")
    const widths = await page.evaluate(() =>
      [...document.querySelectorAll('[data-slot="docs-shell-main"] .lc-section .lc-text')]
        .filter((text) => !text.closest("[data-example-preview]"))
        .map((text) => text.getBoundingClientRect().width),
    )
    expect(widths.length).toBeGreaterThan(0)
    // 65ch of 14px text is about 500px; the column is wider than 900px here.
    expect(Math.max(...widths), JSON.stringify(widths)).toBeLessThan(600)
  })
})
