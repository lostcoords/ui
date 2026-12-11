import { expect, settled, test, visit } from "./support.js"

test.describe("a menu opened with Enter", () => {
  const trigger = (page) => page.getByRole("button", { name: "Project actions", exact: true })
  const openWithEnter = async (page) => {
    await trigger(page).focus()
    await page.keyboard.press("Enter")
    await expect(page.getByRole("menu")).toBeVisible()
  }

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/menu")
  })

  test("Keyboard opening focuses the first menu item", async ({ page }) => {
    await openWithEnter(page)
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.getAttribute("role")))
      .toBe("menuitem")
  })

  test("Escape closes the menu", async ({ page }) => {
    await openWithEnter(page)
    await page.keyboard.press("Escape")
    await expect(trigger(page)).toHaveAttribute("aria-expanded", "false")
  })

  // Safari and Firefox hold a closing panel open in its closed pose, marked data-closing. A refresh
  // that morphed the mark away mid-exit would leave the panel open for good.
  test("a morph during the exit keeps the closing mark, and the menu still leaves", async ({
    page,
  }) => {
    await openWithEnter(page)
    const kept = await page.evaluate(() => {
      const panel = document.querySelector('[role="menu"]:popover-open')
      window.__panel = panel
      document.querySelector('[aria-expanded="true"]').click()
      if (!panel.hasAttribute("data-closing")) return true
      const morph = new CustomEvent("turbo:before-morph-attribute", {
        bubbles: true,
        cancelable: true,
        detail: { attributeName: "data-closing" },
      })
      panel.dispatchEvent(morph)
      return morph.defaultPrevented
    })
    expect(kept).toBe(true)
    await expect
      .poll(() => page.evaluate(() => window.__panel.matches(":popover-open")))
      .toBe(false)
  })

  test("the open menu is as wide as its content wherever it is placed", async ({ page }) => {
    await openWithEnter(page)
    await settled(page)
    const widths = await page.evaluate(() => {
      const panel = document.querySelector('[role="menu"]:popover-open')
      const placed = panel.offsetWidth
      panel.style.left = "0px"
      return [placed, panel.offsetWidth]
    })
    expect(widths[0]).toBe(widths[1])
  })

  test("Escape restores menu trigger focus", async ({ page }) => {
    await openWithEnter(page)
    await page.keyboard.press("Escape")
    await expect(trigger(page)).toHaveAttribute("aria-expanded", "false")
    await expect(trigger(page)).toBeFocused()
  })
})

// The ARIA menu button pattern.
test.describe("menu keyboard", () => {
  const trigger = (page) => page.getByRole("button", { name: "Project actions", exact: true })
  const focused = (page) =>
    page.evaluate(() => {
      const element = document.activeElement
      return element?.getAttribute("aria-label") || element?.textContent.trim() || ""
    })
  const openWithArrowDown = async (page) => {
    await trigger(page).focus()
    await page.keyboard.press("ArrowDown")
    await expect(trigger(page)).toHaveAttribute("aria-expanded", "true")
    await expect.poll(() => focused(page)).toBe("Edit project")
  }

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/menu")
  })

  test("Arrow Down on a menu button opens it on the first item", async ({ page }) => {
    await openWithArrowDown(page)
  })

  test("Menu arrows wrap from the first item to the last", async ({ page }) => {
    await openWithArrowDown(page)
    await page.keyboard.press("ArrowUp")
    await expect.poll(() => focused(page)).toBe("Archive project")
  })

  test("End and Home jump to the last and the first item", async ({ page }) => {
    await openWithArrowDown(page)
    await page.keyboard.press("End")
    await expect.poll(() => focused(page)).toBe("Archive project")
    await page.keyboard.press("Home")
    await expect.poll(() => focused(page)).toBe("Edit project")
  })

  test("Tab closes the menu and moves on from its button", async ({ page }) => {
    await openWithArrowDown(page)
    await page.keyboard.press("Tab")
    await expect(trigger(page)).toHaveAttribute("aria-expanded", "false")
    await expect(trigger(page)).not.toBeFocused()
    // Focus went on from the trigger: not back to the page, and not into the closed menu.
    expect(
      await page.evaluate(
        () =>
          document.activeElement !== document.body &&
          !document.activeElement.closest("[role=menu]"),
      ),
    ).toBe(true)
  })

  test("Typing a letter jumps to the matching menu item", async ({ page }) => {
    await openWithArrowDown(page)
    await page.keyboard.press("d")
    await expect.poll(() => focused(page)).toBe("Duplicate project")
  })

  test("Escape closes the menu and returns focus to its button", async ({ page }) => {
    await openWithArrowDown(page)
    await page.keyboard.press("Escape")
    await expect(trigger(page)).toHaveAttribute("aria-expanded", "false")
    await expect(trigger(page)).toBeFocused()
  })

  test("Arrow Up on a menu button opens it on the last item", async ({ page }) => {
    await trigger(page).focus()
    await page.keyboard.press("ArrowUp")
    await expect(trigger(page)).toHaveAttribute("aria-expanded", "true")
    await expect.poll(() => focused(page)).toBe("Archive project")
  })

  test("Space activates a link menu item", async ({ page }) => {
    await openWithArrowDown(page)
    await page.keyboard.press(" ")
    await expect(page).toHaveURL(/\/components\/input$/)
  })
})

test.describe("menus", () => {
  const rowTrigger = (page) =>
    page.getByRole("button", { name: "Actions for Alex", exact: true }).first()
  const panelOf = async (page, trigger) =>
    page.locator(`#${await trigger.getAttribute("aria-controls")}`)
  const iconScale = (trigger) =>
    trigger.evaluate((button) => {
      const value = getComputedStyle(button.querySelector("svg")).scale
      return value === "none" ? 1 : Number.parseFloat(value)
    })
  const openWithArrow = async (page, trigger) => {
    await trigger.focus()
    await page.keyboard.press("ArrowDown")
    await expect(trigger).toHaveAttribute("aria-expanded", "true")
  }
  // Each label's start edge, its item's start edge and the item's width, once the panel is at rest.
  const optionBoxes = async (page, trigger) => {
    const panel = await panelOf(page, trigger)
    await settled(page)
    return panel.locator("[role=menuitem]").evaluateAll((items) =>
      items.map((item) => ({
        start: Math.round(
          item.querySelector(":scope > [data-slot=menu-item-label]").getBoundingClientRect().left,
        ),
        itemStart: Math.round(item.getBoundingClientRect().left),
        width: Math.round(item.getBoundingClientRect().width),
      })),
    )
  }

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/menu")
  })

  test("The icon trigger is a square at the shared control height", async ({ page }) => {
    const trigger = rowTrigger(page)
    const box = await trigger.boundingBox()
    const control = await trigger.evaluate((button) => {
      const probe = document.createElement("div")
      probe.style.height = "var(--spacing-control-md)"
      button.parentElement.append(probe)
      const height = probe.getBoundingClientRect().height
      probe.remove()
      return height
    })
    expect([box.width, box.height]).toEqual([control, control])
  })

  test("The icon trigger's icon rests at full size", async ({ page }) => {
    expect(await iconScale(rowTrigger(page))).toBe(1)
  })

  test("Arrow Down opens the icon-triggered menu", async ({ page }) => {
    await openWithArrow(page, rowTrigger(page))
  })

  test("The open trigger's icon grows", async ({ page }) => {
    const trigger = rowTrigger(page)
    await openWithArrow(page, trigger)
    await expect.poll(() => iconScale(trigger)).toBeGreaterThan(1)
  })

  test("The row menu renders four options, including the form-backed one", async ({ page }) => {
    const trigger = rowTrigger(page)
    await openWithArrow(page, trigger)
    await expect((await panelOf(page, trigger)).locator("[role=menuitem]")).toHaveCount(4)
  })

  test("Labels align with and without icons", async ({ page }) => {
    const trigger = rowTrigger(page)
    await openWithArrow(page, trigger)
    const boxes = await optionBoxes(page, trigger)
    expect(new Set(boxes.map((box) => box.start)).size, JSON.stringify(boxes)).toBe(1)
  })

  test("Options, including the one inside a form, share one width", async ({ page }) => {
    const trigger = rowTrigger(page)
    await openWithArrow(page, trigger)
    const boxes = await optionBoxes(page, trigger)
    expect(new Set(boxes.map((box) => box.width)).size, JSON.stringify(boxes)).toBe(1)
  })

  test("The label sits after the leading icon column", async ({ page }) => {
    const trigger = rowTrigger(page)
    await openWithArrow(page, trigger)
    const [first] = await optionBoxes(page, trigger)
    expect(first.start - first.itemStart).toBeGreaterThan(20)
  })

  test.describe("a menu of checked options", () => {
    const openCurrency = async (page) => {
      const currency = page.getByRole("button", { name: "Currency: Euro", exact: true }).first()
      await openWithArrow(page, currency)
      return (await panelOf(page, currency)).locator("[role=menuitemradio]")
    }

    test("Checked options are menu radio items", async ({ page }) => {
      await expect(await openCurrency(page)).toHaveCount(3)
    })

    test("Arrow keys reach menu radio items", async ({ page }) => {
      await openCurrency(page)
      await expect
        .poll(() => page.evaluate(() => document.activeElement?.getAttribute("role")))
        .toBe("menuitemradio")
    })

    test("Only the checked option shows its check mark", async ({ page }) => {
      const radios = await openCurrency(page)
      const marks = await radios.evaluateAll((items) =>
        items.map((item) => getComputedStyle(item.querySelector("svg:last-child")).visibility),
      )
      expect(marks).toEqual(["visible", "hidden", "hidden"])
    })
  })

  test("A menu without leading visuals keeps the label at the item padding", async ({ page }) => {
    await page.getByRole("button", { name: "Project actions", exact: true }).first().click()
    const menu = page.locator("[data-slot=menu]:popover-open")
    await expect(menu).toBeVisible()
    await settled(page)
    const inset = await menu.evaluate((menu) => {
      const item = menu.querySelector("[role=menuitem]")
      const label = item.querySelector(":scope > span")
      return Math.round(label.getBoundingClientRect().left - item.getBoundingClientRect().left)
    })
    expect(inset).toBe(12)
  })

  test.describe("a checkbox option", () => {
    const openPinned = async (page) => {
      await rowTrigger(page).click()
      return page.getByRole("menuitemcheckbox", { name: "Pinned" }).first()
    }

    test("A checkbox option checks on click", async ({ page }) => {
      const pinned = await openPinned(page)
      await pinned.click()
      await expect(pinned).toHaveAttribute("aria-checked", "true")
    })

    test("A checkbox option leaves its menu open", async ({ page }) => {
      const pinned = await openPinned(page)
      await pinned.click()
      await expect(pinned).toBeVisible()
    })

    test("A second click unchecks it", async ({ page }) => {
      const pinned = await openPinned(page)
      await pinned.click()
      await pinned.click()
      await expect(pinned).toHaveAttribute("aria-checked", "false")
    })
  })
})

test.describe("a site menu", () => {
  test("current: marks the page's own link for assistive technology and in colour", async ({
    page,
  }) => {
    await visit(page, "components/menu")
    await page
      .locator("[data-lc-menu]:has([id$='-site-menu']) [data-lc-menu-target=trigger]")
      .click()
    const current = page.getByRole("menuitem", { name: "Components" })
    await expect(current).toHaveAttribute("aria-current", "page")
    const [colour, primary] = await current.evaluate((element) => {
      const probe = document.createElement("span")
      probe.style.color = "var(--primary)"
      element.append(probe)
      return [getComputedStyle(element).color, getComputedStyle(probe).color]
    })
    expect(colour).toBe(primary)
  })

  test("lc-menu:before-open can keep a menu shut", async ({ page }) => {
    await visit(page, "components/menu")
    const host = page.locator("[data-lc-menu]:has([id$='-site-menu'])").first()
    await host.evaluate((element) =>
      element.addEventListener("lc-menu:before-open", (event) => event.preventDefault(), {
        once: true,
      }),
    )
    const trigger = page.locator(
      "[data-lc-menu]:has([id$='-site-menu']) [data-lc-menu-target=trigger]",
    )
    await trigger.click()
    await expect(page.getByRole("menuitem", { name: "Components" })).toBeHidden()
    await trigger.click()
    await expect(page.getByRole("menuitem", { name: "Components" })).toBeVisible()
  })
})

test.describe("menu shortcuts and a menu every row shares", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/menu")
  })

  test("A shortcut sits at the item's end and is said as aria-keyshortcuts", async ({ page }) => {
    await page.getByRole("button", { name: "Card actions", exact: true }).click()
    const item = page.getByRole("menuitem", { name: "Suspend" })
    await expect(item).toHaveAttribute("aria-keyshortcuts", "S")
    const [label, key] = await Promise.all([
      item.locator("[data-slot=menu-item-label]").boundingBox(),
      item.locator("[data-slot=menu-item-shortcut]").boundingBox(),
    ])
    expect(key.x).toBeGreaterThan(label.x + label.width)
    await expect(item).toHaveAccessibleName("Suspend")
  })

  test("Arrow Down on one row's button opens the shared menu beside it", async ({ page }) => {
    const hana = page.getByRole("button", { name: "Actions for Hana", exact: true })
    await hana.focus()
    await page.keyboard.press("ArrowDown")
    const menu = page.getByRole("menu", { name: "Member actions" })
    await expect(menu).toBeVisible()
    await expect(page.getByRole("menuitem", { name: "Rename" })).toBeFocused()
    await expect(hana).toHaveAttribute("aria-expanded", "true")
    const [box, trigger] = await Promise.all([menu.boundingBox(), hana.boundingBox()])
    expect(Math.abs(box.y - (trigger.y + trigger.height))).toBeLessThan(16)
    await page.keyboard.press("Escape")
    await expect(menu).toBeHidden()
    await expect(hana).toBeFocused()
    await expect(hana).toHaveAttribute("aria-expanded", "false")
  })
})

// An lc_lazy_frame in a menu: its items come from /examples/menu-items once the menu first opens.
test.describe("a menu that loads its items as it opens", () => {
  const trigger = (page) => page.getByRole("button", { name: "Link a file", exact: true })
  const menu = (page) => page.getByRole("menu", { name: "Link a file" })
  const first = (page) => page.getByRole("menuitem", { name: /receipt-kyoto\.pdf/ })

  // Answers the items' request only once release() is called.
  async function hold(page) {
    let release
    const released = new Promise((resolve) => {
      release = resolve
    })
    await page.route("**/examples/menu-items", async (route) => {
      await released
      await route.continue()
    })
    return release
  }

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/menu")
  })

  test("Opened from the keyboard, it gives focus to the first item to arrive", async ({ page }) => {
    const release = await hold(page)
    await trigger(page).focus()
    await page.keyboard.press("ArrowDown")
    await expect(menu(page).locator(".lc-lazy-frame[aria-busy=true]")).toBeVisible()
    await expect(trigger(page)).toBeFocused()
    release()
    await expect(first(page)).toBeFocused()
    await page.keyboard.press("ArrowDown")
    await expect(page.getByRole("menuitem", { name: /ryokan-booking\.pdf/ })).toBeFocused()
  })

  test("Opened with Enter, it does too", async ({ page }) => {
    const release = await hold(page)
    await trigger(page).focus()
    await page.keyboard.press("Enter")
    await expect(menu(page)).toBeVisible()
    release()
    await expect(first(page)).toBeFocused()
  })

  // Safari doesn't focus a button it clicks, so where focus was differs by engine: it stays there.
  test("Opened with a click, the items arrive and focus stays where it was", async ({ page }) => {
    await trigger(page).click()
    const before = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80))
    await expect(first(page)).toBeVisible()
    await expect(first(page)).not.toBeFocused()
    expect(await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80))).toBe(before)
  })

  test("Its skeleton lines stand where items will, on the menu's columns", async ({ page }) => {
    const release = await hold(page)
    await trigger(page).click()
    await expect(menu(page)).toBeVisible()
    // The skeleton pulses for as long as it waits: only the panel's own entrance is waited for.
    const loading = await menu(page).evaluate(async (panel) => {
      await Promise.all(panel.getAnimations().map((animation) => animation.finished))
      const probe = document.createElement("div")
      probe.style.blockSize = matchMedia("(pointer: coarse)").matches
        ? "var(--spacing-target)"
        : "var(--spacing-control-md)"
      panel.append(probe)
      const row = probe.getBoundingClientRect().height
      probe.remove()
      const content =
        panel.getBoundingClientRect().left +
        panel.clientLeft +
        Number.parseFloat(getComputedStyle(panel).paddingLeft)
      const frame = panel.querySelector(".lc-lazy-frame").getBoundingClientRect()
      const lines = [...panel.querySelectorAll(".lc-skeleton")].map((line) =>
        line.getBoundingClientRect(),
      )
      return {
        frameFills:
          Math.round(frame.width) ===
          Math.round(
            panel.clientWidth - 2 * Number.parseFloat(getComputedStyle(panel).paddingLeft),
          ),
        inset: Math.round(lines[0].left - content),
        pitch: Math.round(lines[1].top - lines[0].top),
        row: Math.round(row + Number.parseFloat(getComputedStyle(panel).rowGap)),
      }
    })
    expect(loading.frameFills).toBe(true)
    expect(loading.inset).toBe(12)
    expect(loading.pitch).toBe(loading.row)

    release()
    await expect(first(page)).toBeVisible()
    await settled(page)
    const items = await menu(page)
      .locator("[role=menuitem]")
      .evaluateAll((items) =>
        items.map((item) => ({
          width: Math.round(item.getBoundingClientRect().width),
          label: Math.round(
            item.querySelector("[data-slot=menu-item-label]").getBoundingClientRect().left -
              item.getBoundingClientRect().left,
          ),
        })),
      )
    expect(items).toHaveLength(3)
    expect(new Set(items.map((item) => item.width)).size).toBe(1)
    expect(new Set(items.map((item) => item.label)).size).toBe(1)
    expect(items[0].label).toBeGreaterThan(20)
  })
})

// The kit renders its menus with data-lc-menu and runs them from the document. A host of yours with
// data-controller="lc-menu" gets the controller, as before, and only it runs that menu.
test.describe("a menu host with a controller", () => {
  test("The controller runs it, once a press, and can be called", async ({ page }) => {
    await visit(page, "components/menu")
    await page.evaluate(() => {
      const host = document.querySelector("[data-lc-menu]:has([id$='-member-menu'])")
      host.removeAttribute("data-lc-menu")
      host.dataset.controller = "lc-menu"
    })
    await expect
      .poll(() =>
        page.evaluate(() =>
          Boolean(
            window.Stimulus.getControllerForElementAndIdentifier(
              document.querySelector("[id$='-member-menu']").parentElement,
              "lc-menu",
            ),
          ),
        ),
      )
      .toBe(true)
    const hana = page.getByRole("button", { name: "Actions for Hana", exact: true })
    const menu = page.getByRole("menu", { name: "Member actions" })
    await hana.click()
    await expect(menu).toBeVisible()
    await expect(hana).toHaveAttribute("aria-expanded", "true")
    await page.evaluate(() =>
      window.Stimulus.getControllerForElementAndIdentifier(
        document.querySelector("[id$='-member-menu']").parentElement,
        "lc-menu",
      ).close(),
    )
    await expect(menu).toBeHidden()
    await hana.focus()
    await page.keyboard.press("ArrowDown")
    await expect(page.getByRole("menuitem", { name: "Rename" })).toBeFocused()
    await page.getByRole("menuitem", { name: "Rename" }).click()
    await expect(menu).toBeHidden()
  })

  test("panelFor reaches a menu the kit runs", async ({ page }) => {
    await visit(page, "components/menu")
    const trigger = page.getByRole("button", { name: "Project actions", exact: true })
    await trigger.click()
    await expect(page.getByRole("menu", { name: "Project actions" })).toBeVisible()
    expect(
      await page.evaluate(
        () =>
          Stimulus.controllers.filter((controller) => controller.identifier === "lc-menu").length,
      ),
    ).toBe(0)
    await page.evaluate(async () => {
      const { panelFor } = await import("lostcoords/ui/helpers/panels")
      const item = document.querySelector("[role=menu]:popover-open [role=menuitem]")
      panelFor(item).close()
    })
    await expect(page.getByRole("menu", { name: "Project actions" })).toBeHidden()
    await expect(trigger).toHaveAttribute("aria-expanded", "false")
  })
})

// config.lostcoords_ui.delegated_panels off, an app's default (the docs turn it on): each host
// carries its controller, as in 0.22, and panelFor finds that controller.
test.describe("menus and popovers with their controllers, by default", () => {
  const controllerOf = (page, id, identifier) =>
    page.evaluate(
      ({ id, identifier }) => {
        const host = document.getElementById(id).parentElement
        const controller = window.Stimulus.getControllerForElementAndIdentifier(host, identifier)
        return controller ? [controller.identifier, host.dataset.controller] : null
      },
      { id, identifier },
    )

  test.beforeEach(async ({ page }) => {
    await visit(page, "examples/default-panels")
  })

  test("Each host's controller connects, and getControllerForElementAndIdentifier finds it", async ({
    page,
  }) => {
    await expect
      .poll(() => controllerOf(page, "default-menu", "lc-menu"))
      .toEqual(["lc-menu", "lc-menu"])
    await expect
      .poll(() => controllerOf(page, "default-popover", "lc-popover"))
      .toEqual(["lc-popover", "lc-popover"])
    // The page loads no delegated panels: it has no data-lc-menu or data-lc-popover.
    expect(
      await page.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .some(({ name }) => name.includes("/helpers/panels-")),
      ),
    ).toBe(false)
  })

  test("The menu opens from the keyboard on its first item and closes on Escape", async ({
    page,
  }) => {
    const trigger = page.getByRole("button", { name: "Project actions", exact: true })
    await expect.poll(() => controllerOf(page, "default-menu", "lc-menu")).not.toBeNull()
    await trigger.focus()
    await page.keyboard.press("ArrowDown")
    await expect(page.getByRole("menuitem", { name: "Edit project" })).toBeFocused()
    await page.keyboard.press("Escape")
    await expect(trigger).toHaveAttribute("aria-expanded", "false")
    await expect(trigger).toBeFocused()
  })

  test("panelFor finds the controller, and closes the popover through it", async ({ page }) => {
    await expect.poll(() => controllerOf(page, "default-popover", "lc-popover")).not.toBeNull()
    await page.getByRole("button", { name: "Project details", exact: true }).click()
    const panel = page.getByRole("dialog", { name: "Design system" })
    await expect(panel).toBeVisible()
    expect(
      await page.evaluate(async () => {
        const { panelFor } = await import("lostcoords/ui/helpers/panels")
        const element = document.getElementById("default-popover")
        const panel = panelFor(element)
        const same =
          panel ===
          window.Stimulus.getControllerForElementAndIdentifier(element.parentElement, "lc-popover")
        panel.close()
        return same
      }),
    ).toBe(true)
    await expect(panel).toBeHidden()
  })

  test("A menu's lazy items sit on its columns, and the first to arrive takes keyboard focus", async ({
    page,
  }) => {
    let release
    const released = new Promise((resolve) => {
      release = resolve
    })
    await page.route("**/examples/menu-items", async (route) => {
      await released
      await route.continue()
    })
    const trigger = page.getByRole("button", { name: "Link a file", exact: true })
    await expect.poll(() => controllerOf(page, "default-files", "lc-menu")).not.toBeNull()
    await trigger.focus()
    await page.keyboard.press("ArrowDown")
    const menu = page.getByRole("menu", { name: "Link a file" })
    await expect(menu.locator(".lc-lazy-frame[aria-busy=true]")).toBeVisible()
    expect(
      await menu.evaluate(
        (panel) => getComputedStyle(panel.querySelector(".lc-lazy-frame")).gridTemplateColumns,
      ),
    ).not.toBe("none")
    release()
    await expect(page.getByRole("menuitem", { name: /receipt-kyoto\.pdf/ })).toBeFocused()
  })
})
