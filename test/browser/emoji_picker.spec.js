import { expect, test, visit } from "./support.js"

// The picker moves onto lc_picker_panel in P7; until then it has no panel to open.
test.beforeEach(() => test.fixme(true, "P7"))

test.describe("the emoji picker's trigger look", () => {
  test("The emoji picker's trigger is outlined like the field beside it", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/emoji")
    const trigger = await page
      .locator('.lc-emoji-picker__choice[aria-pressed="false"]')
      .first()
      .evaluate((trigger) => {
        const probe = document.createElement("span")
        probe.style.borderColor = "var(--input)"
        document.body.append(probe)
        const result = {
          fill: getComputedStyle(trigger).backgroundColor,
          edge: getComputedStyle(trigger).borderTopColor,
          input: getComputedStyle(probe).borderTopColor,
        }
        probe.remove()
        return result
      })
    expect([trigger.fill, trigger.edge]).toEqual(["rgba(0, 0, 0, 0)", trigger.input])
  })
})

test.describe("the emoji picker's trigger semantics", () => {
  // The emoji picker opens a dialog and says so.
  test("The emoji picker's trigger declares the dialog it opens", async ({ page }) => {
    await visit(page, "components/emoji")
    await expect(page.locator("[data-lc-emoji-picker-target=trigger]").first()).toHaveAttribute(
      "aria-haspopup",
      "dialog",
    )
  })
})

test.describe("emoji picker focus", () => {
  const trigger = (page) =>
    page.getByRole("button", { name: "Choose an emoji", exact: true }).first()
  const openPanel = (page) => page.locator(".lc-emoji-picker__popover[data-open]")
  const openByMouse = async (page) => {
    await trigger(page).click()
    await expect(openPanel(page)).toBeVisible()
  }

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/emoji")
  })

  // The options are one listbox of options marked aria-selected, in labelled groups.
  test("a catalog picker's options are one named listbox of options in labelled groups", async ({
    page,
  }) => {
    await openByMouse(page)
    await expect(page.locator(".lc-emoji-picker__body button[data-emoji]").first()).toBeVisible()
    const options = await openPanel(page)
      .locator("[role=listbox]")
      .evaluate((listbox) => {
        const buttons = [...listbox.querySelectorAll("button[data-emoji]")]
        return {
          named: Boolean(listbox.getAttribute("aria-label")),
          allOptions: buttons.every(
            (button) =>
              button.getAttribute("role") === "option" && button.hasAttribute("aria-selected"),
          ),
          noCurrent: buttons.every((button) => !button.hasAttribute("aria-current")),
          groups: [...listbox.querySelectorAll("section")].every(
            (section) =>
              section.getAttribute("role") === "group" &&
              Boolean(section.getAttribute("aria-label")),
          ),
        }
      })
    expect(options).toEqual({ named: true, allOptions: true, noCurrent: true, groups: true })
  })

  test("focus leaving the desktop picker closes it", async ({ page }) => {
    await openByMouse(page)
    await openPanel(page).locator("input[type=search]").focus()
    await page.evaluate(() => {
      const picker = document.querySelector(".lc-emoji-picker:has([data-open])")
      ;[...document.querySelectorAll("main button, main a[href]")]
        .find((control) => !picker.contains(control) && control.checkVisibility())
        .focus()
    })
    await expect(openPanel(page)).toHaveCount(0)
  })

  // On a phone the picker is a modal sheet: focus moves into it, the page behind is inert, and
  // Escape closes it and hands focus back to the trigger.
  test.describe("on a phone", () => {
    const sheetState = (page) =>
      page.evaluate(() => {
        const sheet = document.querySelector(".lc-emoji-picker__popover[data-open]")
        return {
          modal: sheet.getAttribute("aria-modal") === "true",
          focused: sheet.contains(document.activeElement),
          triggerInert: Boolean(
            document.querySelector(".lc-emoji-picker__trigger").closest("[inert]"),
          ),
          sheetLive: !sheet.closest("[inert]"),
        }
      })

    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await openByMouse(page)
    })

    test("the phone picker sheet is modal, holds focus and leaves the page inert", async ({
      page,
    }) => {
      await expect
        .poll(() => sheetState(page))
        .toEqual({ modal: true, focused: true, triggerInert: true, sheetLive: true })
    })

    test("Escape closes the phone picker sheet, restores the page and returns focus to its trigger", async ({
      page,
    }) => {
      await expect.poll(async () => (await sheetState(page)).focused).toBe(true)
      await page.keyboard.press("Escape")
      await expect(openPanel(page)).toHaveCount(0)
      await expect
        .poll(() =>
          page.evaluate(() =>
            Boolean(document.querySelector(".lc-emoji-picker__trigger").closest("[inert]")),
          ),
        )
        .toBe(false)
      await expect(trigger(page)).toBeFocused()
    })
  })
})

// A grid of options below the search field.
test.describe("emoji picker keyboard", () => {
  const search = (page) => page.getByRole("searchbox")
  const tones = (page) => page.getByRole("button", { name: "Skin tone", exact: true })
  // The focused element's place and, when it is an emoji option, its emoji.
  const position = (page) =>
    page.evaluate(() => {
      const box = document.activeElement.getBoundingClientRect()
      return {
        x: Math.round(box.left),
        y: Math.round(box.top),
        emoji: document.activeElement.dataset.emoji ?? null,
      }
    })
  // One arrow key, then the position once focus has left the place it was pressed from.
  const move = async (page, key) => {
    const from = await position(page)
    await page.keyboard.press(key)
    await expect.poll(async () => (await position(page)).emoji).not.toBe(from.emoji)
    return position(page)
  }
  const intoGrid = async (page) => {
    await page.keyboard.press("ArrowDown")
    await expect.poll(async () => (await position(page)).emoji).toBeTruthy()
    return position(page)
  }

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/emoji")
    await page.getByRole("button", { name: "Choose an emoji", exact: true }).focus()
    await page.keyboard.press("Enter")
    await expect(search(page)).toBeVisible()
    // The checks compare positions, so the panel has to be done growing and animating in.
    await page.waitForFunction(() => {
      const catalog = document.querySelector("[data-picker-catalog]")
      return catalog && catalog.closest("[popover]").getAnimations().length === 0
    })
  })

  test("Opening the emoji picker focuses its search", async ({ page }) => {
    await expect(search(page)).toBeFocused()
  })

  test("Arrow Down moves from the search into the emoji grid", async ({ page }) => {
    await expect(search(page)).toBeFocused()
    await intoGrid(page)
  })

  test("Arrow Right moves to the next emoji in the row", async ({ page }) => {
    const start = await intoGrid(page)
    const right = await move(page, "ArrowRight")
    expect(right.x, JSON.stringify({ start, right })).toBeGreaterThan(start.x)
    expect(Math.abs(right.y - start.y), JSON.stringify({ start, right })).toBeLessThanOrEqual(1)
  })

  test("Arrow Down moves to the emoji below", async ({ page }) => {
    await intoGrid(page)
    const right = await move(page, "ArrowRight")
    const below = await move(page, "ArrowDown")
    expect(below.y, JSON.stringify({ right, below })).toBeGreaterThan(right.y)
    expect(Math.abs(below.x - right.x), JSON.stringify({ right, below })).toBeLessThan(4)
  })

  test("The emoji grid is a single Tab stop", async ({ page }) => {
    await intoGrid(page)
    await move(page, "ArrowRight")
    await move(page, "ArrowDown")
    const stops = await page
      .locator(".lc-emoji-picker__body button[data-emoji]")
      .evaluateAll((buttons) => buttons.filter((button) => button.tabIndex === 0).length)
    expect(stops).toBe(1)
  })

  test("Arrow Up from the top row returns to the search", async ({ page }) => {
    await intoGrid(page)
    await move(page, "ArrowRight")
    await move(page, "ArrowDown")
    await move(page, "ArrowUp")
    await page.keyboard.press("ArrowUp")
    await expect(search(page)).toBeFocused()
  })

  test("Escape clears a search before closing the picker", async ({ page }) => {
    await page.keyboard.type("pizza")
    await expect(search(page)).toHaveValue("pizza")
    await page.keyboard.press("Escape")
    await expect(search(page)).toHaveValue("")
    await expect(search(page)).toBeVisible()
  })

  test("Enter in the search picks the best match", async ({ page }) => {
    await page.keyboard.type("pizza")
    await expect(search(page)).toHaveValue("pizza")
    await page.keyboard.press("Enter")
    await expect(page.locator('input[name="project[emoji]"]')).toHaveValue("🍕")
  })

  test.describe("the tone menu", () => {
    const openTones = async (page) => {
      await tones(page).focus()
      await page.keyboard.press("Enter")
      await expect
        .poll(() => page.evaluate(() => document.activeElement?.getAttribute("role")))
        .toBe("menuitemradio")
    }
    const closeTones = async (page) => {
      await openTones(page)
      await page.keyboard.press("ArrowRight")
      await page.keyboard.press("Escape")
      await expect(tones(page)).toHaveAttribute("aria-expanded", "false")
    }

    test("Opening the tone menu by keyboard focuses a tone", async ({ page }) => {
      await openTones(page)
    })

    test("Escape closes the tone menu before the picker", async ({ page }) => {
      await closeTones(page)
      await expect(tones(page)).toBeFocused()
      await expect(search(page)).toBeVisible()
    })

    test("The next Escape closes the picker", async ({ page }) => {
      await closeTones(page)
      await expect(tones(page)).toBeFocused()
      await page.keyboard.press("Escape")
      await expect(search(page)).toBeHidden()
    })
  })
})
