import { expect, resolveColor, tab, test, visit } from "./support.js"

test.describe("the emoji picker's trigger look", () => {
  test("The emoji picker's trigger is outlined and filled like the field beside it", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/emoji")
    const trigger = await page
      .locator("label.lc-emoji-picker-choice:not(:has(:checked))")
      .first()
      .evaluate((trigger) => {
        const probe = document.createElement("input")
        probe.className = "lc-input"
        trigger.parentElement.append(probe)
        const result = {
          fill: getComputedStyle(trigger).backgroundColor,
          edge: getComputedStyle(trigger).borderTopColor,
          input: getComputedStyle(probe).borderTopColor,
          inputFill: getComputedStyle(probe).backgroundColor,
        }
        probe.remove()
        return result
      })
    expect([trigger.fill, trigger.edge]).toEqual([trigger.inputFill, trigger.input])
  })
})

test.describe("the emoji picker's trigger semantics", () => {
  // The emoji picker opens a dialog and says so.
  test("The emoji picker's trigger declares the dialog it opens", async ({ page }) => {
    await visit(page, "components/emoji")
    await expect(page.locator("[data-slot=picker-panel-trigger]").first()).toHaveAttribute(
      "aria-haspopup",
      "dialog",
    )
  })
})

test.describe("emoji picker focus", () => {
  const trigger = (page) => page.locator("[data-slot=picker-panel-trigger]").first()
  const openPanel = (page) => page.locator("dialog.lc-picker-panel[open]:not([data-closing])")
  const openByMouse = async (page) => {
    await trigger(page).click()
    await expect(openPanel(page)).toBeVisible()
  }

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/emoji")
  })

  test("a custom value keeps the quick choices reachable by keyboard", async ({ page }) => {
    const picker = page.locator(".lc-emoji-picker").first()
    await trigger(page).focus()
    await tab(page, { shift: true })
    await expect(picker.locator("[data-slot=emoji-picker-custom]")).toBeFocused()
    await page.keyboard.press("ArrowLeft")
    const last = picker.locator("[data-slot=emoji-picker-choice] input").last()
    await expect(last).toBeFocused()
    await expect(last).toBeChecked()
  })

  test("the grouped search draws one ring around its capsule @LCUI-179-picker-ring", async ({
    page,
  }) => {
    await openByMouse(page)
    const field = openPanel(page).getByRole("searchbox")
    const ring = () =>
      field.evaluate((input) => {
        const outline = (element) => getComputedStyle(element).outlineStyle
        return [outline(input), outline(input.closest(".lc-input-group"))]
      })

    await expect(field).toBeFocused()
    await expect(field).toHaveCSS("flex-grow", "1")
    await expect.poll(ring).toEqual(["none", "solid"])
    await field.press("Tab")
    await expect(field).not.toBeFocused()
    await expect.poll(ring).toEqual(["none", "none"])
    await page.keyboard.press("Shift+Tab")
    await expect(field).toBeFocused()
    await expect.poll(ring).toEqual(["none", "solid"])
  })

  // The options are one listbox of options marked aria-selected, in labelled groups.
  test("a catalog picker's options are one named listbox of options in labelled groups", async ({
    page,
  }) => {
    await openByMouse(page)
    await expect(
      page.locator("[data-slot=picker-panel-body] button[data-emoji]").first(),
    ).toBeVisible()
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

  // From sm up the panel is still a modal dialog, so Tab can't leave it; it sits beside its
  // trigger, and a press on the page closes it.
  test("the desktop picker opens beside its trigger and a press outside closes it", async ({
    page,
  }) => {
    await openByMouse(page)
    await expect(openPanel(page)).toHaveAttribute("data-placed", /bottom|top/)
    const [button, panel] = [await trigger(page).boundingBox(), await openPanel(page).boundingBox()]
    expect(Math.abs(panel.x - button.x)).toBeLessThan(2)
    expect(await openPanel(page).evaluate((dialog) => dialog.matches(":modal"))).toBe(true)
    await page.mouse.click(panel.x + panel.width + 40, panel.y + 10)
    await expect(openPanel(page)).toHaveCount(0)
    await expect(trigger(page)).toBeFocused()
  })

  test("choosing an emoji checks the field's hidden radio, names the trigger and says so @LCUI-140-emoji", async ({
    page,
  }) => {
    await page.evaluate(() => {
      const form = document.createElement("form")
      form.id = "emoji-probe"
      const picker = document.querySelector(".lc-emoji-picker")
      picker.before(form)
      form.append(picker)
    })
    await page.evaluate(() => {
      document.addEventListener("lc-emoji-picker:change", (event) => {
        window.picked = event.detail.value
      })
    })
    await openByMouse(page)
    const option = openPanel(page).locator("[data-picker-catalog] button[data-emoji]").nth(3)
    const [emoji, name] = await option.evaluate((button) => [
      button.dataset.emoji,
      button.dataset.searchName,
    ])
    await option.click()
    await expect(openPanel(page)).toHaveCount(0)
    await expect(trigger(page)).toHaveText(emoji)
    await expect(trigger(page)).toHaveAttribute("aria-label", `Choose an emoji: ${name}`)
    await expect(trigger(page)).toHaveAttribute("aria-pressed", "true")
    expect(await page.evaluate(() => window.picked)).toBe(emoji)
    const value = () =>
      page.evaluate(() =>
        new FormData(document.querySelector("#emoji-probe")).get("project[emoji]"),
      )
    expect(await value()).toBe(emoji)

    // A canceled reset leaves the custom radio's value and trigger alone.
    await page.locator("#emoji-probe").evaluate((form) => {
      form.addEventListener("reset", (event) => event.preventDefault(), { once: true })
      form.reset()
    })
    expect(await value()).toBe(emoji)
    await expect(trigger(page)).toHaveText(emoji)

    // A quick choice is a radio of the same name; a reset goes back to the server's value.
    await page.locator("label.lc-emoji-picker-choice").first().click()
    await expect(trigger(page)).toHaveText("＋")
    await expect(trigger(page)).toHaveAttribute("aria-pressed", "false")
    expect(await value()).toBe("🥝")
    await page.evaluate(() => document.querySelector("#emoji-probe").reset())
    await expect(trigger(page)).toHaveText("✨")
    expect(await value()).toBe("✨")
  })

  test("a search says how many emoji it found, and that it found none", async ({ page }) => {
    await openByMouse(page)
    await expect(openPanel(page).locator("[data-picker-catalog] button").first()).toBeVisible()
    const status = openPanel(page).locator("[role=status][data-slot=picker-panel-status]")
    await openPanel(page).locator("input[type=search]").fill("sushi")
    await expect(status).toHaveText(/^\d+ emoji found$/)
    await expect(openPanel(page).locator("nav")).toBeHidden()
    await openPanel(page).locator("input[type=search]").fill("zzzzzz")
    await expect(status).toHaveText("No emoji found.")
    await expect(openPanel(page).locator("[data-slot=picker-panel-empty]")).toBeVisible()
  })

  test("a pending catalog waits to report matches for the typed query", async ({ page }) => {
    let release
    const held = new Promise((resolve) => {
      release = resolve
    })
    await page.route("**/emoji-catalog*", async (route) => {
      await held
      await route.continue()
    })
    await visit(page, "components/emoji")
    await openByMouse(page)
    const panel = openPanel(page)
    const search = panel.locator("input[type=search]")
    const status = panel.locator("[data-slot=picker-panel-status]")
    await search.fill("sushi")
    await expect(panel.locator("[data-slot=picker-panel-loading]")).toBeVisible()
    await expect(panel.locator("[data-slot=picker-panel-empty]")).toBeHidden()
    await expect(status).toBeEmpty()
    release()
    await expect(status).toHaveText("1 emoji found")
    await expect(search).toHaveValue("sushi")
  })

  test("a catalog that fails to load says so and loads on Try again", async ({ page }) => {
    let fail = true
    await page.route("**/emoji-catalog*", (route) => (fail ? route.abort() : route.continue()))
    await visit(page, "components/emoji")
    await openByMouse(page)
    const error = openPanel(page).locator("[data-slot=picker-panel-error]")
    await expect(error).toBeVisible()
    fail = false
    await error.getByRole("button", { name: "Try again" }).click()
    await expect(openPanel(page).locator("[data-picker-catalog] button").first()).toBeVisible()
    await expect(error).toBeHidden()
  })

  // The emoji far down the catalog are laid out only once they near the screen, and stand in at
  // their height until then; a wrong height would leave a jump beside its section.
  test("a category link scrolls its section to the top and marks it, however far", async ({
    page,
  }) => {
    await openByMouse(page)
    const body = openPanel(page).locator("[data-slot=picker-panel-body]")
    await expect(body.locator("[data-picker-catalog] button").first()).toBeVisible()
    for (const key of ["flags", "people_body", "symbols", "smileys_emotion"]) {
      await openPanel(page).locator(`nav a[data-target-section=${key}]`).click()
      await expect(openPanel(page).locator(`nav a[data-target-section=${key}]`)).toHaveAttribute(
        "aria-current",
        "location",
      )
      await expect
        .poll(() =>
          body.evaluate(
            (body, key) =>
              body.querySelector(`[data-section=${key}]`).getBoundingClientRect().top -
              body.getBoundingClientRect().top,
            key,
          ),
        )
        .toBeCloseTo(0, 0)
      await expect(openPanel(page).locator("nav a[aria-current]")).toHaveCount(1)
    }
  })

  test("a skin tone tones the catalog and the search results, and is remembered", async ({
    page,
  }) => {
    await openByMouse(page)
    const thumbs = openPanel(page).locator('[data-picker-catalog] button[data-emoji="👍"]')
    await expect(thumbs).toHaveText("👍")
    await openPanel(page).getByRole("button", { name: "Skin tone", exact: true }).click()
    await page.getByRole("menuitemradio", { name: "Medium", exact: true }).click()
    await expect(thumbs).toHaveText("👍🏽")
    await openPanel(page).locator("input[type=search]").fill("thumbs up")
    await expect(
      openPanel(page).locator(
        '[data-slot=emoji-picker-section]:not([data-section]) [data-slot=emoji-picker-grid] button[data-emoji="👍"]',
      ),
    ).toHaveText("👍🏽")

    await visit(page, "components/emoji")
    await openByMouse(page)
    await expect(thumbs).toHaveText("👍🏽")
    await expect(
      openPanel(page).getByRole("button", { name: "Skin tone", exact: true }),
    ).toHaveText("✋🏽")
  })

  // On a phone the picker is a modal sheet: focus moves into it, the page behind is inert, and
  // Escape closes it and hands focus back to the trigger.
  test.describe("on a phone", () => {
    const sheetState = (page) =>
      page.evaluate(() => {
        const sheet = document.querySelector("dialog.lc-picker-panel[open]")
        return { modal: sheet.matches(":modal"), focused: document.activeElement === sheet }
      })

    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await openByMouse(page)
    })

    // At 390 the categories overflow their strip, which scrolls sideways to the last one.
    const strip = (page) => openPanel(page).locator("nav[aria-label='Emoji categories']")
    const lastTabInView = (page) =>
      strip(page).evaluate((nav) => {
        const tab = [...nav.querySelectorAll("a:not([hidden])")].at(-1)
        const box = tab.getBoundingClientRect()
        const view = nav.getBoundingClientRect()
        return box.left >= view.left - 0.5 && box.right <= view.right + 0.5
      })

    test("the category strip scrolls to the last category", async ({ page }) => {
      expect(await lastTabInView(page)).toBe(false)
      // Each try scrolls to the end again: under load the panel may still be settling when the first
      // scroll runs, and leave the strip short of its end.
      await expect
        .poll(async () => {
          await strip(page).evaluate((nav) => nav.scrollBy({ left: nav.scrollWidth }))
          return lastTabInView(page)
        })
        .toBe(true)
    })

    test("scrolling the emoji to the last category brings its tab into view", async ({ page }) => {
      await expect(openPanel(page).locator("[data-section=flags]")).toBeAttached()
      await openPanel(page)
        .locator("[data-slot=picker-panel-body]")
        .evaluate((body) => {
          body.scrollTop = body.scrollHeight
        })
      await expect(strip(page).locator("a").last()).toHaveAttribute("aria-current", "location")
      await expect.poll(() => lastTabInView(page)).toBe(true)
    })

    test("the phone picker sheet is a modal dialog that takes focus itself", async ({ page }) => {
      await expect.poll(() => sheetState(page)).toEqual({ modal: true, focused: true })
    })

    test("Escape closes the phone picker sheet and returns focus to its trigger", async ({
      page,
    }) => {
      await expect.poll(async () => (await sheetState(page)).focused).toBe(true)
      await page.keyboard.press("Escape")
      await expect(openPanel(page)).toHaveCount(0)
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
    await page.locator("[data-slot=picker-panel-trigger]").first().focus()
    await page.keyboard.press("Enter")
    await expect(search(page)).toBeVisible()
    // The checks compare positions, so the panel has to be done growing and animating in.
    await page.waitForFunction(() => {
      const catalog = document.querySelector("[data-picker-catalog]")
      return catalog && catalog.closest("dialog").getAnimations().length === 0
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

  test("Arrow Left moves back, End to the last emoji and Home to the first", async ({ page }) => {
    const start = await intoGrid(page)
    await move(page, "ArrowRight")
    expect((await move(page, "ArrowLeft")).emoji).toBe(start.emoji)
    await move(page, "End")
    expect((await move(page, "Home")).emoji).toBe(start.emoji)
  })

  test("The emoji grid is a single Tab stop", async ({ page }) => {
    await intoGrid(page)
    await move(page, "ArrowRight")
    await move(page, "ArrowDown")
    const stops = await page
      .locator("[data-slot=picker-panel-body] button[data-emoji]")
      .evaluateAll((buttons) => buttons.filter((button) => button.tabIndex === 0).length)
    expect(stops).toBe(1)
  })

  // Each tabindex write restyles its option, so a move writes the one it leaves and the one it reaches.
  test("A move in the emoji grid writes two tabindexes", async ({ page }) => {
    await intoGrid(page)
    await page.evaluate(() => {
      window.tabindexWrites = []
      new MutationObserver((records) => window.tabindexWrites.push(...records)).observe(
        document.querySelector("[data-slot=picker-panel-body]"),
        { attributeFilter: ["tabindex"], subtree: true },
      )
    })
    await move(page, "ArrowRight")
    await expect.poll(() => page.evaluate(() => window.tabindexWrites.length)).toBe(2)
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
    await expect(page.locator('input[name="project[emoji]"]:checked')).toHaveValue("🍕")
  })

  // The example sits in a card, whose tile fill is the page's; the panel is a surface of its own.
  test("The skin-tone button has the search field's fill and height", async ({ page }) => {
    const [button, field] = await Promise.all([
      tones(page).evaluate((element) => {
        const style = getComputedStyle(element)
        return { fill: style.backgroundColor, height: element.getBoundingClientRect().height }
      }),
      page.locator("dialog[open] .lc-emoji-picker-search").evaluate((element) => {
        const style = getComputedStyle(element)
        return { fill: style.backgroundColor, height: element.getBoundingClientRect().height }
      }),
    ])
    expect(button.fill).toBe(await resolveColor(page, "var(--muted)"))
    expect(button).toEqual(field)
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
