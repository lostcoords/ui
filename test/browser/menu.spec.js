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
    await page.locator("[data-lc-menu]:has([id$='-site-menu']) [aria-haspopup=menu]").click()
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
    const trigger = page.locator("[data-lc-menu]:has([id$='-site-menu']) [aria-haspopup=menu]")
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
        : "var(--spacing-control-sm)"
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

// The kit runs its menus from the document (data-lc-menu), with no controller each; panelFor is how
// an app's code reaches one.
test.describe("a menu from an app's code", () => {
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

// shirabe opens its menus with more travel and a spring: the --lc-panel-* variables set where a
// menu or popover starts, how long it takes and its easing, from any ancestor.
test.describe("a menu's motion", () => {
  test("--lc-panel-* variables set its starting pose, its timing and its easing", async ({
    page,
  }) => {
    await visit(page, "components/menu")
    await page.evaluate(() => {
      const style = document.documentElement.style
      style.setProperty("--lc-panel-distance", "6px")
      style.setProperty("--lc-panel-scale", "0.9")
      style.setProperty("--lc-panel-duration", "280ms")
      style.setProperty("--lc-panel-ease", "linear")
      style.setProperty("--lc-panel-exit-duration", "50ms")
    })
    const trigger = page.getByRole("button", { name: "Project actions", exact: true })
    const menu = page.locator(`[id="${await trigger.getAttribute("aria-controls")}"]`)
    const motion = () =>
      menu.evaluate((panel) => {
        // A closed panel has no box, so its pose is read with one for the moment.
        const closed = !panel.matches(":popover-open")
        if (closed) panel.style.display = "block"
        const style = getComputedStyle(panel)
        const motion = {
          transform: style.transform,
          duration: style.transitionDuration.split(",")[0],
          ease: style.transitionTimingFunction.match(/^[^,(]+(\([^)]*\))?/)[0],
        }
        if (closed) panel.style.display = ""
        return motion
      })
    expect(await motion()).toEqual({
      transform: "matrix(0.9, 0, 0, 0.9, 0, -6)",
      duration: "0.05s",
      ease: "cubic-bezier(0.3, 0, 0.8, 0.15)",
    })
    await trigger.click()
    await expect(menu).toBeVisible()
    await expect.poll(motion).toEqual({ transform: "none", duration: "0.28s", ease: "linear" })
  })
})

test.describe("menu items on a mouse", () => {
  test("are 32px rows with 16px corners, concentric with the 8px padded 24px panel", async ({
    page,
  }) => {
    await visit(page, "components/menu")
    await page.getByRole("button", { name: "Project actions", exact: true }).click()
    const panel = page.getByRole("menu", { name: "Project actions" })
    await expect(panel).toBeVisible()
    await settled(page)
    const { heights, radius, panelRadius, padding } = await panel.evaluate((element) => {
      const item = element.querySelector("[role=menuitem]")
      const style = getComputedStyle(item)
      return {
        heights: [...element.querySelectorAll("[role=menuitem]")].map((row) =>
          Math.round(row.getBoundingClientRect().height),
        ),
        radius: Number.parseFloat(style.borderTopLeftRadius),
        panelRadius: Number.parseFloat(getComputedStyle(element).borderTopLeftRadius),
        padding: Number.parseFloat(getComputedStyle(element).paddingLeft),
      }
    })
    for (const height of heights) expect(height, JSON.stringify(heights)).toBeGreaterThanOrEqual(32)
    expect(Math.min(...heights), JSON.stringify(heights)).toBe(32)
    expect(radius).toBeCloseTo(panelRadius - padding, 0)
  })
})

// The menu's glass in dark (LCUI-37): a denser --accent fill with an edge, a quieter backdrop and a
// hover in the panel's own colour, which stays opaque so --lc-surface matches the row.
test.describe("the menu's glass", () => {
  const look = (page, theme) =>
    page.evaluate((theme) => {
      document.documentElement.dataset.theme = theme
      const menu = document.querySelector(".lc-glass--menu")
      const style = getComputedStyle(menu)
      const probe = document.createElement("span")
      menu.append(probe)
      const colour = (value) => {
        probe.style.backgroundColor = value
        return getComputedStyle(probe).backgroundColor
      }
      // The fill is the page's --accent, resolved on the root like every floating glass; a popover's
      // own --accent is a step lighter, so the probe sits on the root.
      const rootProbe = document.createElement("span")
      document.documentElement.append(rootProbe)
      rootProbe.style.backgroundColor = "color-mix(in oklab, var(--accent) 84%, transparent)"
      const accent84 = getComputedStyle(rootProbe).backgroundColor
      rootProbe.remove()
      const result = {
        fill: style.backgroundColor,
        edge: style.borderTopColor,
        backdrop: style.backdropFilter,
        accent: colour("var(--accent)"),
        accent84,
        hoverColour: colour("var(--lc-row-hover-bg)"),
        hoverDark: colour("color-mix(in oklab, var(--accent), var(--foreground) 8%)"),
        hoverLight: colour("color-mix(in oklab, var(--background), var(--foreground) 6%)"),
      }
      probe.remove()
      return result
    }, theme)

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/menu")
  })

  test("dark: the floating glass step (accent 84%), a 10% edge, 140% saturation and an opaque hover", async ({
    page,
  }) => {
    const result = await look(page, "dark")
    expect(result.fill, JSON.stringify(result)).toBe(result.accent84)
    expect(result.edge, JSON.stringify(result)).toBe("rgba(255, 255, 255, 0.1)")
    expect(result.backdrop, JSON.stringify(result)).toContain("saturate(1.4)")
    expect(result.hoverColour, JSON.stringify(result)).toBe(result.hoverDark)
    expect(result.hoverColour, JSON.stringify(result)).not.toContain("/")
  })

  test("light: the backdrop keeps 160% saturation and the hover is the page's colour lifted", async ({
    page,
  }) => {
    const result = await look(page, "light")
    expect(result.backdrop, JSON.stringify(result)).toContain("saturate(1.6)")
    expect(result.hoverColour, JSON.stringify(result)).toBe(result.hoverLight)
  })
})

test.describe("an open menu's trigger", () => {
  test("Holds still while the pointer moves from it into the menu, so the menu does not move", async ({
    page,
  }) => {
    await visit(page, "components/menu")
    const trigger = page.getByRole("button", { name: "Project actions", exact: true })
    await trigger.click()
    const menu = page.getByRole("menu")
    await expect(menu).toBeVisible()
    await settled(page)
    const top = async () => ({
      trigger: (await trigger.boundingBox()).y,
      menu: (await menu.boundingBox()).y,
    })
    const box = await trigger.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    const onTrigger = await top()
    const item = await page.getByRole("menuitem").first().boundingBox()
    await page.mouse.move(item.x + item.width / 2, item.y + item.height / 2)
    expect(await top()).toEqual(onTrigger)
  })
})
