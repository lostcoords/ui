import { expect, installColor, near, tab, test, visit } from "./support.js"

test.describe("buttons", () => {
  const preview = (page, text) =>
    page.locator("[data-example-preview]").filter({ hasText: text }).first()
  const setTheme = (page, theme) =>
    page.evaluate((theme) => {
      document.documentElement.dataset.theme = theme
      document.documentElement.removeAttribute("data-palette")
    }, theme)

  test.beforeEach(async ({ page }) => {
    await installColor(page)
    await visit(page, "components/button")
  })

  // lc-press-fill on a host's own control: with no ink named, the hover leaves its text colour alone.
  test("a control of your own with lc-press-fill keeps its text colour while hovered", async ({
    page,
  }) => {
    await page.evaluate(() => {
      document.body.insertAdjacentHTML(
        "afterbegin",
        '<button id="own" class="lc-press-fill" style="color: rgb(1, 2, 3); --lc-button-bg: rgb(250, 250, 250)">Own</button>',
      )
    })
    const own = page.locator("#own")
    await own.hover()
    expect(await own.evaluate((element) => getComputedStyle(element).color)).toBe("rgb(1, 2, 3)")
    expect(await own.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe(
      "rgb(250, 250, 250)",
    )
  })

  // color-mix() takes only colours, so a gradient mixed toward the ink would paint nothing (LCUI-241).
  test("a gradient fill stays on hover, press and while open", async ({ page }) => {
    await page.evaluate(() => {
      const fill = "--lc-button-bg: linear-gradient(rgb(200, 0, 0), rgb(0, 0, 200))"
      document.body.insertAdjacentHTML(
        "afterbegin",
        `<button id="gradient" class="lc-button" style="${fill}">Go</button>
         <button id="open" class="lc-button" aria-expanded="true" style="${fill}">Open</button>
         <button id="both" class="lc-button" style="${fill}; --lc-button-hover-bg: linear-gradient(red, blue)">Both</button>
         <button id="solid" class="lc-button" style="${fill}; --lc-button-hover-bg: rgb(1, 2, 3)">Solid</button>`,
      )
    })
    const image = (id) =>
      page.locator(id).evaluate((element) => getComputedStyle(element).backgroundImage)
    const rest = await image("#gradient")
    expect(rest).toContain("linear-gradient")
    expect(await image("#open")).toBe(rest)
    await page.locator("#gradient").hover()
    expect(await image("#gradient")).toBe(rest)
    await page.mouse.down()
    expect(await image("#gradient")).toBe(rest)
    await page.mouse.up()
    await page.locator("#both").hover()
    expect(await image("#both")).toBe("linear-gradient(rgb(255, 0, 0), rgb(0, 0, 255))")
    await page.locator("#solid").hover()
    expect(await image("#solid")).toBe("none")
    await expect(page.locator("#solid")).toHaveCSS("background-color", "rgb(1, 2, 3)")
  })

  // The lift moves the button, so a pointer resting on its bottom edge would lift it away, end the
  // hover, drop it back, and flicker for as long as it rested there.
  test("a pointer resting on the bottom edge keeps the button hovered and steady", async ({
    page,
  }) => {
    const button = preview(page, "Remove member").getByRole("button").first()
    await button.scrollIntoViewIfNeeded()
    const rest = await button.boundingBox()
    await page.mouse.move(rest.x + rest.width / 2, rest.y + rest.height / 2)
    await page.mouse.move(rest.x + rest.width / 2, rest.y + rest.height - 0.5)
    await button.evaluate((node) => {
      node.dataset.leaves = "0"
      node.addEventListener("mouseout", () => {
        node.dataset.leaves = String(Number(node.dataset.leaves) + 1)
      })
    })
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          let frames = 0
          const tick = () => (++frames < 40 ? requestAnimationFrame(tick) : resolve())
          requestAnimationFrame(tick)
        }),
    )
    expect(await button.evaluate((node) => node.matches(":hover"))).toBe(true)
    expect(await button.evaluate((node) => node.dataset.leaves)).toBe("0")
    const lifted = await button.boundingBox()
    expect(lifted.y).toBeLessThan(rest.y)
  })

  for (const reducedMotion of ["no-preference", "reduce"]) {
    test(`adjacent actions own their edges and stay put (${reducedMotion})`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion })
      const rows = preview(page, "Rename project").getByRole("button")
      const first = rows.first()
      const next = rows.last()
      await next.hover()
      // Align the shared boundary to a whole CSS pixel so the two pointer samples are
      // unambiguous even when the examples above the pair have fractional heights.
      await first.evaluate((row) => {
        const { bottom } = row.getBoundingClientRect()
        row.parentElement.style.translate = `0 ${Math.round(bottom) - bottom}px`
      })
      const rest = await first.boundingBox()
      const fill = () => first.evaluate((row) => getComputedStyle(row).backgroundColor)
      const idle = await fill()
      const x = rest.x + rest.width / 2
      const edge = Math.round(rest.y + rest.height)
      await page.mouse.move(x, edge - 1)
      expect(await first.evaluate((row) => row.matches(":hover"))).toBe(true)
      expect(await first.boundingBox()).toEqual(rest)
      expect(await fill()).not.toBe(idle)
      await page.mouse.down()
      expect(await first.evaluate((row) => row.matches(":active"))).toBe(true)
      expect(await first.boundingBox()).toEqual(rest)
      await page.mouse.up()
      await page.mouse.move(x, edge)
      expect(await next.evaluate((row) => row.matches(":hover"))).toBe(true)
      await first.focus()
      await tab(page)
      await expect(next).toBeFocused()
      await expect(next).toHaveCSS("outline-style", "solid")
    })
  }

  test.describe("destructive tones", () => {
    // The four destructive buttons on the page background: the ghost's resting fill and each ink's contrast.
    const tones = async (page, theme) => {
      await setTheme(page, theme)
      return preview(page, "Remove member").evaluate((stage) => {
        const { paint, contrast } = window.lcColor
        stage.style.backgroundColor = "var(--background)"
        for (const button of stage.querySelectorAll("button"))
          for (const animation of button.getAnimations()) animation.finish()
        const behind = paint(getComputedStyle(stage).backgroundColor)
        const [ghost, outline, secondary, solid] = stage.querySelectorAll("button")
        const ink = (button) => paint(getComputedStyle(button).color)
        return {
          ghostRest: getComputedStyle(ghost).backgroundColor,
          ghostInk: contrast(ink(ghost), behind),
          outlineInk: contrast(ink(outline), behind),
          secondaryInk: contrast(
            ink(secondary),
            paint(getComputedStyle(secondary).backgroundColor),
          ),
          solidInk: contrast(ink(solid), paint(getComputedStyle(solid).backgroundColor)),
        }
      })
    }

    for (const theme of ["light", "dark"]) {
      test(`a destructive ghost stays transparent at rest (${theme})`, async ({ page }) => {
        expect((await tones(page, theme)).ghostRest).toBe("rgba(0, 0, 0, 0)")
      })

      test(`destructive tones keep AA ink in ${theme}`, async ({ page }) => {
        const t = await tones(page, theme)
        expect(
          Math.min(t.ghostInk, t.outlineInk, t.secondaryInk, t.solidInk),
          JSON.stringify(t),
        ).toBeGreaterThanOrEqual(4.5)
      })
    }
  })

  // The value trigger: one component for every control that shows a value and opens a chooser.
  test.describe("the select trigger", () => {
    const stage = (page) => preview(page, "All members")
    const currency = (page) => page.getByRole("button", { name: "Currency: EUR", exact: true })
    const filled = (page) => stage(page).locator(".lc-select-trigger--filled").first()
    const ghost = (page) =>
      stage(page).locator(".lc-select-trigger--ghost:not(.lc-select-trigger--subheading)")
    const measure = (page) =>
      stage(page).evaluate((stage) => {
        const trigger = stage.querySelector(".lc-select-trigger--field")
        const box = trigger.getBoundingClientRect()
        const label = trigger
          .querySelector("[data-slot=select-trigger-value]")
          .getBoundingClientRect()
        const chevron = trigger.querySelector("[data-icon=inline-end]").getBoundingClientRect()
        const pill = stage.querySelector(".lc-select-trigger--filled")
        return {
          labelInset: label.left - box.left,
          chevronInset: box.right - chevron.right,
          fieldFont: getComputedStyle(trigger).fontSize,
          pillFont: getComputedStyle(pill).fontSize,
          pillWeight: getComputedStyle(pill).fontWeight,
        }
      })
    const semantics = (page) =>
      stage(page).evaluate((stage) =>
        [...stage.querySelectorAll("[data-slot=select-trigger]")].map((trigger) => ({
          popup: trigger.getAttribute("aria-haspopup"),
          expanded: trigger.getAttribute("aria-expanded"),
          pressed: trigger.hasAttribute("aria-pressed"),
        })),
      )
    const openWithEnter = async (page) => {
      await currency(page).focus()
      await page.keyboard.press("Enter")
      await expect
        .poll(() => page.evaluate(() => document.activeElement?.getAttribute("role") ?? ""))
        .toMatch(/^menuitem/)
    }
    // The trigger's fill and edge at rest, beside the theme colours it is compared with.
    const look = (locator) =>
      locator.evaluate((trigger) => {
        for (const animation of trigger.getAnimations()) animation.finish()
        const { resolve } = window.lcColor
        const style = getComputedStyle(trigger)
        return {
          fill: style.backgroundColor,
          edge: style.borderTopColor,
          secondary: resolve("var(--secondary)", trigger.parentElement),
          accent: resolve("var(--accent)", trigger.parentElement),
          pill: resolve("var(--lc-pill-bg, var(--accent))", trigger.parentElement),
          primary: resolve("var(--primary)", trigger.parentElement),
        }
      })
    const atRest = async (page, theme) => {
      await setTheme(page, theme)
      await page.mouse.move(0, 0)
      return look(filled(page))
    }
    const hovered = async (page) => {
      await filled(page).hover()
      return look(filled(page))
    }

    test("the select trigger label starts at the inline start", async ({ page }) => {
      const { labelInset } = await measure(page)
      expect(labelInset, `${labelInset}px`).toBeLessThan(20)
    })

    test("the select trigger chevron sits at the inline end", async ({ page }) => {
      const { chevronInset } = await measure(page)
      expect(chevronInset, `${chevronInset}px`).toBeLessThan(16)
    })

    test("a field select trigger keeps field text at 16px", async ({ page }) => {
      const { fieldFont } = await measure(page)
      expect(near(fieldFont, 16), fieldFont).toBe(true)
    })

    test("a filled select trigger labels at 14px / 500", async ({ page }) => {
      const { pillFont, pillWeight } = await measure(page)
      expect([near(pillFont, 14), pillWeight], `${pillFont} / ${pillWeight}`).toEqual([true, "500"])
    })

    // Semantics: the name says what the value is, aria-haspopup says what opens, no aria-pressed.
    test("a select trigger is named by what it is and its value (Currency: EUR)", async ({
      page,
    }) => {
      await expect(currency(page)).toHaveCount(1)
    })

    test("every select trigger declares a menu (starting collapsed) or a dialog (no aria-expanded) and never takes aria-pressed", async ({
      page,
    }) => {
      const triggers = await semantics(page)
      expect(triggers.length).toBeGreaterThan(0)
      for (const trigger of triggers) {
        const declared =
          (trigger.popup === "menu" && trigger.expanded === "false") ||
          (trigger.popup === "dialog" && trigger.expanded === null)
        expect(declared && !trigger.pressed, JSON.stringify(triggers)).toBe(true)
      }
    })

    test("a select trigger opens the dialog it declares and takes focus back @LCUI-147-dialog", async ({
      page,
    }) => {
      const trigger = stage(page).locator("[data-slot=select-trigger][aria-haspopup=dialog]")
      await trigger.press("Enter")
      const dialog = page.getByRole("dialog", { name: "Choose currency" })
      await expect(dialog).toBeVisible()
      await expect(trigger).toHaveAttribute("aria-controls", await dialog.getAttribute("id"))
      await page.keyboard.press("Escape")
      await expect(dialog).toBeHidden()
      await expect(trigger).toBeFocused()
    })

    // Keyboard: Enter opens the menu with focus inside, Escape closes it and returns focus.
    test("Enter opens a select trigger's menu and marks it expanded", async ({ page }) => {
      await openWithEnter(page)
      await expect(currency(page)).toHaveAttribute("aria-expanded", "true")
    })

    test("Escape closes the menu and returns focus to the trigger", async ({ page }) => {
      await openWithEnter(page)
      await page.keyboard.press("Escape")
      await expect(currency(page)).toBeFocused()
      await expect(currency(page)).toHaveAttribute("aria-expanded", "false")
    })

    // Looks: filled rests on --lc-pill-bg (--accent on the page, --secondary on a surface) with no
    // edge, darker on hover and while open, never primary;
    // a picked filter fills with primary-soft; ghost hovers --accent.
    for (const theme of ["light", "dark"]) {
      test(`${theme}: a filled select trigger rests on the pill fill with no outline`, async ({
        page,
      }) => {
        const rest = await atRest(page, theme)
        expect([rest.fill, rest.edge], JSON.stringify(rest)).toEqual([
          rest.pill,
          "rgba(0, 0, 0, 0)",
        ])
      })

      test(`${theme}: a filled select trigger darkens on hover`, async ({ page }) => {
        const rest = await atRest(page, theme)
        expect((await hovered(page)).fill).not.toBe(rest.fill)
      })

      test(`${theme}: an open select trigger keeps the hover fill, never primary`, async ({
        page,
      }) => {
        await atRest(page, theme)
        const hover = await hovered(page)
        await page.mouse.move(0, 0)
        await filled(page).click()
        await expect(filled(page)).toHaveAttribute("aria-expanded", "true")
        const open = await look(filled(page))
        expect(open.fill, JSON.stringify(open)).toBe(hover.fill)
        expect(open.fill, JSON.stringify(open)).not.toBe(open.primary)
      })

      test(`${theme}: a picked filter trigger fills with primary-soft`, async ({ page }) => {
        const rest = await atRest(page, theme)
        const picked = await look(stage(page).locator("[data-slot=select-trigger][data-selected]"))
        expect(picked.fill, JSON.stringify(picked)).not.toBe(rest.fill)
        expect(picked.fill, JSON.stringify(picked)).not.toBe(picked.primary)
      })

      test(`${theme}: a ghost select trigger hovers --accent`, async ({ page }) => {
        await atRest(page, theme)
        await ghost(page).hover()
        const hover = await look(ghost(page))
        expect(hover.fill, JSON.stringify(hover)).toBe(hover.accent)
      })
    }
  })

  test.describe("the split button", () => {
    const split = (page) => preview(page, "Add expense")
    const toggle = (page) => split(page).locator("button[aria-haspopup=menu]")
    const fill = (locator) =>
      locator.evaluate((element) => getComputedStyle(element).backgroundColor)
    const geometry = (page) =>
      split(page).evaluate((stage) => {
        const [action, toggle] = stage.querySelectorAll("button")
        const a = action.getBoundingClientRect()
        const t = toggle.getBoundingClientRect()
        return {
          sameHeight: Math.abs(a.height - t.height) < 0.5,
          joined: Math.abs(t.left - a.right) < 0.5,
          square: Math.abs(t.width - t.height) < 0.5,
          divider: getComputedStyle(toggle).borderInlineStartWidth,
          outerRadius: Number.parseFloat(getComputedStyle(action).borderStartStartRadius),
          innerRadius: Number.parseFloat(getComputedStyle(action).borderStartEndRadius),
        }
      })

    test("the split action and toggle form one joined pill", async ({ page }) => {
      const { sameHeight, joined } = await geometry(page)
      expect({ sameHeight, joined }).toEqual({ sameHeight: true, joined: true })
    })

    test("the split toggle is a square hit target", async ({ page }) => {
      expect((await geometry(page)).square).toBe(true)
    })

    test("the split toggle draws a divider on its inline start", async ({ page }) => {
      const { divider } = await geometry(page)
      expect(near(divider, 1), divider).toBe(true)
    })

    test("only the pill's outer corners are rounded", async ({ page }) => {
      const { outerRadius, innerRadius } = await geometry(page)
      expect(outerRadius).toBeGreaterThan(0)
      expect(innerRadius).toBe(0)
    })

    test("the split toggle opens its menu", async ({ page }) => {
      await toggle(page).click()
      await expect(toggle(page)).toHaveAttribute("aria-expanded", "true")
    })

    test("the open split toggle keeps its pressed fill", async ({ page }) => {
      const rest = await fill(toggle(page))
      await toggle(page).click()
      await expect(toggle(page)).toHaveAttribute("aria-expanded", "true")
      await page.mouse.move(0, 0)
      await expect.poll(() => fill(toggle(page))).not.toBe(rest)
    })

    test("split buttons join for secondary, outline and ghost at every size", async ({ page }) => {
      const variants = await preview(page, "Export").evaluate((stage) =>
        [...stage.querySelectorAll("[data-slot=split-button]")].map((group) => {
          const [action, toggle] = group.querySelectorAll("button")
          const a = action.getBoundingClientRect()
          const t = toggle.getBoundingClientRect()
          return (
            Math.abs(a.height - t.height) < 0.5 &&
            Math.abs(t.left - a.right) < 0.5 &&
            Math.abs(t.width - t.height) < 0.5
          )
        }),
      )
      expect(variants).toEqual([true, true, true])
    })
  })

  test.describe("a pending button", () => {
    // The button's look as rendered (disabled and busy), then without aria-busy, then enabled.
    const pending = (page) =>
      preview(page, "Saving").evaluate((stage) => {
        const button = stage.querySelector("button")
        const look = () => {
          getComputedStyle(button).color
          for (const animation of button.getAnimations()) animation.finish()
          const { backgroundColor, color, cursor, width } = getComputedStyle(button)
          const spinner = getComputedStyle(button, "::after")
          return {
            backgroundColor,
            color,
            cursor,
            width,
            spinner: spinner.animationName,
            arc: spinner.borderInlineStartColor,
          }
        }
        const busy = look()
        button.removeAttribute("aria-busy")
        const disabled = look()
        button.disabled = false
        const enabled = look()
        return { busy, disabled, enabled }
      })

    test("a busy button keeps its fill and width, clears its content and turns a spinner in its ink", async ({
      page,
    }) => {
      const { busy, enabled } = await pending(page)
      const detail = JSON.stringify({ busy, enabled })
      expect(busy.backgroundColor, detail).toBe(enabled.backgroundColor)
      expect(busy.width, detail).toBe(enabled.width)
      expect(busy.cursor).toBe("progress")
      expect(busy.color).toBe("rgba(0, 0, 0, 0)")
      expect(busy.spinner).toBe("spin")
      expect(busy.arc, detail).toBe(enabled.color)
      expect(enabled.spinner).toBe("none")
    })

    test("a disabled button that is not busy still reads as unavailable", async ({ page }) => {
      const { disabled, enabled } = await pending(page)
      expect(disabled.backgroundColor, JSON.stringify({ disabled, enabled })).not.toBe(
        enabled.backgroundColor,
      )
      expect(disabled.cursor).toBe("not-allowed")
      expect(disabled.spinner).toBe("none")
    })

    test("the submit button of a form Turbo is sending and a link in flight show the same spinner", async ({
      page,
    }) => {
      const spinners = await page.evaluate(() => {
        const form = document.createElement("form")
        form.setAttribute("aria-busy", "true")
        form.innerHTML = '<button class="lc-button" disabled>Save</button>'
        const link = document.createElement("a")
        link.className = "lc-button lc-button--secondary"
        link.href = "#"
        link.textContent = "Load"
        link.dataset.lcPending = ""
        document.body.append(form, link)
        const turning = (element) => getComputedStyle(element, "::after").animationName
        const result = [turning(form.querySelector("button")), turning(link)]
        form.remove()
        link.remove()
        return result
      })
      expect(spinners).toEqual(["spin", "spin"])
    })
  })
})

test.describe("button icons", () => {
  const withIcon = (page, side) =>
    page.locator(`[data-example-preview] button:has(>svg[data-icon="inline-${side}"])`).first()
  const padding = (button) =>
    button.evaluate((button) => {
      const style = getComputedStyle(button)
      return {
        start: parseFloat(style.paddingInlineStart),
        end: parseFloat(style.paddingInlineEnd),
      }
    })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/button")
  })

  test("Leading icons reduce padding at the inline start", async ({ page }) => {
    const { start, end } = await padding(withIcon(page, "start"))
    expect(start).toBeLessThan(end)
  })

  test("Button icons remain vertically centered", async ({ page }) => {
    const offset = await withIcon(page, "start").evaluate((button) => {
      const svg = button.querySelector("svg").getBoundingClientRect()
      const rect = button.getBoundingClientRect()
      return Math.abs(svg.y + svg.height / 2 - rect.y - rect.height / 2)
    })
    expect(offset).toBeLessThan(1)
  })

  test("Icon padding follows the writing direction", async ({ page }) => {
    const button = withIcon(page, "start")
    const { start } = await padding(button)
    const right = await button.evaluate((button) => {
      button.dir = "rtl"
      return parseFloat(getComputedStyle(button).paddingRight)
    })
    expect(right).toBe(start)
  })

  test("Trailing icons reduce padding at the inline end", async ({ page }) => {
    const { start, end } = await padding(withIcon(page, "end"))
    expect(end).toBeLessThan(start)
  })
})

test.describe("button surfaces", () => {
  const themes = ["light", "dark"]
  const surfaces = ["--background", "--muted", "--accent"]
  const stageOf = (page, component) =>
    page.locator(`#example-${component === "button" ? 1 : 11} [data-example-preview]`).first()
  // Puts the page in a theme ("dark canvas" is the dark theme with data-surface="canvas") and the
  // stage on a surface, with the pointer away from every button.
  const dress = async (page, stage, theme, surface) => {
    await page.mouse.move(0, 0)
    await stage.evaluate(
      (stage, { theme, surface }) => {
        const [scheme, stacking] = theme.split(" ")
        document.documentElement.dataset.theme = scheme
        if (stacking) document.documentElement.dataset.surface = stacking
        else document.documentElement.removeAttribute("data-surface")
        document.documentElement.removeAttribute("data-palette")
        stage.style.backgroundColor = `var(${surface})`
        for (const animation of stage.getAnimations()) animation.finish()
        stage.scrollIntoView({ block: "center", behavior: "instant" })
      },
      { theme, surface },
    )
  }
  // A hovered variant's fill, and its label's contrast against that fill over the stage.
  const hoverLook = async (variant) => {
    await variant.hover({ force: true })
    return variant.evaluate((button) => {
      getComputedStyle(button).backgroundColor
      for (const animation of button.getAnimations()) animation.finish()
      const css = getComputedStyle(button)
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = 1
      const ctx = canvas.getContext("2d")
      const luminance = (color, backdrop) => {
        ctx.clearRect(0, 0, 1, 1)
        if (backdrop) {
          ctx.fillStyle = backdrop
          ctx.fillRect(0, 0, 1, 1)
        }
        ctx.fillStyle = color
        ctx.fillRect(0, 0, 1, 1)
        return [...ctx.getImageData(0, 0, 1, 1).data]
          .slice(0, 3)
          .map((n) => n / 255)
          .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
          .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0)
      }
      const backdrop = getComputedStyle(button.closest("[data-example-preview]")).backgroundColor
      const light = [luminance(css.color), luminance(css.backgroundColor, backdrop)].sort(
        (a, b) => a - b,
      )
      return {
        hovered: button.matches(":hover"),
        background: css.backgroundColor,
        contrast: (light[1] + 0.05) / (light[0] + 0.05),
      }
    })
  }
  const variantOf = (page, label) =>
    stageOf(page, "button").locator("button").filter({ hasText: label })
  // The secondary button's hover fill in a theme, on the page background.
  const secondaryHover = async (page, theme) => {
    await dress(page, stageOf(page, "button"), theme, "--background")
    return (await hoverLook(variantOf(page, "Secondary"))).background
  }

  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/button")
  })

  test("Button variants retain their fills, edges, materials and readable labels", async ({
    page,
  }) => {
    const failures = await stageOf(page, "button").evaluate((stage) => {
      const root = document.documentElement
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = 1
      const ctx = canvas.getContext("2d")
      const rgb = (css) => {
        ctx.clearRect(0, 0, 1, 1)
        ctx.fillStyle = css
        ctx.fillRect(0, 0, 1, 1)
        return [...ctx.getImageData(0, 0, 1, 1).data]
      }
      const luminance = (color) =>
        color
          .slice(0, 3)
          .map((n) => n / 255)
          .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
          .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0)
      const failures = []
      root.removeAttribute("data-palette")
      for (const theme of ["light", "dark"]) {
        root.dataset.theme = theme
        for (const animation of stage.getAnimations()) animation.finish()
        for (const button of stage.querySelectorAll("button")) {
          for (const animation of button.getAnimations()) animation.finish()
          const css = getComputedStyle(button)
          let fill = rgb(css.backgroundColor)
          const label = button.textContent.trim()
          if (label === "Ghost" || label === "Outline") {
            if (fill[3] !== 0) failures.push(`${theme}: ${label} is filled`)
            if (
              label === "Outline" &&
              (Number.parseFloat(css.borderTopWidth) < 1 || rgb(css.borderTopColor)[3] === 0)
            )
              failures.push(`${theme}: outline edge is missing`)
            fill = rgb(getComputedStyle(stage).backgroundColor)
          } else if (label === "Glass") {
            const solid =
              matchMedia("(prefers-reduced-transparency: reduce)").matches ||
              !(
                CSS.supports("backdrop-filter", "blur(1px)") ||
                CSS.supports("-webkit-backdrop-filter", "blur(1px)")
              )
            if (
              solid
                ? fill[3] !== 255
                : fill[3] === 0 ||
                  fill[3] === 255 ||
                  (css.backdropFilter || css.webkitBackdropFilter) === "none"
            )
              failures.push(`${theme}: glass material is missing`)
            ctx.fillStyle = getComputedStyle(stage).backgroundColor
            ctx.fillRect(0, 0, 1, 1)
            ctx.fillStyle = css.backgroundColor
            ctx.fillRect(0, 0, 1, 1)
            fill = [...ctx.getImageData(0, 0, 1, 1).data]
          } else if (fill[3] !== 255) {
            failures.push(`${theme}: ${label} is not filled`)
          }
          if (label !== "Glass" && css.boxShadow !== "none")
            failures.push(`${theme}: ${label} should be flat`)
          const light = [luminance(fill), luminance(rgb(css.color))].sort((a, b) => a - b)
          if ((light[1] + 0.05) / (light[0] + 0.05) < 4.5)
            failures.push(`${theme}: ${label} text contrast`)
        }
      }
      return failures
    })
    expect(failures).toEqual([])
  })

  for (const theme of themes) {
    for (const label of ["Primary", "Delete", "Outline", "Glass", "Secondary"]) {
      test(`${theme}: ${label} hover text remains readable`, async ({ page }) => {
        await dress(page, stageOf(page, "button"), theme, "--background")
        const hovered = await hoverLook(variantOf(page, label))
        expect(hovered.hovered).toBe(true)
        expect(hovered.contrast).toBeGreaterThanOrEqual(4.5)
      })
    }

    test(`${theme}: hover follows a custom base color without a separate hover color`, async ({
      page,
    }) => {
      const hover = await secondaryHover(page, theme)
      const custom = await variantOf(page, "Secondary").evaluate((button) => {
        button.style.setProperty("--lc-button-bg", "oklch(85% 0.08 200)")
        getComputedStyle(button).backgroundColor
        for (const animation of button.getAnimations()) animation.finish()
        return {
          hovered: button.matches(":hover"),
          background: getComputedStyle(button).backgroundColor,
        }
      })
      expect(custom.hovered).toBe(true)
      expect(custom.background).not.toBe(hover)
    })
  }

  test("a secondary menu trigger has a quieter hover than its open state", async ({ page }) => {
    await visit(page, "")
    const trigger = page.getByRole("button", { name: "Project actions" })
    const fill = () => trigger.evaluate((element) => getComputedStyle(element).backgroundColor)
    const rest = await fill()
    await trigger.hover()
    const hover = await fill()
    expect(hover).not.toBe(rest)
    await trigger.click()
    await expect(trigger).toHaveAttribute("aria-expanded", "true")
    const open = await fill()
    expect(open).not.toBe(hover)
    await page.mouse.move(0, 0)
    await expect.poll(fill).toBe(open)
    await page.keyboard.press("Escape")
    await expect.poll(fill).toBe(rest)
  })

  // One hover model: a ghost has no fill of its own to darken, so it takes --accent, the hover fill
  // of rows and menu items; secondary buttons darken their own fill.
  for (const component of ["button", "icon_button"]) {
    test.describe(`the ${component === "button" ? "ghost button" : "ghost icon button"}`, () => {
      const ghostOf = (page) => {
        const buttons = stageOf(page, component).locator("button")
        return component === "button" ? buttons.filter({ hasText: "Ghost" }) : buttons.first()
      }
      const look = (button) =>
        button.evaluate((button) => {
          getComputedStyle(button).backgroundColor
          for (const animation of button.getAnimations()) animation.finish()
          const css = getComputedStyle(button)
          const stage = button.closest("[data-example-preview]")
          const canvas = document.createElement("canvas")
          canvas.width = canvas.height = 1
          const ctx = canvas.getContext("2d")
          const rgb = (color) => {
            ctx.clearRect(0, 0, 1, 1)
            ctx.fillStyle = color
            ctx.fillRect(0, 0, 1, 1)
            return [...ctx.getImageData(0, 0, 1, 1).data]
          }
          const fill = rgb(css.backgroundColor)
          const backdrop = rgb(getComputedStyle(stage).backgroundColor)
          const probe = document.createElement("i")
          probe.style.color = "var(--accent)"
          button.parentElement.append(probe)
          const accent = getComputedStyle(probe).color
          probe.remove()
          return {
            hovered: button.matches(":hover"),
            background: css.backgroundColor,
            accent,
            alpha: fill[3],
            difference: Math.max(...fill.slice(0, 3).map((n, i) => Math.abs(n - backdrop[i]))),
            radius: Number.parseFloat(css.borderTopLeftRadius),
            width: button.offsetWidth,
            height: button.offsetHeight,
          }
        })
      // The ghost at rest on a surface, then with the pointer at its centre.
      const restThenHover = async (page, theme, surface) => {
        const button = ghostOf(page)
        await dress(page, stageOf(page, component), theme, surface)
        const resting = await look(button)
        const box = await button.boundingBox()
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
        return { resting, hovered: await look(button) }
      }

      for (const theme of themes) {
        for (const surface of surfaces) {
          test(`${component} ghost hovers --accent, apart from the secondary hover: ${theme} ${surface}`, async ({
            page,
          }) => {
            const secondary = await secondaryHover(page, theme)
            const { hovered } = await restThenHover(page, theme, surface)
            expect(hovered.background, JSON.stringify(hovered)).toBe(hovered.accent)
            expect(hovered.background, JSON.stringify(hovered)).not.toBe(secondary)
          })

          test(`${component} ghost is transparent at rest and shows its full rounded shape on hover: ${theme} ${surface}`, async ({
            page,
          }) => {
            const { resting, hovered } = await restThenHover(page, theme, surface)
            const detail = JSON.stringify({ resting, hovered })
            expect(resting.background, detail).toBe("rgba(0, 0, 0, 0)")
            expect(hovered.hovered, detail).toBe(true)
            expect(hovered.alpha, detail).toBe(255)
            if (surface !== "--accent") expect(hovered.difference, detail).toBeGreaterThanOrEqual(8)
            expect(hovered.radius, detail).toBeGreaterThan(0)
            expect([hovered.width, hovered.height], detail).toEqual([resting.width, resting.height])
          })
        }
      }
    })
  }

  test.describe("copy controls", () => {
    // Every copy button and field on the page, in each theme and stacking, on each surface: what
    // blends into its surface, and the lowest text contrast found.
    const copySurfaces = async (page) => {
      await page.mouse.move(0, 0)
      await visit(page, "components/copy_button")
      return page.evaluate(() => {
        const root = document.documentElement
        const stages = [...document.querySelectorAll("[data-example-preview]")]
        const canvas = document.createElement("canvas")
        canvas.width = canvas.height = 1
        const ctx = canvas.getContext("2d")
        const color = (css, backdrop, opacity = 1) => {
          ctx.clearRect(0, 0, 1, 1)
          ctx.globalAlpha = 1
          if (backdrop) {
            ctx.fillStyle = backdrop
            ctx.fillRect(0, 0, 1, 1)
          }
          ctx.globalAlpha = opacity
          ctx.fillStyle = css
          ctx.fillRect(0, 0, 1, 1)
          ctx.globalAlpha = 1
          return [...ctx.getImageData(0, 0, 1, 1).data]
        }
        const luminance = (rgb) =>
          rgb
            .slice(0, 3)
            .map((n) => n / 255)
            .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
            .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0)
        const contrast = (a, b) => {
          const x = [luminance(a), luminance(b)].sort((a, b) => a - b)
          return (x[1] + 0.05) / (x[0] + 0.05)
        }
        const failures = []
        let minimumText = Number.POSITIVE_INFINITY
        root.removeAttribute("data-palette")
        // Each theme on both ways of stacking surfaces: the default and data-surface="canvas".
        for (const theme of ["light", "dark"]) {
          const [scheme, stacking] = theme.split(" ")
          root.dataset.theme = scheme
          if (stacking) root.dataset.surface = stacking
          else root.removeAttribute("data-surface")
          for (const surface of ["--background", "--muted", "--accent"]) {
            for (const stage of stages) {
              stage.style.backgroundColor = `var(${surface})`
              for (const animation of stage.getAnimations()) animation.finish()
              const backdrop = getComputedStyle(stage).backgroundColor
              const background = color(backdrop)
              // A share dialog also has a dismiss button with its own surface rules.
              for (const control of stage.querySelectorAll('[data-slot="copy"] button, input')) {
                const ghost = control.classList.contains("lc-icon-button--ghost")
                for (const animation of control.getAnimations()) animation.finish()
                const css = getComputedStyle(control)
                const fill = color(css.backgroundColor, backdrop, Number(css.opacity))
                const difference = Math.max(
                  ...fill.slice(0, 3).map((n, i) => Math.abs(n - background[i])),
                )
                // On a matching surface the edge distinguishes an outlined control.
                const edge =
                  Number.parseFloat(css.borderTopWidth) > 0
                    ? Math.max(
                        ...color(css.borderTopColor, backdrop)
                          .slice(0, 3)
                          .map((n, i) => Math.abs(n - background[i])),
                      )
                    : 0
                if (control.tagName === "INPUT") {
                  if (difference < 8 && edge < 24)
                    failures.push(`${theme} ${surface}: field blends into its surface`)
                } else if (ghost) {
                  if (color(css.backgroundColor)[3] !== 0)
                    failures.push(`${theme} ${surface}: ghost is filled`)
                } else if (control.disabled) {
                  // Disabled buttons take a faint foreground tint over whatever is behind them.
                  if (color(css.backgroundColor)[3] === 0)
                    failures.push(`${theme} ${surface}: disabled control has no tint`)
                } else if (color(css.backgroundColor)[3] !== 255) {
                  failures.push(`${theme} ${surface}: filled control is transparent`)
                } else if (
                  difference < 8 &&
                  edge < 24 &&
                  (surface === "--background" || surface === "--muted")
                ) {
                  failures.push(
                    `${theme} ${surface}: ${control.getAttribute("aria-label") || control.tagName} blends into its surface`,
                  )
                }
                if (!control.disabled && !ghost)
                  minimumText = Math.min(minimumText, contrast(color(css.color), fill))
              }
            }
          }
        }
        return { failures, minimumText }
      })
    }

    test("Copy controls stay distinct on pages and cards, by fill or by edge", async ({ page }) => {
      expect((await copySurfaces(page)).failures).toEqual([])
    })

    test("Copy controls retain readable text in both themes", async ({ page }) => {
      expect((await copySurfaces(page)).minimumText).toBeGreaterThanOrEqual(4.5)
    })
  })
})

test.describe("an icon button with a count", () => {
  test("The count sits on its top corner, keeps the button's size and describes it", async ({
    page,
  }) => {
    await visit(page, "components/button")
    const button = page.locator("#example-17").getByRole("button", { name: "Filters" })
    const badge = button.locator("[data-slot=icon-button-count]")
    // Drawn from data-count, so the button holds no text its name, "Filters", leaves out.
    const drawn = (locator) =>
      locator.evaluate((element) => getComputedStyle(element, "::before").content)
    expect(await drawn(badge)).toBe('"3"')
    expect((await button.innerText()).trim()).toBe("")
    await expect(button).toHaveAccessibleDescription("3 on")
    const [box, count] = await Promise.all([button.boundingBox(), badge.boundingBox()])
    expect(Math.round(box.width)).toBe(40)
    expect(Math.round(box.height)).toBe(40)
    expect(count.y).toBeLessThan(box.y + 2)
    expect(count.x + count.width).toBeGreaterThan(box.x + box.width - 2)
    const inbox = page.locator("#example-17").getByRole("link", { name: "Inbox" })
    expect(await drawn(inbox.locator("[data-slot=icon-button-count]"))).toBe('"99+"')
    await expect(inbox).toHaveAccessibleDescription("128 unread")
    await expect(
      page
        .locator("#example-17")
        .getByRole("button", { name: "Requests" })
        .locator("[data-slot=icon-button-count]"),
    ).toHaveCount(0)
  })
})

test.describe("button icons", () => {
  test("a button's icon is 16px, a large one's 20px", async ({ page }) => {
    await visit(page, "components/button")
    const sizes = await page.evaluate(() =>
      ["lc-button", "lc-button lc-button--lg"].map((classes) => {
        const button = document.createElement("button")
        button.className = classes
        button.innerHTML = '<svg data-icon="inline-start" viewBox="0 0 24 24"></svg>Label'
        document.body.append(button)
        const width = button.querySelector("svg").getBoundingClientRect().width
        button.remove()
        return width
      }),
    )
    expect(sizes).toEqual([16, 20])
  })
})
