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

// lc_toc root: on its docs page: sections that scroll in a panel, the toc sticky beside them.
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
