import { expect, tab, test, visit } from "./support.js"

test.describe("focus returns to the control that opened a panel", () => {
  // Where focus is, and whether the ring is drawn there.
  const focusState = (locator) =>
    locator.evaluate((element) => ({
      here: document.activeElement === element,
      ring: getComputedStyle(element).outlineStyle !== "none",
    }))
  // Leaves the control and comes back to it, so it holds focus the way a keyboard gives it.
  const tabAwayAndBack = async (page, locator) => {
    await tab(page)
    await expect(locator).not.toBeFocused()
    await tab(page, { shift: true })
    await expect(locator).toBeFocused()
  }

  test.describe("a dialog", () => {
    const members = (page) => page.locator("dialog[id$='-members']")
    const opener = (page) =>
      page.locator("[data-controller~='lc-dialog']:has(dialog[id$='-members']) > button").first()
    const openedByMouseClosedByEscape = async (page) => {
      await opener(page).click()
      await expect(members(page)).toHaveJSProperty("open", true)
      await page.keyboard.press("Escape")
      await expect(members(page)).toHaveJSProperty("open", false)
    }

    test.beforeEach(async ({ page }) => {
      await visit(page, "components/dialog")
    })

    test("Escape returns focus to the button that opened the dialog", async ({ page }) => {
      await openedByMouseClosedByEscape(page)
      await expect(opener(page)).toBeFocused()
    })

    test("a dialog opened with the mouse and closed with Escape leaves no ring", async ({
      page,
    }) => {
      await openedByMouseClosedByEscape(page)
      await expect.poll(() => focusState(opener(page))).toEqual({ here: true, ring: false })
    })

    test("tabbing back to the button shows the ring again", async ({ page }) => {
      await openedByMouseClosedByEscape(page)
      await expect(opener(page)).toBeFocused()
      await tabAwayAndBack(page, opener(page))
      await expect.poll(() => focusState(opener(page))).toEqual({ here: true, ring: true })
    })

    test("a dialog opened and closed by keyboard returns focus with its ring", async ({ page }) => {
      await opener(page).focus()
      await tabAwayAndBack(page, opener(page))
      await page.keyboard.press("Enter")
      await expect(members(page)).toHaveJSProperty("open", true)
      await page.keyboard.press("Escape")
      await expect(members(page)).toHaveJSProperty("open", false)
      await expect.poll(() => focusState(opener(page))).toEqual({ here: true, ring: true })
    })

    // Safari on a Mac doesn't focus a button on click: a press and a click that leave focus on the body.
    test("a dialog closed with nothing focused before it returns focus to the pressed button", async ({
      page,
    }) => {
      await page.evaluate(() => document.activeElement.blur())
      await opener(page).dispatchEvent("pointerdown")
      await opener(page).evaluate((button) => button.click())
      await expect(members(page)).toHaveJSProperty("open", true)
      await members(page)
        .locator("[data-slot=dialog-dismiss]")
        .evaluate((button) => button.click())
      await expect(members(page)).toHaveJSProperty("open", false)
      await expect.poll(() => focusState(opener(page))).toEqual({ here: true, ring: false })
    })
  })

  test.describe("a menu", () => {
    const trigger = (page) =>
      page.getByRole("button", { name: "Project actions", exact: true }).first()
    const openByMouse = async (page) => {
      await trigger(page).click()
      await expect(trigger(page)).toHaveAttribute("aria-expanded", "true")
    }
    // The first item is a link that leaves the page, so the item chosen is the first that stays.
    const chooseByMouse = async (page) => {
      await openByMouse(page)
      await page.getByRole("menuitem", { name: "Duplicate project", exact: true }).click()
      await expect(trigger(page)).toHaveAttribute("aria-expanded", "false")
    }

    test.beforeEach(async ({ page }) => {
      await visit(page, "components/menu")
    })

    test("a menu opened with the mouse and closed with Escape leaves no ring", async ({ page }) => {
      await openByMouse(page)
      await page.keyboard.press("Escape")
      await expect(trigger(page)).toHaveAttribute("aria-expanded", "false")
      await expect.poll(() => focusState(trigger(page))).toEqual({ here: true, ring: false })
    })

    test.describe("an item chosen with the mouse", () => {
      // Safari focuses neither the trigger nor the item on a click, so the menu closes with focus
      // on the body and has nothing to hand back. A dialog falls back to the pressed button.
      test.fixme(
        ({ browserName }) => browserName === "webkit",
        "a menu opened and chosen from with the mouse leaves focus on the body in WebKit",
      )

      test("choosing a menu item returns focus to the menu's button", async ({ page }) => {
        await chooseByMouse(page)
        await expect(trigger(page)).toBeFocused()
      })

      test("choosing a menu item with the mouse leaves no ring on the button", async ({ page }) => {
        await chooseByMouse(page)
        await expect.poll(() => focusState(trigger(page))).toEqual({ here: true, ring: false })
      })
    })

    test("a menu opened and closed by keyboard returns focus with its ring", async ({ page }) => {
      await trigger(page).focus()
      await tabAwayAndBack(page, trigger(page))
      await page.keyboard.press("ArrowDown")
      await expect(trigger(page)).toHaveAttribute("aria-expanded", "true")
      await page.keyboard.press("Escape")
      await expect(trigger(page)).toHaveAttribute("aria-expanded", "false")
      await expect.poll(() => focusState(trigger(page))).toEqual({ here: true, ring: true })
    })
  })

  test.describe("an emoji picker", () => {
    test("choosing an emoji with the mouse returns focus without a ring", async ({ page }) => {
      test.fixme(true, "P7")
      await visit(page, "components/emoji")
      const picker = page.getByRole("button", { name: "Choose an emoji", exact: true }).first()
      await picker.click()
      await page.locator(".lc-emoji-picker__body button[data-emoji]").first().click()
      await expect(page.locator(".lc-emoji-picker__popover[data-open]")).toHaveCount(0)
      await expect.poll(() => focusState(picker)).toEqual({ here: true, ring: false })
    })
  })
})
