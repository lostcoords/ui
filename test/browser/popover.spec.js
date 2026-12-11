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
    await expect(panel(page)).toBeHidden()
  })
})

// A panel enters from its closed pose, which --_lc-panel-from sets.
test.describe("a panel's enter pose", () => {
  // Shows the popover and reads its scale in the same task, then once it has settled.
  const show = async (page) => {
    await visit(page, "components/dialog")
    const entering = await page.evaluate(() => {
      const menu = document.createElement("div")
      menu.id = "shell-menu"
      menu.popover = "manual"
      menu.className = "lc-panel"
      menu.style.setProperty("--_lc-panel-from", "scale(0.5)")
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

  test("a panel enters from --_lc-panel-from", async ({ page }) => {
    expect((await show(page)).entering).toBeLessThan(0.99)
  })

  test("a panel settles open on :popover-open", async ({ page }) => {
    const { open } = await show(page)
    expect(open.opacity, JSON.stringify(open)).toBe("1")
    expect(open.identity, JSON.stringify(open)).toBe(true)
  })
})

// Any button in the host whose aria-controls names the panel is a trigger: the one pressed is the
// opener, so the panel opens beside it and focus returns to it.
test.describe("a popover with several triggers", () => {
  const panel = (page) => page.locator("[popover][id$='-pay']")

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/popover")
  })

  test("Each button that names the panel opens it beside itself", async ({ page }) => {
    for (const name of ["Alex", "How to pay"]) {
      const host = page.locator("[data-lc-popover]:has([id$='-pay'])")
      const button = host.getByRole("button", { name, exact: true })
      await button.click()
      await expect(panel(page)).toBeVisible()
      const [box, trigger] = await Promise.all([panel(page).boundingBox(), button.boundingBox()])
      expect(Math.abs(box.y - (trigger.y + trigger.height))).toBeLessThan(16)
      await page.keyboard.press("Escape")
      await expect(panel(page)).toBeHidden()
      await expect(button).toBeFocused()
    }
  })

  test("lc-popover:before-open carries the panel and the opener, and cancelling it keeps the panel shut", async ({
    page,
  }) => {
    await page.evaluate(() => {
      const host = document.querySelector("[id$='-pay']").closest("[data-lc-popover]")
      window.__seen = null
      host.addEventListener(
        "lc-popover:before-open",
        (event) => {
          window.__seen = [
            event.detail.panel.id.endsWith("-pay"),
            event.detail.opener?.textContent.trim(),
          ]
          event.preventDefault()
        },
        { once: true },
      )
    })
    await page.getByRole("button", { name: "How to pay" }).click()
    await expect(panel(page)).toBeHidden()
    expect(await page.evaluate(() => window.__seen)).toEqual([true, "How to pay"])
    await page.getByRole("button", { name: "How to pay" }).click()
    await expect(panel(page)).toBeVisible()
  })
})

test.describe("one popover a list of cards shares", () => {
  const panel = (page) => page.getByRole("dialog", { name: "Photo credit" })
  const credit = (page, name) =>
    page.getByRole("button", { name: `Photo credit for ${name}`, exact: true })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/popover")
  })

  test("It opens beside the card pressed, filled for it", async ({ page }) => {
    await credit(page, "Glitch Coffee").click()
    await expect(panel(page)).toHaveText("Photo by Ken Mori, CC BY-SA 4.0")
    await expect(credit(page, "Glitch Coffee")).toHaveAttribute("aria-controls", /-credit$/)
    const [box, trigger] = await Promise.all([
      panel(page).boundingBox(),
      credit(page, "Glitch Coffee").boundingBox(),
    ])
    expect(Math.abs(box.y - (trigger.y + trigger.height))).toBeLessThan(16)
  })

  test("Another card's button moves it there, and Escape hands focus back to that one", async ({
    page,
  }) => {
    await credit(page, "Koffee Mameya").click()
    await expect(panel(page)).toHaveText("Photo by Aiko Sato, CC BY 4.0")
    await credit(page, "Bear Pond").click()
    await expect(panel(page)).toHaveText("Photo by the café")
    const [box, trigger] = await Promise.all([
      panel(page).boundingBox(),
      credit(page, "Bear Pond").boundingBox(),
    ])
    expect(Math.abs(box.y - (trigger.y + trigger.height))).toBeLessThan(16)
    await page.keyboard.press("Escape")
    await expect(panel(page)).toBeHidden()
    await expect(credit(page, "Bear Pond")).toBeFocused()
    await credit(page, "Bear Pond").click()
    await expect(panel(page)).toBeVisible()
    await credit(page, "Bear Pond").click()
    await expect(panel(page)).toBeHidden()
  })
})

// The kit runs its popovers from the document; data-action still names the methods a press runs,
// and a host of yours with data-controller="lc-popover" gets the controller.
test.describe("a popover's actions without a controller, and a host with one", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/popover")
  })

  test("A label of yours with click->lc-popover#close closes the popover around it", async ({
    page,
  }) => {
    const trigger = page.getByRole("button", { name: "Project details", exact: true })
    const panel = page.getByRole("dialog", { name: "Design system" })
    await page.evaluate(() => {
      const panel = document.querySelector("[role=dialog][id$='-popover']")
      panel.insertAdjacentHTML(
        "beforeend",
        '<label data-action="click->lc-popover#close"><input type="radio" name="reveal"> Hide</label>',
      )
    })
    await trigger.click()
    await expect(panel).toBeVisible()
    await panel.getByText("Hide").click()
    await expect(panel).toBeHidden()
    await expect(trigger).toHaveAttribute("aria-expanded", "false")
  })

  test("A row host with the controller opens once a press and closes when called", async ({
    page,
  }) => {
    const row = page.getByText("Tap anywhere on the row").first()
    const host = "[data-action~='click->lc-popover#toggleFromRow']"
    await page.evaluate((host) => {
      const element = document.querySelector(host)
      element.removeAttribute("data-lc-popover")
      element.dataset.controller = "lc-popover"
    }, host)
    await expect
      .poll(() =>
        page.evaluate(
          (host) =>
            Boolean(
              window.Stimulus.getControllerForElementAndIdentifier(
                document.querySelector(host),
                "lc-popover",
              ),
            ),
          host,
        ),
      )
      .toBe(true)
    const panel = page.locator("[id$='-row-popover']")
    await row.click()
    await expect(panel).toBeVisible()
    await page.evaluate(
      (host) =>
        window.Stimulus.getControllerForElementAndIdentifier(
          document.querySelector(host),
          "lc-popover",
        ).close(),
      host,
    )
    await expect(panel).toBeHidden()
  })
})
