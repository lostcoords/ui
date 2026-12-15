import { assertStableLayout } from "../../lib/lostcoords/ui/test/testing.mjs"
import { expect, ready, test, visit } from "./support.js"

// One switch in the header sets the host (Rails or TypeScript) for every page, and each example's tabs
// follow it. The choice is kept, and shows from the first paint.
test.describe("the host switch", () => {
  const code = (page, host) => page.locator(`#example-0 [data-host-source=${host}] pre`)
  const tab = (page, example, name) =>
    page.locator(`#${example}`).getByRole("tab", { name, exact: true })
  const picker = (page, name) => page.getByRole("radio", { name })

  test("shows Rails first, and the TypeScript of the same example after a press on a tab", async ({
    page,
  }) => {
    await visit(page, "components/button")
    await expect(page.locator("html")).toHaveAttribute("data-host", "rails")
    await expect(code(page, "rails")).toBeVisible()
    await expect(code(page, "typescript")).toBeHidden()
    await expect(code(page, "rails")).toContainText("lc_button")

    await tab(page, "example-0", "TypeScript").click()
    await expect(code(page, "typescript")).toBeVisible()
    await expect(code(page, "rails")).toBeHidden()
    await expect(code(page, "typescript")).toContainText("<LcButton>Create project</LcButton>")
    await expect(tab(page, "example-0", "TypeScript")).toHaveAttribute("aria-selected", "true")
    await expect(tab(page, "example-0", "TypeScript")).toBeFocused()
    // Every other block follows it.
    await expect(page.locator("#example-1 [data-host-source=typescript] pre")).toBeVisible()
  })

  test("a block's tabs move with the arrow keys", async ({ page }) => {
    await visit(page, "components/button")
    await tab(page, "example-0", "Rails").focus()
    await page.keyboard.press("ArrowRight")
    await expect(page.locator("html")).toHaveAttribute("data-host", "typescript")
    await expect(tab(page, "example-0", "TypeScript")).toBeFocused()
    await page.keyboard.press("ArrowLeft")
    await expect(page.locator("html")).toHaveAttribute("data-host", "rails")
  })

  test("the code scrolls, and the header of its block stays", async ({ page }) => {
    await visit(page, "components/button")
    const block = page.locator("#example-0-code")
    const before = (await block.locator("[role=tablist]").boundingBox()).x
    await block
      .locator("pre")
      .first()
      .evaluate((pre) => (pre.scrollLeft = 200))
    expect((await block.locator("[role=tablist]").boundingBox()).x).toBe(before)
  })

  test("the Installation picker sets every example, and a tab sets the picker", async ({
    page,
  }) => {
    await visit(page, "installation")
    await picker(page, "TypeScript").check({ force: true })
    await visit(page, "components/button")
    await expect(page.locator("html")).toHaveAttribute("data-host", "typescript")
    await expect(code(page, "typescript")).toBeVisible()
    await expect(page.locator("#example-1 [data-host-source=typescript] pre")).toBeVisible()
    await expect(page.locator("#example-1 [data-host-source=rails] pre")).toBeHidden()

    await tab(page, "example-0", "Rails").click()
    await expect(page.locator("html")).toHaveAttribute("data-host", "rails")
    await visit(page, "installation")
    await expect(picker(page, "Rails")).toBeChecked()
  })

  test("keeps the switch that was pressed where it was on the screen", async ({ page }) => {
    await visit(page, "components/button")
    const rails = tab(page, "example-1", "TypeScript")
    await rails.scrollIntoViewIfNeeded()
    const before = (await rails.boundingBox()).y
    await rails.click()
    const after = await tab(page, "example-1", "TypeScript").boundingBox()
    expect(Math.abs(after.y - before)).toBeLessThan(2)
  })

  test("the choice stays for the next load and for another page, and nothing moves as the page loads", async ({
    page,
  }) => {
    await visit(page, "components/button")
    await tab(page, "example-0", "TypeScript").click()
    expect(await page.evaluate(() => localStorage.getItem("lostcoords-ui:host"))).toBe("typescript")

    await page.addInitScript(() => {
      window.__shifts = 0
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          if (!entry.hadRecentInput) window.__shifts += entry.value
      }).observe({ type: "layout-shift", buffered: true })
    })
    await visit(page, "components/card")
    await expect(page.locator("html")).toHaveAttribute("data-host", "typescript")
    await expect(code(page, "typescript")).toBeVisible()
    await expect(code(page, "rails")).toBeHidden()
    // Two frames: any shift from applying the stored choice has been recorded by then.
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    )
    expect(await page.evaluate(() => window.__shifts)).toBe(0)

    await tab(page, "example-0", "Rails").click()
    await expect(page.locator("html")).toHaveAttribute("data-host", "rails")
    expect(await page.evaluate(() => localStorage.getItem("lostcoords-ui:host"))).toBe("rails")
  })

  test("an arriving contents column keeps the page's header in place", async ({ page }) => {
    await visit(page, "components/card")
    const shell = page.locator("[data-slot=docs-shell]")
    await expect(shell).toHaveAttribute("data-lc-docs-contents", "true")
    const contents = await shell.locator("[data-slot=docs-shell-contents]").elementHandle()
    await contents.evaluate((element) => element.remove())

    // The parser can paint the main before it has received the contents that follow it.
    await assertStableLayout(
      page,
      () =>
        contents.evaluate((element) =>
          document.querySelector("[data-slot=docs-shell]").append(element),
        ),
      { elements: ["#main", "#main header nav[data-slot=pager]"] },
    )
  })

  test("?host= deep-links, and the old stored tsx choice carries over", async ({ page }) => {
    await visit(page, "components/button")
    await page.goto("/components/button?host=typescript")
    await ready(page)
    await expect(page.locator("html")).toHaveAttribute("data-host", "typescript")
    expect(await page.evaluate(() => localStorage.getItem("lostcoords-ui:host"))).toBe("typescript")

    await page.evaluate(() => {
      localStorage.removeItem("lostcoords-ui:host")
      localStorage.setItem("lostcoords-ui:renderer", "tsx")
    })
    await visit(page, "components/card")
    await expect(page.locator("html")).toHaveAttribute("data-host", "typescript")
    expect(await page.evaluate(() => localStorage.getItem("lostcoords-ui:renderer"))).toBeNull()
  })

  test("spells the props table for the host", async ({ page }) => {
    await visit(page, "components/button")
    const names = page
      .locator("#api [data-host-panel=rails] td")
      .filter({ hasText: /^icon_position$/ })
    const camel = page
      .locator("#api [data-host-panel=typescript] td")
      .filter({ hasText: /^iconPosition$/ })
    await expect(names.first()).toBeVisible()
    await expect(camel.first()).toBeHidden()
    await tab(page, "usage", "TypeScript").click()
    await expect(camel.first()).toBeVisible()
    await expect(names.first()).toBeHidden()
    await expect(page.locator("#api [data-host-source=typescript] pre").first()).toContainText(
      'iconPosition="start"',
    )
  })

  test("says why a Turbo-only example has no TSX", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("lostcoords-ui:host", "typescript"))
    await visit(page, "components/lazy_frame")
    await expect(page.locator("#example-3 [data-host-source=typescript] pre")).toContainText(
      "Turbo only",
    )
  })

  test.describe("the Installation picker", () => {
    const html = (page) => page.locator("html")
    const urlHost = (page) => new URL(page.url()).searchParams.get("host")
    // Every code block of the page follows: none of the other host's shows, and the chosen host's do.
    const follows = async (page, host) => {
      const other = host === "rails" ? "typescript" : "rails"
      await expect(html(page)).toHaveAttribute("data-host", host)
      await expect(page.locator(`main [data-host-panel=${host}] pre`).first()).toBeVisible()
      await expect(page.locator(`main [data-host-panel=${other}] pre`).first()).toBeHidden()
      expect(await page.locator(`main [data-host-panel=${other}] pre:visible`).count()).toBe(0)
      expect(await page.evaluate(() => localStorage.getItem("lostcoords-ui:host"))).toBe(host)
      expect(urlHost(page)).toBe(host)
    }

    // The card as a person presses it, with the pointer on its label: no forcing past what covers it.
    const card = (page, name) => page.locator("label", { has: picker(page, name) })

    test("a click picks the host, and the address and the page follow without a history entry", async ({
      page,
    }) => {
      await visit(page, "installation")
      const history = await page.evaluate(() => window.history.length)
      await card(page, "TypeScript").click()
      await follows(page, "typescript")
      await card(page, "Rails").click()
      await follows(page, "rails")
      expect(await page.evaluate(() => window.history.length)).toBe(history)
    })

    test("the arrow keys pick the host", async ({ page }) => {
      await visit(page, "installation")
      await picker(page, "Rails").focus()
      await page.keyboard.press("ArrowDown")
      await follows(page, "typescript")
      await expect(picker(page, "TypeScript")).toBeChecked()
      await page.keyboard.press("ArrowUp")
      await follows(page, "rails")
    })

    test("?host= on load picks the host", async ({ page }) => {
      await visit(page, "installation")
      await page.goto("/installation?host=typescript")
      await ready(page)
      await follows(page, "typescript")
      await expect(picker(page, "TypeScript")).toBeChecked()
    })
  })
})
