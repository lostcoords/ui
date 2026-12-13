import { expect, test, visit } from "./support.js"

// Each example has an ERB tab and a TSX tab. The reader's pick is kept for every page, and shows from the
// first paint.
test.describe("the TSX tab", () => {
  const code = (page, renderer) => page.locator(`#example-0 [data-renderer-panel=${renderer}] pre`)

  test("shows ERB first, and the TSX of the same example after a press on TSX", async ({
    page,
  }) => {
    await visit(page, "components/button")
    await expect(code(page, "erb")).toBeVisible()
    await expect(code(page, "tsx")).toBeHidden()
    await expect(code(page, "erb")).toContainText("lc_button")

    await page
      .locator("#example-0 [data-renderer-panel=erb]")
      .getByRole("button", { name: "TSX", exact: true })
      .click()
    await expect(code(page, "tsx")).toBeVisible()
    await expect(code(page, "erb")).toBeHidden()
    await expect(code(page, "tsx")).toContainText("<LcButton>Create project</LcButton>")
    await expect(
      page
        .locator("#example-0 [data-renderer-panel=tsx]")
        .getByRole("button", { name: "TSX", exact: true }),
    ).toHaveAttribute("aria-pressed", "true")
    await expect(
      page
        .locator("#example-0 [data-renderer-panel=tsx]")
        .getByRole("button", { name: "TSX", exact: true }),
    ).toBeFocused()
  })

  test("keeps the switch that was pressed where it was on the screen", async ({ page }) => {
    await visit(page, "components/button")
    const erb = page
      .locator("#example-1 [data-renderer-panel=erb]")
      .getByRole("button", { name: "TSX", exact: true })
    await erb.scrollIntoViewIfNeeded()
    const before = (await erb.boundingBox()).y
    await erb.click()
    const after = await page
      .locator("#example-1 [data-renderer-panel=tsx]")
      .getByRole("button", { name: "TSX", exact: true })
      .boundingBox()
    expect(Math.abs(after.y - before)).toBeLessThan(2)
  })

  test("the choice stays for the next load and for another page, and nothing moves as the page loads", async ({
    page,
  }) => {
    await visit(page, "components/button")
    await page
      .locator("#example-0 [data-renderer-panel=erb]")
      .getByRole("button", { name: "TSX", exact: true })
      .click()
    expect(await page.evaluate(() => localStorage.getItem("lostcoords-ui:renderer"))).toBe("tsx")

    await page.addInitScript(() => {
      window.__shifts = 0
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          if (!entry.hadRecentInput) window.__shifts += entry.value
      }).observe({ type: "layout-shift", buffered: true })
    })
    await visit(page, "components/card")
    await expect(page.locator("html")).toHaveAttribute("data-renderer", "tsx")
    await expect(code(page, "tsx")).toBeVisible()
    await expect(code(page, "erb")).toBeHidden()
    // Two frames: any shift from applying the stored choice has been recorded by then.
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    )
    expect(await page.evaluate(() => window.__shifts)).toBe(0)

    await page
      .locator("#example-0 [data-renderer-panel=tsx]")
      .getByRole("button", { name: "ERB", exact: true })
      .click()
    await expect(page.locator("html")).not.toHaveAttribute("data-renderer", "tsx")
    expect(await page.evaluate(() => localStorage.getItem("lostcoords-ui:renderer"))).toBe("erb")
  })

  test("spells the props table for the tab", async ({ page }) => {
    await visit(page, "components/button")
    const names = page
      .locator("#api [data-renderer-panel=erb] td")
      .filter({ hasText: /^icon_position$/ })
    const camel = page
      .locator("#api [data-renderer-panel=tsx] td")
      .filter({ hasText: /^iconPosition$/ })
    await expect(names.first()).toBeVisible()
    await expect(camel.first()).toBeHidden()
    await page
      .locator("#usage [data-renderer-panel=erb]")
      .getByRole("button", { name: "TSX", exact: true })
      .click()
    await expect(camel.first()).toBeVisible()
    await expect(names.first()).toBeHidden()
    await expect(page.locator("#api [data-renderer-panel=tsx] pre").first()).toContainText(
      'iconPosition = "start"',
    )
  })

  test("says why an example has no TSX", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("lostcoords-ui:renderer", "tsx"))
    await visit(page, "components/toggle_group")
    await expect(page.locator("#example-0 [data-renderer-panel=tsx] pre")).toContainText(
      "No TSX spelling yet",
    )
  })
})
