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

  // The current link grows bolder when selected, which can move its edge. Compare the
  // indicator with the link marked current in each frame, until it rests for three frames.
  const indicatorOffsets = (page, selector, link) =>
    page.evaluate(
      ({ selector, link }) =>
        new Promise((done) => {
          const list = document.querySelector(selector)
          const indicator = list.querySelector("[data-slot=nav-list-indicator]")
          const target = list.querySelector(`a[href="${link}"]`)
          const offsets = []
          let last
          let still = 0
          const step = () => {
            const current = list.querySelector("[aria-current=page]")
            const left = indicator.getBoundingClientRect().left
            offsets.push(Math.abs(left - current.getBoundingClientRect().left))
            const resting =
              current === target && indicator.getAnimations().length === 0 && left === last
            last = left
            still = resting ? still + 1 : 0
            still >= 3 || offsets.length > 600 ? done(offsets) : requestAnimationFrame(step)
          }
          requestAnimationFrame(step)
        }),
      { selector, link },
    )

  // LCUI-86: a tab bar is usually replaced by what its link starts, so a slide would be cut off and
  // jump; the indicator is at the link in the frame that marks it.
  test("the indicator switches to the clicked link at once", async ({ page }) => {
    test.skip(!(await anchored(page)), "the current link paints its own mark")
    const activity = page.locator(`${row} a[href="#activity"]`)
    const seen = indicatorOffsets(page, row, "#activity")
    await activity.click()
    await expect(activity).toHaveAttribute("aria-current", "page")
    expect(Math.max(...(await seen))).toBeLessThan(2)
  })

  test.describe("slide: true", () => {
    const slide = "main nav.lc-nav-list--slide"
    test("the indicator slides to the clicked link using only a transform", async ({ page }) => {
      test.skip(!(await anchored(page)), "the current link paints its own mark")
      // Sample the real animation at known times. Under load an entire slide can
      // finish between two animation frames or before the click returns.
      const { from, to, frames, properties } = await page.locator(slide).evaluate((list) => {
        const indicator = list.querySelector("[data-slot=nav-list-indicator]")
        const files = list.querySelector('a[href="#files"]')
        const from = indicator.getBoundingClientRect().left
        const to = files.getBoundingClientRect().left
        files.click()
        const [animation] = indicator.getAnimations()
        animation.pause()
        const { duration } = animation.effect.getTiming()
        const frames = [0.1, 0.2, 0.3].map((fraction) => {
          animation.currentTime = duration * fraction
          return indicator.getBoundingClientRect().left
        })
        const properties = animation.effect
          .getKeyframes()
          .flatMap((frame) => Object.keys(frame))
          .filter((name) => !["offset", "easing", "composite", "computedOffset"].includes(name))
        animation.play()
        return { from, to, frames, properties }
      })
      expect(properties).toEqual(["transform", "transform"])
      const progress = frames.map((left) => (left - from) / (to - from))
      expect(progress[0]).toBeGreaterThan(0)
      expect(progress[1]).toBeGreaterThan(progress[0])
      expect(progress[2]).toBeGreaterThan(progress[1])
      expect(progress[2]).toBeLessThan(1)
      await expect(page.locator(`${slide} a[href="#files"]`)).toHaveAttribute(
        "aria-current",
        "page",
      )
      await indicatorOnCurrent(page, slide)
    })

    test("it is at the link at once under reduced motion", async ({ page }) => {
      test.skip(!(await anchored(page)), "the current link paints its own mark")
      await page.emulateMedia({ reducedMotion: "reduce" })
      const files = page.locator(`${slide} a[href="#files"]`)
      const seen = indicatorOffsets(page, slide, "#files")
      await files.click()
      await expect(files).toHaveAttribute("aria-current", "page")
      expect(Math.max(...(await seen))).toBeLessThan(2)
    })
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

test.describe("sidebar dock", () => {
  for (const lang of ["en", "ja"]) {
    test(`${lang}: resizing keeps one set of destinations, focus and the current page`, async ({
      page,
    }) => {
      await page.emulateMedia(
        lang === "ja" ? { colorScheme: "dark", reducedMotion: "reduce" } : { colorScheme: "light" },
      )
      await visit(page, "components/nav_list")
      const nav = page.getByRole("navigation", { name: "Library" })
      // Use the viewport rather than the transformed preview. Leave only this dock
      // so another example cannot reserve bottom room on its behalf.
      await nav.evaluate((node, lang) => {
        document.querySelector("main nav.lc-nav-list--dock").remove()
        document.body.append(node)
        if (lang !== "ja") return
        node.lang = lang
        const words = ["ホーム", "新着", "検索", "保存", "自分"]
        node.querySelectorAll("a").forEach((link, index) => {
          link.querySelector("span").textContent = words[index]
          link.setAttribute("aria-label", index === 2 ? "検索する本" : words[index])
        })
      }, lang)
      const links = nav.getByRole("link")
      await links.nth(1).focus()
      await tab(page)
      const find = nav.getByRole("link", { name: lang === "ja" ? "検索する本" : "Find books" })
      for (const width of [320, 390, 768, 1200, 320]) {
        await page.setViewportSize({ width, height: 760 })
        const dock = width < 768
        await expect(nav).toHaveCSS("position", dock ? "fixed" : "relative")
        await expect(links).toHaveCount(5)
        await expect(nav.locator("[aria-current]")).toHaveAttribute("href", "#home")
        await expect(find).toBeFocused()
        const boxes = await links.evaluateAll((nodes) =>
          nodes.map((link) => {
            const box = link.getBoundingClientRect()
            const label = link.querySelector("span").getBoundingClientRect()
            return {
              top: box.top,
              width: box.width,
              fits: label.left >= box.left - 1 && label.right <= box.right + 1,
            }
          }),
        )
        expect(boxes.every((box) => box.fits && box.width >= 44)).toBe(true)
        expect(new Set(boxes.map((b) => b.top)).size).toBe(dock ? 1 : 5)
        const room = await page
          .locator("body")
          .evaluate((body) => parseFloat(getComputedStyle(body).paddingBottom))
        if (dock) expect(room).toBeGreaterThanOrEqual(760 - boxes[0].top)
        else expect(room).toBe(0)
      }
    })
  }
})
