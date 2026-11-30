import { expect, settled, test, visit } from "./support.js"

test.describe("a text popover opened with Enter", () => {
  const trigger = (page) => page.getByRole("button", { name: "Project details", exact: true })
  const openWithEnter = async (page) => {
    await trigger(page).focus()
    await page.keyboard.press("Enter")
    await expect(page.getByRole("dialog", { name: "Design system" })).toBeVisible()
  }

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/popover")
  })

  test("A text popover receives keyboard focus", async ({ page }) => {
    await openWithEnter(page)
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.getAttribute("role")))
      .toBe("dialog")
  })

  test("Escape closes the popover", async ({ page }) => {
    await openWithEnter(page)
    await page.keyboard.press("Escape")
    await expect(trigger(page)).toHaveAttribute("aria-expanded", "false")
  })
})

test.describe("a panel-only popover", () => {
  const row = (page) => page.getByText("Tap anywhere on the row").first()
  const panel = (page) => page.locator('[data-slot=popover][aria-label="How to pay Alex"]').first()

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/popover")
  })

  test("A panel-only popover opens from its host row", async ({ page }) => {
    await row(page).click()
    await expect(panel(page)).toBeVisible()
  })

  test("A second row click closes it", async ({ page }) => {
    await row(page).click()
    await expect(panel(page)).toBeVisible()
    await row(page).click({ force: true })
    await expect(panel(page)).not.toHaveAttribute("data-open")
  })
})

// A native popover menu gets the popover shell's enter pose from :popover-open.
test.describe("a native popover in the popover shell", () => {
  // Shows the popover and reads its scale in the same task, then once it has settled.
  const show = async (page) => {
    await visit(page, "components/dialog")
    const entering = await page.evaluate(() => {
      const menu = document.createElement("div")
      menu.id = "shell-menu"
      menu.popover = "auto"
      menu.className = "lc-popover-shell"
      menu.style.setProperty("--lc-popover-from", "scale(0.5)")
      menu.textContent = "Menu"
      document.body.prepend(menu)
      menu.showPopover()
      return new DOMMatrixReadOnly(getComputedStyle(menu).transform).a
    })
    await settled(page, "#shell-menu")
    const open = await page.locator("#shell-menu").evaluate((menu) => {
      const style = getComputedStyle(menu)
      return {
        opacity: style.opacity,
        transform: style.transform,
        identity: new DOMMatrixReadOnly(style.transform).isIdentity,
      }
    })
    return { entering, open }
  }

  test("a native popover menu enters from --lc-popover-from", async ({ page }) => {
    expect((await show(page)).entering).toBeLessThan(0.99)
  })

  test("a native popover menu settles open on :popover-open", async ({ page }) => {
    const { open } = await show(page)
    expect(open.opacity, JSON.stringify(open)).toBe("1")
    expect(open.identity, JSON.stringify(open)).toBe(true)
  })
})
