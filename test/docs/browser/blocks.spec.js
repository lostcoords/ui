import { expect, test, visit } from "../../browser/support.js"

test.describe("blocks", () => {
  test.use({ viewport: { width: 1440, height: 1000 } })

  // Opens a block's page and waits for its preview: the frame's own controllers load after the page's.
  const openBlock = async (page, id, title) => {
    await visit(page, `blocks/${id}`)
    await expect(
      page.locator('#palette-picker-trigger[aria-label^="Color palette:"]'),
    ).toBeVisible()
    const selector = `iframe[title="${title} interactive preview"]`
    const content = await (await page.locator(selector).elementHandle()).contentFrame()
    await content.waitForFunction(() => {
      const application = window.Stimulus
      if (!application || document.readyState !== "complete") return false
      return [...document.querySelectorAll("[data-controller]")].every((element) =>
        element.dataset.controller
          .split(/\s+/)
          .filter(Boolean)
          .every((name) => application.getControllerForElementAndIdentifier(element, name)),
      )
    })
    return page.frameLocator(selector)
  }
  const frameWidth = (frame) => frame.locator("body").evaluate(() => innerWidth)
  const openMobile = async (page, id, title) => {
    const frame = await openBlock(page, id, title)
    await page.getByRole("button", { name: "Mobile", exact: true }).click()
    await expect.poll(() => frameWidth(frame)).toBe(390)
    return frame
  }

  test("Blocks index opens", async ({ page }) => {
    await visit(page, "blocks")
    await expect(page.getByRole("heading", { name: "Blocks", exact: true })).toBeVisible()
  })

  for (const [id, title, files] of [
    ["application_header", "Application header", 1],
    ["mobile_navigation", "Mobile navigation", 2],
    ["section_tabs", "Section tabs", 1],
  ]) {
    test(`${title} exposes its ${files} example files`, async ({ page }) => {
      await openBlock(page, id, title)
      await expect(page.locator("pre")).toHaveCount(files)
    })

    test(`${title} has a real mobile preview viewport`, async ({ page }) => {
      const frame = await openBlock(page, id, title)
      await page.getByRole("button", { name: "Mobile", exact: true }).click()
      await expect.poll(() => frameWidth(frame)).toBe(390)
    })

    test(`${title} fits the mobile viewport`, async ({ page }) => {
      const frame = await openMobile(page, id, title)
      const widths = await frame.locator("html").evaluate((node) => [node.scrollWidth, innerWidth])
      expect(widths[0]).toBeLessThanOrEqual(widths[1])
    })

    test(`${title} follows the documentation theme`, async ({ page }) => {
      const frame = await openMobile(page, id, title)
      const theme = () => page.locator("html").getAttribute("data-theme")
      const before = await theme()
      await page.getByRole("button", { name: /Switch to (light|dark) theme/ }).click()
      await expect.poll(theme).not.toBe(before)
      await expect.poll(() => frame.locator("html").getAttribute("data-theme")).toBe(await theme())
    })

    test(`${title} restores the desktop preview`, async ({ page }) => {
      const frame = await openMobile(page, id, title)
      await page.getByRole("button", { name: "Desktop", exact: true }).click()
      await expect.poll(() => frameWidth(frame)).toBeGreaterThan(390)
    })
  }

  test("Mobile header menu dismisses with Escape", async ({ page }) => {
    const frame = await openMobile(page, "application_header", "Application header")
    const menu = frame.getByRole("button", { name: "Workspace menu", exact: true })
    await menu.click()
    await expect(frame.getByRole("menu", { name: "Workspace menu", exact: true })).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(menu).toHaveAttribute("aria-expanded", "false")
  })

  test.describe("mobile navigation", () => {
    const openPreview = (page) => openMobile(page, "mobile_navigation", "Mobile navigation")

    test("Bottom navigation switches content", async ({ page }) => {
      const frame = await openPreview(page)
      await frame.getByRole("link", { name: "Notes", exact: true }).click()
      await expect(frame.getByLabel("Capture a thought")).toBeVisible()
    })

    test("Action stack dismisses with Escape", async ({ page }) => {
      const frame = await openPreview(page)
      const create = frame.getByRole("button", { name: "Create something", exact: true })
      await create.focus()
      await page.keyboard.press("Enter")
      await expect(frame.getByRole("menuitem", { name: "New project", exact: true })).toBeVisible()
      await page.keyboard.press("Escape")
      await expect(create).toHaveAttribute("aria-expanded", "false")
    })

    test("Quick action creates a local draft", async ({ page }) => {
      const frame = await openPreview(page)
      await frame.getByRole("button", { name: "Create something", exact: true }).click()
      await frame.getByRole("menuitem", { name: "New project", exact: true }).click()
      await expect(
        frame.getByRole("heading", { name: "Untitled project", exact: true }),
      ).toBeVisible()
    })
  })
})
