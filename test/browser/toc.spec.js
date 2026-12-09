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
