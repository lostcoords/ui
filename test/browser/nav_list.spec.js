import { expect, tab, test, visit } from "./support.js"

// Five long labels at 320px, in English and Japanese: the dock fits its pill, no label is cut
// short with an ellipsis, Japanese words stay whole, and every cell is the same height. An
// English word too long for its cell hyphenates; a browser without an English hyphenation
// dictionary has nowhere to break it, so there the label check is skipped.
test.describe("a dock with long labels", () => {
  test.use({ viewport: { width: 320, height: 700 } })

  const labels = {
    en: ["Settlements", "Transactions", "Statistics", "Recurring", "Attachments"],
    ja: ["精算", "取引履歴", "統計情報", "メンバー一覧", "添付ファイル"],
  }
  const fit = async (page, lang) => {
    await visit(page, "components/nav_list")
    return page.evaluate(
      ({ lang, words }) => {
        const nav = document.querySelector("main nav.lc-nav-list--dock")
        const list = nav.querySelector("ul")
        while (list.children.length < words.length) {
          const copy = list.lastElementChild.cloneNode(true)
          copy.querySelector("a").removeAttribute("aria-current")
          list.append(copy)
        }
        nav.lang = lang
        const links = [...nav.querySelectorAll("a")]
        links.forEach((link, i) => {
          link.querySelector("span").textContent = words[i]
        })
        const probe = document.createElement("span")
        probe.lang = lang
        Object.assign(probe.style, { display: "inline-block", width: "3em", hyphens: "auto" })
        probe.textContent = "hyphenation"
        document.body.append(probe)
        const hyphenates = probe.scrollWidth <= probe.clientWidth + 1
        probe.remove()
        const box = nav.getBoundingClientRect()
        const heights = links.map((link) => link.getBoundingClientRect().height)
        return {
          hyphenates,
          inView: box.left >= 0 && box.right <= window.innerWidth,
          listFits: list.scrollWidth <= list.clientWidth + 1,
          labelsInside: links.every((link) => {
            const cell = link.getBoundingClientRect()
            const label = link.querySelector("span").getBoundingClientRect()
            return label.left >= cell.left - 0.5 && label.right <= cell.right + 0.5
          }),
          noEllipsis: links.every(
            (link) => getComputedStyle(link.querySelector("span")).textOverflow !== "ellipsis",
          ),
          equal: Math.max(...heights) - Math.min(...heights) < 1,
        }
      },
      { lang, words: labels[lang] },
    )
  }

  for (const lang of Object.keys(labels)) {
    test(`${lang}: a five-item dock with long labels fits its pill at 320, without an ellipsis, its cells one height`, async ({
      page,
    }) => {
      const result = await fit(page, lang)
      expect(result, JSON.stringify(result)).toMatchObject({
        inView: true,
        listFits: true,
        noEllipsis: true,
        equal: true,
      })
    })

    test(`${lang}: every label wraps inside its cell`, async ({ page }) => {
      const result = await fit(page, lang)
      test.skip(
        lang !== "ja" && !result.hyphenates,
        "this browser has no hyphenation dictionary for the language",
      )
      expect(result.labelsInside, JSON.stringify(result)).toBe(true)
    })
  }
})

test.describe("nav list layouts", () => {
  const row = "main nav.lc-nav-list--horizontal.lc-nav-list--fill:not(.lc-nav-list--dock)"
  const tabs = "main nav.lc-nav-list--underline"
  const dock = "main nav.lc-nav-list--dock"
  // Where anchor positioning works, the indicator's box is the current link's box; elsewhere the
  // current link paints its own mark and the indicator is hidden.
  const indicatorOnCurrent = (page, selector) =>
    expect
      .poll(() =>
        page.evaluate((selector) => {
          const nav = document.querySelector(selector)
          const mark = nav.querySelector("[data-slot=nav-list-indicator]")
          const current = nav.querySelector("[aria-current=page]").getBoundingClientRect()
          if (!(CSS.supports("anchor-name: --a") && CSS.supports("anchor-scope: all")))
            return getComputedStyle(mark).display === "none"
          const indicator = mark.getBoundingClientRect()
          return ["left", "top", "width", "height"].every(
            (side) => Math.abs(indicator[side] - current[side]) < 1,
          )
        }, selector),
      )
      .toBe(true)
  const anchored = (page) =>
    page.evaluate(() => CSS.supports("anchor-name: --a") && CSS.supports("anchor-scope: all"))
  const dockLayout = (page) =>
    page.evaluate((selector) => {
      const link = document.querySelector(`${selector} a`)
      const icon = link.querySelector("svg").getBoundingClientRect()
      const label = link.querySelector("span").getBoundingClientRect()
      const widths = [...document.querySelectorAll(`${selector} a`)].map(
        (a) => a.getBoundingClientRect().width,
      )
      return {
        iconBottom: icon.bottom,
        labelTop: label.top,
        height: link.getBoundingClientRect().height,
        widths,
      }
    }, dock)

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/nav_list")
  })

  test("the indicator covers the current link once placed", async ({ page }) => {
    await indicatorOnCurrent(page, row)
  })

  test("with the indicator placed the current link drops its own fill", async ({ page }) => {
    test.skip(!(await anchored(page)), "the current link keeps its own fill")
    await indicatorOnCurrent(page, row)
    await expect(page.locator(`${row} [aria-current=page]`)).toHaveCSS(
      "background-color",
      "rgba(0, 0, 0, 0)",
    )
  })

  test("clicking a link makes it current", async ({ page }) => {
    const activity = page.locator(`${row} a[href="#activity"]`)
    await activity.click()
    await expect(activity).toHaveAttribute("aria-current", "page")
  })

  test("the indicator slides to the clicked link", async ({ page }) => {
    const activity = page.locator(`${row} a[href="#activity"]`)
    const [from, to] = [
      (await page.locator(`${row} [aria-current=page]`).boundingBox()).x,
      (await activity.boundingBox()).x,
    ]
    // Every frame's left edge for half a second: some lie between the two links.
    const lefts = page.evaluate(
      (row) =>
        new Promise((done) => {
          const indicator = document.querySelector(`${row} > [data-slot=nav-list-indicator]`)
          const lefts = []
          const step = () => {
            lefts.push(indicator.getBoundingClientRect().left)
            lefts.length < 30 ? requestAnimationFrame(step) : done(lefts)
          }
          requestAnimationFrame(step)
        }),
      row,
    )
    await activity.click()
    await expect(activity).toHaveAttribute("aria-current", "page")
    const [low, high] = [Math.min(from, to) + 4, Math.max(from, to) - 4]
    expect((await lefts).filter((left) => left > low && left < high).length).toBeGreaterThan(2)
    await indicatorOnCurrent(page, row)
  })

  test("the indicator follows the current link right to left", async ({ page }) => {
    await page.evaluate(() => {
      document.documentElement.dir = "rtl"
    })
    const files = page.locator(`${row} a[href="#files"]`)
    await files.click()
    await expect(files).toHaveAttribute("aria-current", "page")
    await indicatorOnCurrent(page, row)
  })

  // The list says it has a current link (data-lc-current): a list rendered with none shows no
  // indicator until a link becomes current.
  test("a list with no current link shows its indicator once one is clicked", async ({ page }) => {
    await page.evaluate((row) => {
      const nav = document.querySelector(row).cloneNode(true)
      nav.id = "no-current"
      nav.removeAttribute("data-lc-current")
      for (const link of nav.querySelectorAll("a")) {
        link.removeAttribute("aria-current")
        link.removeAttribute("data-lc-nav-initial")
      }
      document.querySelector("main").append(nav)
    }, row)
    const nav = page.locator("#no-current")
    const shown = () =>
      nav.evaluate(
        (nav) => getComputedStyle(nav.querySelector("[data-slot=nav-list-indicator]")).display,
      )
    await expect(nav).not.toHaveAttribute("data-lc-current")
    expect(await shown()).toBe("none")
    await nav.locator('a[href="#activity"]').click()
    await expect(nav).toHaveAttribute("data-lc-current", "")
    await indicatorOnCurrent(page, "#no-current")
  })

  test("the dock stacks each icon above its label", async ({ page }) => {
    const layout = await dockLayout(page)
    expect(layout.iconBottom, JSON.stringify(layout)).toBeLessThanOrEqual(layout.labelTop + 1)
  })

  test("dock cells share the width", async ({ page }) => {
    const { widths } = await dockLayout(page)
    expect(Math.max(...widths) - Math.min(...widths), JSON.stringify(widths)).toBeLessThan(1)
  })

  test("dock links are at least 44px tall", async ({ page }) => {
    const { height } = await dockLayout(page)
    expect(height).toBeGreaterThanOrEqual(44)
  })

  // LAYOUT-18: the page stays, so its current link does too.
  test("a link that opens in a new tab is not marked current", async ({ page }) => {
    const activity = page.locator(`${row} a[href="#activity"]`)
    await activity.evaluate((link) => {
      link.target = "_blank"
      link.addEventListener("click", (event) => event.preventDefault())
    })
    await activity.click()
    await expect(activity).not.toHaveAttribute("aria-current", "page")
    await expect(page.locator(`${row} a[href="#overview"]`)).toHaveAttribute("aria-current", "page")
  })

  // LAYOUT-4: a scroller clips an outset ring.
  test("a row's links draw their focus ring inside", async ({ page }) => {
    const link = page.locator(`${tabs} a`).first()
    await link.focus()
    await tab(page)
    await tab(page, { shift: true })
    const offset = await link.evaluate((link) =>
      Number.parseFloat(getComputedStyle(link).outlineOffset),
    )
    expect(offset).toBeLessThan(0)
  })
})

// LAYOUT-5: a row too long for its place scrolls to its current link and fades the edges that
// have more to show, by its own scroll.
test.describe("a row that overflows", () => {
  test.use({ viewport: { width: 320, height: 700 } })

  test("the current link is in view and the edges fade", async ({ page }) => {
    await visit(page, "components/nav_list")
    const nav = page.locator("main nav.lc-nav-list--underline").last()
    await nav.evaluate((nav) => {
      const links = [...nav.querySelectorAll("a")]
      for (const link of links) link.removeAttribute("aria-current")
      links.at(-1).setAttribute("aria-current", "page")
      const copy = nav.cloneNode(true)
      copy.querySelector("[data-lc-nav-initial]")?.removeAttribute("data-lc-nav-initial")
      nav.replaceWith(copy)
    })
    const copy = page.locator("main nav.lc-nav-list--underline").last()
    await expect
      .poll(() =>
        copy.evaluate((nav) => {
          const [link, frame] = [nav.querySelector("[aria-current=page]"), nav].map((element) =>
            element.getBoundingClientRect(),
          )
          return nav.scrollLeft > 0 && link.right <= frame.right + 1
        }),
      )
      .toBe(true)
    const fades = () =>
      copy.evaluate((nav) => {
        const style = getComputedStyle(nav)
        // The link is revealed to within a pixel of the end, so the end fade may be a pixel wide.
        return CSS.supports("animation-timeline: scroll()")
          ? [
              style.getPropertyValue("--_lc-nav-fade-start"),
              Number.parseFloat(style.getPropertyValue("--_lc-nav-fade-end")) < 2,
            ]
          : ["32px", true]
      })
    await expect.poll(fades).toEqual(["32px", true])
  })
})

// lc_nav_list equal: and size: :sm on a horizontal underlined row, on its docs page.
test.describe("a row of tabs", () => {
  const widths = (page, label) =>
    page
      .getByRole("navigation", { name: label })
      .getByRole("link")
      .evaluateAll((links) => links.map((link) => link.getBoundingClientRect().width))

  test("equal: gives each link the same share of the row", async ({ page }) => {
    await visit(page, "components/nav_list")
    const shares = await widths(page, "Inbox")
    expect(shares.length).toBe(4)
    expect(Math.max(...shares) - Math.min(...shares)).toBeLessThan(1)
    const row = await page
      .getByRole("navigation", { name: "Inbox" })
      .evaluate((nav) => nav.getBoundingClientRect().width)
    expect(shares.reduce((sum, width) => sum + width, 0)).toBeCloseTo(row, 0)
  })

  test("size: :sm fits four tabs in a phone's width, with no sideways scroll", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 700 })
    await visit(page, "components/nav_list")
    const nav = page.getByRole("navigation", { name: "Place sections" })
    const fits = await nav.evaluate((element) => ({
      scrolls: element.scrollWidth > element.clientWidth,
      padding: getComputedStyle(element.querySelector("a")).paddingInlineStart,
    }))
    expect(fits.scrolls).toBe(false)
    expect(Number.parseFloat(fits.padding)).toBeLessThan(
      await page
        .getByRole("navigation", { name: "Inbox" })
        .evaluate((element) =>
          Number.parseFloat(getComputedStyle(element.querySelector("a")).paddingInlineStart),
        ),
    )
  })
})

// A nav list inside the frame it swaps is a new element after each render. Its indicator starts
// where the last one stood and slides to the new current link; the content swaps at once.
test.describe("a nav list in a frame that swaps", () => {
  test.use({ viewport: { width: 1000, height: 700 } })

  const indicator = (page) => page.locator("#example-4-tabs [data-slot=nav-list-indicator]")
  const answer = (page, current) =>
    page.route(`**/components/nav_list?tab=${current}`, async (route) => {
      const html = await page.evaluate((current) => {
        const frame = document.getElementById("example-4-frame").cloneNode(true)
        for (const name of ["src", "busy", "aria-busy", "data-lc-pending", "complete"])
          frame.removeAttribute(name)
        for (const link of frame.querySelectorAll("a")) {
          link.removeAttribute("data-lc-nav-initial")
          if (link.href.endsWith(`tab=${current}`)) link.setAttribute("aria-current", "page")
          else link.removeAttribute("aria-current")
        }
        frame.querySelector("p").textContent = `The ${current}.`
        return `<!doctype html><html><body>${frame.outerHTML}</body></html>`
      }, current)
      await route.fulfill({ contentType: "text/html", body: html })
    })
  // Samples the new indicator's left edge, a frame at a time, from the press until it rests.
  const sample = (page) =>
    page.evaluate(() => {
      window.lefts = []
      const step = () => {
        const element = document.querySelector("#example-4-tabs [data-slot=nav-list-indicator]")
        if (element) window.lefts.push(element.getBoundingClientRect().left)
        if (window.lefts.length < 90) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    })

  test("slides from the last link to the new one while the content swaps at once", async ({
    page,
  }) => {
    await visit(page, "components/nav_list")
    const anchored = await page.evaluate(
      () => CSS.supports("anchor-name: --a") && CSS.supports("anchor-scope: all"),
    )
    test.skip(!anchored, "without anchor-scope the indicator moves to the new link at once")
    await answer(page, "stats")
    const from = (await indicator(page).boundingBox()).x
    await sample(page)
    await page.locator("#example-4-tabs").getByRole("link", { name: "Stats" }).click()
    await expect(page.locator("#example-4-frame p")).toHaveText("The stats.")
    await expect(page.locator("#example-4-tabs [aria-current=page]")).toHaveText("Stats")
    const to = (await page.locator("#example-4-tabs [aria-current=page]").boundingBox()).x
    await expect.poll(() => page.evaluate(() => window.lefts.length)).toBeGreaterThan(89)
    const lefts = await page.evaluate(() => window.lefts)
    const moving = lefts.filter((left) => left > from + 4 && left < to - 4)
    expect(moving.length).toBeGreaterThan(2)
    expect(Math.abs(lefts.at(-1) - to)).toBeLessThan(6)
  })

  test("doesn't slide under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/nav_list")
    await answer(page, "stats")
    const from = (await indicator(page).boundingBox()).x
    await sample(page)
    await page.locator("#example-4-tabs").getByRole("link", { name: "Stats" }).click()
    await expect(page.locator("#example-4-frame p")).toHaveText("The stats.")
    await expect.poll(() => page.evaluate(() => window.lefts.length)).toBeGreaterThan(89)
    const to = (await page.locator("#example-4-tabs [aria-current=page]").boundingBox()).x
    const lefts = await page.evaluate(() => window.lefts)
    expect(lefts.filter((left) => left > from + 4 && left < to - 4)).toHaveLength(0)
  })
})
