import { expect, ready, test, visit } from "./support.js"

test.describe("table of contents", () => {
  const toc = "[data-slot=docs-shell-contents] [data-slot=toc]"
  const current = (page) =>
    page
      .locator(`${toc} [aria-current=location]`)
      .evaluateAll((links) => links.map((link) => link.hash))
  const contentsLink = (page, hash) => page.locator(`${toc} a[href="${hash}"]`)

  test("At the top of the page no section is current", async ({ page }) => {
    await visit(page, "components/avatar")
    await expect(page.locator(`${toc} a`).first()).toBeVisible()
    expect(await current(page)).toEqual([])
  })

  test("Opening a link to a section marks it current", async ({ page }) => {
    await page.goto("/components/avatar.html#example-1")
    await ready(page)
    await expect.poll(() => current(page)).toEqual(["#example-1"])
  })

  test("Clicking a contents link marks it current", async ({ page }) => {
    await visit(page, "components/avatar")
    await contentsLink(page, "#usage").click()
    await expect.poll(() => current(page)).toEqual(["#usage"])
  })

  test.describe("after scrolling to a section", () => {
    test.beforeEach(async ({ page }) => {
      await visit(page, "components/avatar")
      await page.locator("#examples").evaluate((section) => section.scrollIntoView())
      await page.mouse.wheel(0, 20)
    })

    test("Scrolling past a section marks it current", async ({ page }) => {
      await expect.poll(() => current(page)).toEqual(["#examples"])
    })

    test("The indicator covers the current link", async ({ page }) => {
      await expect(contentsLink(page, "#examples")).toHaveAttribute("aria-current", "location")
      // The indicator slides to the link, so its box matches once the slide ends.
      await expect
        .poll(() =>
          page.locator(toc).evaluate((nav) => {
            const bar = nav.querySelector("[data-slot=toc-indicator]").getBoundingClientRect()
            const link = nav.querySelector("[aria-current=location]").getBoundingClientRect()
            return Math.max(Math.abs(bar.top - link.top), Math.abs(bar.height - link.height))
          }),
        )
        .toBeLessThan(1)
    })
  })

  // The mark changes exactly where a click would put the section: under the scroll padding and its
  // scroll margin, 4px of slack. A pixel short of that line the section before is still current.
  test("A section becomes current as its top reaches its line, not a pixel before", async ({
    page,
  }) => {
    await visit(page, "components/avatar")
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = "auto"
    })
    const hashes = await page
      .locator(`${toc} a`)
      .evaluateAll((links) => links.map((link) => link.hash))
    for (const [index, hash] of hashes.slice(1, 3).entries()) {
      for (const [nudge, want] of [
        [1, hashes[index]],
        [0, hash],
      ]) {
        await page.evaluate(
          ([hash, nudge]) => {
            const target = document.querySelector(hash)
            const line =
              (Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) ||
                0) +
              (Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0) +
              4
            scrollBy(0, Math.round(target.getBoundingClientRect().top - line - nudge))
          },
          [hash, nudge],
        )
        await expect.poll(() => current(page)).toEqual([want])
      }
    }
  })

  test("A section that appears after the toc is followed too", async ({ page }) => {
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        document.querySelector("#examples").id = "examples-later"
      })
    })
    await visit(page, "components/avatar")
    await page.evaluate(() => {
      document.querySelector("#examples-later").id = "examples"
    })
    await page.locator("#examples").evaluate((section) => section.scrollIntoView())
    await page.mouse.wheel(0, 20)
    await expect.poll(() => current(page)).toEqual(["#examples"])
  })

  // A list that grows later (shirabe streams index links into its word page): a link added while
  // the page stands still is marked as soon as it arrives, with nothing scrolling to say so.
  test("A link added after the toc connects is followed at once", async ({ page }) => {
    await visit(page, "components/avatar")
    await contentsLink(page, "#examples").evaluate((link) => {
      const item = link.closest("li")
      window.removedItem = { item, parent: item.parentElement, next: item.nextElementSibling }
      item.remove()
    })
    await page.locator("#examples").evaluate((section) => section.scrollIntoView())
    await page.mouse.wheel(0, 20)
    await expect.poll(() => current(page)).not.toEqual([])
    expect(await current(page)).not.toContain("#examples")
    await page.evaluate(() => {
      const { item, parent, next } = window.removedItem
      parent.insertBefore(item, next)
    })
    await expect.poll(() => current(page)).toEqual(["#examples"])
  })

  test("A section near the end stays current once clicked", async ({ page }) => {
    await visit(page, "components/avatar")
    await contentsLink(page, "#api").click()
    await expect.poll(() => current(page)).toEqual(["#api"])
    // The click's scroll has arrived: the section is at its scroll margin, or the page is at its end.
    await expect
      .poll(() =>
        page.locator("#api").evaluate((section) => {
          const root = document.documentElement
          const margin =
            (Number.parseFloat(getComputedStyle(section).scrollMarginTop) || 0) +
            (Number.parseFloat(getComputedStyle(root).scrollPaddingTop) || 0)
          return (
            section.getBoundingClientRect().top <= margin + 4 ||
            root.scrollTop + innerHeight >= root.scrollHeight - 2
          )
        }),
      )
      .toBe(true)
    await expect.poll(() => current(page)).toEqual(["#api"])
  })

  test("At the end of the page one section is current", async ({ page }) => {
    await visit(page, "components/avatar")
    await contentsLink(page, "#api").click()
    await expect.poll(() => current(page)).toEqual(["#api"])
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    await expect
      .poll(() =>
        page.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 2),
      )
      .toBe(true)
    await expect(page.locator(`${toc} [aria-current=location]`)).toHaveCount(1)
  })
})

// lc_toc scroller: on its docs page: sections that scroll in a panel, the toc sticky beside them.
test.describe("a table of contents for a scrolling panel", () => {
  const panel = (page) => page.locator("#example-2-panel")
  const nav = (page) => page.getByRole("navigation", { name: "In this panel" })
  const current = (page) =>
    nav(page)
      .locator("[aria-current=location]")
      .evaluateAll((links) => links.map((link) => link.hash))
  // Scrolls the panel so the section's top sits by pixels above the panel's top edge.
  const scrollTo = (page, id, by) =>
    panel(page).evaluate(
      (box, [id, by]) => {
        const top = box.querySelector(id).getBoundingClientRect().top
        box.scrollTop += top - (box.getBoundingClientRect().top + box.clientTop) + by
      },
      [id, by],
    )

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/toc")
    await panel(page).evaluate((box) => {
      box.style.scrollBehavior = "auto"
    })
  })

  test("Scrolling the panel marks the section at its top", async ({ page }) => {
    expect(await current(page)).toEqual([])
    await scrollTo(page, "#example-2-lunch", 10)
    await expect.poll(() => current(page)).toEqual(["#example-2-lunch"])
    await scrollTo(page, "#example-2-lunch", -10)
    await expect.poll(() => current(page)).toEqual(["#example-2-morning"])
  })

  test("The page's own scroll leaves the mark where the panel has it", async ({ page }) => {
    await scrollTo(page, "#example-2-lunch", 10)
    await expect.poll(() => current(page)).toEqual(["#example-2-lunch"])
    await panel(page).evaluate((box) => scrollBy(0, box.getBoundingClientRect().top - 10))
    await panel(page).evaluate((box) => scrollBy(0, box.getBoundingClientRect().bottom))
    await expect.poll(() => current(page)).toEqual(["#example-2-lunch"])
  })

  test("At the panel's end its last section is current", async ({ page }) => {
    await panel(page).evaluate((box) => {
      box.scrollTop = box.scrollHeight
    })
    await expect.poll(() => current(page)).toEqual(["#example-2-evening"])
  })

  test("The toc is stuck while the panel has scrolled it to its top", async ({ page }) => {
    await expect(nav(page)).not.toHaveAttribute("data-lc-stuck")
    await scrollTo(page, "#example-2-lunch", 10)
    await expect(nav(page)).toHaveAttribute("data-lc-stuck", "")
    await panel(page).evaluate((box) => {
      box.scrollTop = 0
    })
    await expect(nav(page)).not.toHaveAttribute("data-lc-stuck")
  })

  test("A link moves focus to its section and the panel scrolls to it", async ({ page }) => {
    await nav(page).getByRole("link", { name: "Afternoon" }).click()
    await expect(page.locator("#example-2-afternoon")).toBeFocused()
    await expect.poll(() => current(page)).toEqual(["#example-2-afternoon"])
    // The page's toc keeps its own mark: the click scrolled the panel, not past the page's sections.
    await expect(page.locator("#example-2-afternoon")).toHaveAttribute("tabindex", "-1")
  })

  test("Enter on a link moves focus to its section, so Tab goes on from there", async ({
    page,
  }) => {
    await nav(page).getByRole("link", { name: "Lunch" }).focus()
    await page.keyboard.press("Enter")
    await expect(page.locator("#example-2-lunch")).toBeFocused()
    await expect.poll(() => current(page)).toEqual(["#example-2-lunch"])
  })
})

// lc_toc orientation: :horizontal on its docs page: section tabs in a row that sticks to the top of
// the panel that scrolls the sections.
test.describe("a table of contents as a row of section tabs", () => {
  const panel = (page) => page.locator("#example-3-panel")
  const nav = (page) => page.getByRole("navigation", { name: "Sections of this place" })
  const current = (page) =>
    nav(page)
      .locator("[aria-current=location]")
      .evaluateAll((links) => links.map((link) => link.hash))
  const scrollTo = (page, id) =>
    panel(page).evaluate((box, id) => {
      const section = box.querySelector(id)
      box.scrollTop += section.getBoundingClientRect().top - box.getBoundingClientRect().top - 60
    }, id)
  // Whether the underline sits under the current link, as wide as it and on its bottom edge.
  const underline = (page) =>
    nav(page).evaluate((element) => {
      const bar = element.querySelector("[data-slot=toc-indicator]").getBoundingClientRect()
      const link = element.querySelector("[aria-current=location]")?.getBoundingClientRect()
      // Within a pixel: the bar is placed from the link's rounded offsets.
      const near = (a, b) => Math.abs(a - b) <= 1
      return link
        ? near(bar.left, link.left) && near(bar.width, link.width) && near(bar.bottom, link.bottom)
        : false
    })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/toc")
    await panel(page).evaluate((box) => {
      box.style.scrollBehavior = "auto"
    })
    await panel(page).scrollIntoViewIfNeeded()
  })

  test("The links are one row and the underline slides under the section in view", async ({
    page,
  }) => {
    const tops = await nav(page)
      .getByRole("link")
      .evaluateAll((links) => links.map((link) => Math.round(link.getBoundingClientRect().top)))
    expect(new Set(tops).size).toBe(1)
    await scrollTo(page, "#example-3-photos")
    await expect.poll(() => current(page)).toEqual(["#example-3-photos"])
    await expect.poll(() => underline(page)).toBe(true)
    await scrollTo(page, "#example-3-reviews")
    await expect.poll(() => current(page)).toEqual(["#example-3-reviews"])
    await expect.poll(() => underline(page)).toBe(true)
  })

  test("A row too narrow for its links scrolls to keep the current one in view", async ({
    page,
  }) => {
    await panel(page).evaluate((box) => {
      box.style.width = "14rem"
    })
    await scrollTo(page, "#example-3-nearby")
    await expect.poll(() => current(page)).toEqual(["#example-3-nearby"])
    await expect
      .poll(() =>
        nav(page).evaluate((element) => {
          const link = element.querySelector("[aria-current=location]").getBoundingClientRect()
          const row = element.getBoundingClientRect()
          return element.scrollLeft > 0 && link.left >= row.left - 1 && link.right <= row.right + 1
        }),
      )
      .toBe(true)
  })

  test("A tap on a tab scrolls to its section without ringing it", async ({ page }) => {
    await nav(page).getByRole("link", { name: "Hours" }).click()
    const hours = page.locator("#example-3-hours")
    await expect(hours).toBeFocused()
    await expect(hours).not.toHaveCSS("outline-style", "solid")
    await expect.poll(() => current(page)).toEqual(["#example-3-hours"])
  })

  test("Overview stays current before the first heading, including on return to the top", async ({
    page,
  }) => {
    await panel(page).evaluate((box) => {
      const header = document.createElement("header")
      header.style.height = "8rem"
      box.prepend(header)
    })
    await expect(nav(page)).not.toHaveAttribute("data-lc-stuck")
    await expect.poll(() => current(page)).toEqual(["#example-3-overview"])
    await scrollTo(page, "#example-3-reviews")
    await expect.poll(() => current(page)).toEqual(["#example-3-reviews"])
    await panel(page).evaluate((box) => {
      box.scrollTop = 0
    })
    await expect.poll(() => current(page)).toEqual(["#example-3-overview"])
    await expect.poll(() => underline(page)).toBe(true)
  })

  test("A sticky title changes the section line after the sheet opens @LCUI-235-sticky", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ reducedMotion: "reduce" })
    await panel(page).evaluate((body) => {
      const sheet = document.createElement("div")
      sheet.className = "lc-snap-sheet lc-snap-sheet--until-lg"
      sheet.dataset.controller = "lc-snap-sheet"
      sheet.dataset.snap = "half"
      sheet.style.setProperty("--lc-snap-sheet-full", "32rem")
      sheet.innerHTML = '<button type="button" data-slot="snap-sheet-handle">Resize</button>'
      body.className = "lc-snap-sheet-body"
      body.dataset.slot = "snap-sheet-body"
      body.style.overflowAnchor = "none"
      const nav = body.querySelector("nav")
      nav.classList.remove("sticky")
      nav.dataset.action = "click->lc-snap-sheet#settle"
      nav.dataset.lcSnapSheetSnapParam = "full"
      const row = document.createElement("div")
      row.className = "sticky top-0"
      nav.before(row)
      row.append(nav)
      body.insertAdjacentHTML("afterbegin", '<header style="height: 8rem">Place</header>')
      sheet.append(body)
      document.body.append(sheet)
    })
    await ready(page)
    await expect(panel(page)).toHaveCSS("overflow-y", "hidden")
    await nav(page).getByRole("link", { name: "Hours" }).press("Enter")
    await expect(panel(page)).toHaveCSS("overflow-y", "auto")
    await expect(nav(page)).toHaveAttribute("data-lc-stuck", "")
    await expect(page.locator("#example-3-hours")).toBeFocused()
    await expect.poll(() => current(page)).toEqual(["#example-3-hours"])

    // The app adds a title above the tabs, keeping each heading's gap below the row.
    // Neither the tab list nor the sheet body changes size.
    await panel(page).evaluate((body) => {
      const row = body.querySelector("nav").parentElement
      row.insertAdjacentHTML("afterbegin", '<div style="height: 35px">Place</div>')
      for (const heading of body.querySelectorAll("h3")) {
        heading.style.scrollMarginTop = `${row.offsetHeight + 16}px`
      }
    })
    await page.locator("#example-3-photos").evaluate((target) => target.scrollIntoView())
    await expect
      .poll(() =>
        panel(page).evaluate((body) => {
          const photos = body.querySelector("#example-3-photos")
          return Math.round(
            photos.getBoundingClientRect().top -
              body.querySelector("nav").getBoundingClientRect().bottom,
          )
        }),
      )
      .toBe(16)
    await expect.poll(() => current(page)).toEqual(["#example-3-photos"])
    await expect.poll(() => underline(page)).toBe(true)
  })

  const settle = (page, overflow) =>
    panel(page).evaluate((box, overflow) => {
      box.style.overflowY = overflow
      document.dispatchEvent(new CustomEvent("lc-snap-sheet:snap", { bubbles: true }))
    }, overflow)

  test("A panel that clips, as a snap sheet's body does below full, still scrolls the sections", async ({
    page,
  }) => {
    await settle(page, "hidden")
    await scrollTo(page, "#example-3-reviews")
    await expect.poll(() => current(page)).toEqual(["#example-3-reviews"])
  })

  test("The scroller is found again when a snap sheet settles", async ({ page }) => {
    // The panel no longer scrolls: the sections go by with the page.
    await settle(page, "visible")
    await panel(page).evaluate((box) => {
      const top = box.querySelector("#example-3-nearby").getBoundingClientRect().top
      scrollBy({ top: top - 40, behavior: "instant" })
    })
    await expect.poll(() => current(page)).toEqual(["#example-3-nearby"])
  })
})
