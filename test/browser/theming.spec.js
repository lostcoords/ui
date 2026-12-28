import { expect, test, visit } from "./support.js"

test.describe("dark theme roles", () => {
  // Each role resolved where it is used: on the page, on a card, in a dialog and on a card in it.
  // Colours come back as [r, g, b].
  const measure = async (page, surface) => {
    await visit(page, "components/button")
    await page.waitForFunction(() =>
      Boolean(getComputedStyle(document.documentElement).getPropertyValue("--background").trim()),
    )
    return page.evaluate((surface) => {
      const root = document.documentElement
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = 1
      const context = canvas.getContext("2d", { willReadFrequently: true })
      const channels = (color) => {
        context.clearRect(0, 0, 1, 1)
        context.fillStyle = color
        context.fillRect(0, 0, 1, 1)
        return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
      }
      const probe = document.createElement("div")
      probe.innerHTML = `
        <i data-role="page"></i>
        <div class="lc-card"><i data-role="card"></i></div>
        <dialog><i data-role="sheet"></i><div class="lc-card"><i data-role="sheet-card"></i></div></dialog>`
      document.body.append(probe)
      probe.querySelector("dialog").show()
      root.removeAttribute("data-palette")
      root.dataset.theme = "dark"
      if (surface === "canvas") root.dataset.surface = "canvas"
      else root.removeAttribute("data-surface")
      const roles = [
        "background",
        "card",
        "popover",
        "muted",
        "accent",
        "secondary",
        "border",
        "input",
        "foreground",
        "muted-foreground",
      ]
      return Object.fromEntries(
        ["page", "card", "sheet", "sheet-card"].map((where) => {
          const element = probe.querySelector(`[data-role="${where}"]`)
          element.style.transition = "none"
          return [
            where,
            Object.fromEntries(
              roles.map((role) => {
                element.style.color = `var(--${role})`
                return [role, channels(getComputedStyle(element).color)]
              }),
            ),
          ]
        }),
      )
    }, surface)
  }
  const close = (actual, expected) => {
    const want = expected.match(/\w\w/g).map((pair) => Number.parseInt(pair, 16))
    return actual.every((channel, index) => Math.abs(channel - want[index]) <= 1)
  }
  // APCA 0.0.98G-4g, text on a background, as a positive Lc rounded as APCA reports it.
  const lc = (text, background) => {
    const y = (rgb) =>
      rgb
        .map((n) => (n / 255) ** 2.4)
        .reduce((sum, n, i) => sum + n * [0.2126729, 0.7151522, 0.072175][i], 0)
    // biome-ignore lint/suspicious/noApproximativeNumericConstant: APCA's black clamp is 1.414, not the square root of 2
    const clamp = (value) => (value > 0.022 ? value : value + (0.022 - value) ** 1.414)
    const [txt, bg] = [clamp(y(text)), clamp(y(background))]
    const contrast =
      bg > txt ? (bg ** 0.56 - txt ** 0.57) * 1.14 : (bg ** 0.65 - txt ** 0.62) * 1.14
    return Math.abs(contrast) < 0.1 ? 0 : Math.round(Math.abs(contrast * 100) - 2.7)
  }
  // The fill of each surface text sits on.
  const fills = (at) => ({
    page: at.page.background,
    card: at.page.card,
    sheet: at.page.popover,
    "card in a sheet": at["sheet-card"].card,
  })

  for (const surface of ["default"]) {
    const label = surface === "canvas" ? "dark canvas" : "dark"

    for (const [where, role, hex] of [
      ["page", "background", "16181b"],
      ["page", "card", "1e2125"],
      ["page", "popover", "22252a"],
      ["page", "muted", "1e2125"],
      ["page", "accent", "2a2e34"],
      ["page", "border", "40464f"],
      ["page", "input", "747474"],
      ["page", "secondary", "353a42"],
      ["page", "foreground", "e7eaee"],
      ["page", "muted-foreground", "b5bcc5"],
      ["card", "secondary", "353a42"],
      ["sheet-card", "card", "2a2e34"],
      ["sheet", "accent", "31363d"],
      ["sheet", "secondary", "3a4048"],
    ]) {
      test(`${label}: --${role} ${where === "page" ? "" : `in the ${where.replace("-", " ")} `}is #${hex}`, async ({
        page,
      }) => {
        const at = await measure(page, surface)
        expect(close(at[where][role], hex), `rgb(${at[where][role].join(", ")})`).toBe(true)
      })
    }

    for (const name of ["page", "card", "sheet", "card in a sheet"]) {
      if (name !== "sheet")
        test(`${label}: text keeps APCA Lc 88 on the ${name}`, async ({ page }) => {
          const at = await measure(page, surface)
          expect(lc(at.page.foreground, fills(at)[name])).toBeGreaterThanOrEqual(88)
        })

      test(`${label}: secondary text keeps APCA Lc 60 on the ${name}`, async ({ page }) => {
        const at = await measure(page, surface)
        expect(lc(at.page["muted-foreground"], fills(at)[name])).toBeGreaterThanOrEqual(60)
      })
    }
  }
})

test.describe("default palette", () => {
  // The kit's own tokens in one theme, with no palette applied: each as [r, g, b], plus the colours
  // the first example's primary button paints with.
  const measure = async (page, theme) => {
    await visit(page, "components/button")
    await expect(page.locator("#example-0 [data-example-preview] button").first()).toBeVisible()
    return page.evaluate((theme) => {
      const root = document.documentElement
      root.removeAttribute("data-palette")
      root.dataset.theme = theme
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = 1
      const context = canvas.getContext("2d", { willReadFrequently: true })
      const rgb = (color) => {
        context.clearRect(0, 0, 1, 1)
        context.fillStyle = color
        context.fillRect(0, 0, 1, 1)
        return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
      }
      const style = getComputedStyle(root)
      const names = [
        "--background",
        "--muted",
        "--accent",
        "--foreground",
        "--muted-foreground",
        "--input",
        "--secondary",
        "--border",
        "--primary",
        "--primary-foreground",
        "--success",
        "--warning",
        "--destructive",
      ]
      const element = document.querySelector("#example-0 [data-example-preview] button")
      for (const animation of element.getAnimations()) animation.finish()
      const button = getComputedStyle(element)
      return {
        tokens: Object.fromEntries(names.map((name) => [name, rgb(style.getPropertyValue(name))])),
        button: { background: rgb(button.backgroundColor), text: rgb(button.color) },
      }
    }, theme)
  }
  const spread = (color) => Math.max(...color) - Math.min(...color)
  const luminance = (color) =>
    color
      .map((n) => n / 255)
      .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
      .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0)
  const contrast = (a, b) => {
    const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
    return (high + 0.05) / (low + 0.05)
  }

  test("Light mode uses a brighter page than its cards", async ({ page }) => {
    const { tokens } = await measure(page, "light")
    expect(tokens["--background"]).toEqual([255, 255, 255])
    expect(tokens["--muted"]).toEqual([247, 248, 250])
    expect(tokens["--accent"]).toEqual([237, 240, 244])
    expect(tokens["--secondary"]).toEqual([232, 236, 241])
    expect(tokens["--border"]).toEqual([220, 225, 232])
    expect(tokens["--foreground"]).toEqual([25, 32, 43])
    expect(tokens["--muted-foreground"]).toEqual([88, 99, 115])
    expect(luminance(tokens["--background"])).toBeGreaterThan(luminance(tokens["--muted"]))
  })

  for (const theme of ["light", "dark"]) {
    test(`${theme}: default primary actions stay neutral`, async ({ page }) => {
      const { tokens, button } = await measure(page, theme)
      const fill = theme === "light" ? [26, 32, 42] : [237, 240, 244]
      const ink = theme === "light" ? [255, 255, 255] : [22, 24, 27]
      expect(tokens["--primary"]).toEqual(fill)
      expect(tokens["--primary-foreground"]).toEqual(ink)
      expect(button.background).toEqual(fill)
      expect(button.text).toEqual(ink)
    })

    test(`${theme}: primary action text meets AA contrast`, async ({ page }) => {
      const { button } = await measure(page, theme)
      expect(
        contrast(button.background, button.text),
        JSON.stringify(button),
      ).toBeGreaterThanOrEqual(4.5)
    })

    test(`${theme}: muted text remains readable on cards`, async ({ page }) => {
      const { tokens } = await measure(page, theme)
      for (const name of ["--foreground", "--muted-foreground"]) {
        expect(contrast(tokens[name], tokens["--muted"]), name).toBeGreaterThanOrEqual(4.5)
      }
    })

    test(`${theme}: status colors remain available`, async ({ page }) => {
      const { tokens } = await measure(page, theme)
      const grey = ["--success", "--warning", "--destructive"].filter(
        (name) => spread(tokens[name]) <= 1,
      )
      expect(grey, JSON.stringify(tokens)).toEqual([])
    })
  }
})

test.describe("scoped role overrides", () => {
  // A section at the top of the foundations page holding one rendered button, selected toggle,
  // input, icon badge, reading link and three status badges, in the given theme with no palette.
  const stage = async (page, mode) => {
    await visit(page, "components/foundations")
    const sources = {}
    for (const component of ["button", "toggle", "input", "icon_badge"])
      sources[component] = await (await page.request.get(`/components/${component}.html`)).text()
    await page.evaluate(
      ({ sources, mode }) => {
        document.documentElement.dataset.theme = mode
        document.documentElement.removeAttribute("data-palette")
        const fixture = document.createElement("section")
        fixture.id = "theme-role-verification"
        fixture.style.cssText =
          "padding: 24px; background: var(--background); color: var(--foreground)"
        const selectors = { button: "button", toggle: "button", input: "input", icon_badge: "span" }
        for (const [name, html] of Object.entries(sources)) {
          const doc = new DOMParser().parseFromString(html, "text/html")
          const element = doc.querySelector(
            `${name === "icon_badge" ? "#example-1 " : ""}[data-example-preview] ${selectors[name]}`,
          )
          if (!element) throw new Error(`No rendered ${name} example`)
          const copy = document.importNode(element, true)
          copy.id = `theme-probe-${name}`
          fixture.append(copy)
        }
        const prose = document.createElement("div")
        prose.className = document.querySelector(".lc-prose").className
        prose.innerHTML =
          '<a id="theme-probe-link" href="#theme-role-verification">A reading link</a>'
        fixture.append(prose)
        for (const role of ["success", "warning", "destructive"]) {
          const badge = document.createElement("span")
          badge.id = `theme-probe-${role}`
          badge.className = `lc-badge lc-badge--${role}`
          badge.textContent = role
          fixture.append(badge)
        }
        const style = document.createElement("style")
        style.textContent =
          "#theme-role-verification * { transition: none !important; animation: none !important; }"
        fixture.append(style)
        document.querySelector("#main").prepend(fixture)
      },
      { sources, mode },
    )
    await page.locator("#theme-probe-input").focus()
  }
  const values = (page) =>
    page.evaluate(() => {
      const style = (name) => getComputedStyle(document.getElementById(`theme-probe-${name}`))
      return {
        button: style("button").backgroundColor,
        buttonText: style("button").color,
        link: style("link").color,
        toggleText: style("toggle").color,
        toggleFill: style("toggle").backgroundColor,
        iconBadge: style("icon_badge").backgroundColor,
        statuses: ["success", "warning", "destructive"].map((role) => [
          style(role).color,
          style(role).backgroundColor,
        ]),
      }
    })
  // The probes' colours before and after the section overrides the primary and feedback roles.
  const overridden = async (page, mode) => {
    await stage(page, mode)
    const before = await values(page)
    await page.locator("#theme-role-verification").evaluate((element) => {
      element.style.setProperty("--primary", "#135ac4")
      element.style.setProperty("--primary-foreground", "#fff")
      element.style.setProperty("--success", "#17683d")
      element.style.setProperty("--warning", "#806000")
      element.style.setProperty("--destructive", "#a82235")
    })
    return { before, after: await values(page) }
  }

  for (const mode of ["light", "dark"]) {
    test(`${mode}: a scoped primary override updates buttons`, async ({ page }) => {
      const { before, after } = await overridden(page, mode)
      expect(after.button).not.toBe(before.button)
    })

    test(`${mode}: buttons, reading links and selected toggles use the same primary color`, async ({
      page,
    }) => {
      const { after } = await overridden(page, mode)
      expect([after.link, after.toggleFill], JSON.stringify(after)).toEqual([
        after.button,
        after.button,
      ])
      expect(after.toggleText, JSON.stringify(after)).toBe(after.buttonText)
    })

    test(`${mode}: selection and icon badge backgrounds follow a scoped primary override`, async ({
      page,
    }) => {
      const { before, after } = await overridden(page, mode)
      expect(after.toggleFill).not.toBe(before.toggleFill)
      expect(after.iconBadge).not.toBe(before.iconBadge)
    })

    test(`${mode}: keyboard focus follows a scoped primary override`, async ({ page }) => {
      await stage(page, mode)
      await expect(page.locator("#theme-probe-input")).toBeFocused()
      const focus = await page.evaluate(() => {
        const input = document.getElementById("theme-probe-input")
        const fixture = document.getElementById("theme-role-verification")
        fixture.style.setProperty("--primary", "#135ac4")
        const before = getComputedStyle(input).outlineColor
        fixture.style.setProperty("--primary", "#a82235")
        const after = getComputedStyle(input).outlineColor
        return {
          before,
          after,
          style: getComputedStyle(input).outlineStyle,
          focused: input.matches(":focus"),
        }
      })
      expect(focus.focused, JSON.stringify(focus)).toBe(true)
      expect(focus.style, JSON.stringify(focus)).not.toBe("none")
      expect(focus.after, JSON.stringify(focus)).not.toBe(focus.before)
    })

    test(`${mode}: status text and soft backgrounds follow scoped feedback colors`, async ({
      page,
    }) => {
      const { before, after } = await overridden(page, mode)
      for (const [index, [color, fill]] of after.statuses.entries()) {
        expect(color, JSON.stringify(after.statuses)).not.toBe(before.statuses[index][0])
        expect(fill, JSON.stringify(after.statuses)).not.toBe(before.statuses[index][1])
        expect(fill, JSON.stringify(after.statuses)).not.toBe("rgba(0, 0, 0, 0)")
      }
    })
  }
})

test.describe("theming guide", () => {
  // A card holding a primary button, taken from the docs examples and styled by the docs build's
  // stylesheet alone. Returns the guide's own override snippets and a reader for the themed values.
  const stage = async (page) => {
    await visit(page, "theming")
    const sources = await page.evaluate(async () => {
      const link = [...document.querySelectorAll('link[rel="stylesheet"]')].find((node) =>
        node.href.includes("/tailwind-"),
      )
      return {
        css: await (await fetch(link.href)).text(),
        guide: [...document.querySelectorAll("pre")]
          .map((pre) => pre.textContent)
          .filter((text) => text.trim().startsWith(":root"))
          .join("\n"),
      }
    })
    const cardPage = await (await page.request.get("/components/card.html")).text()
    const buttonPage = await (await page.request.get("/components/button.html")).text()
    const preview = await page.evaluate(
      ({ cardPage, buttonPage }) => {
        const parser = new DOMParser()
        const card = parser
          .parseFromString(cardPage, "text/html")
          .querySelector("#example-0 [data-example-preview]").firstElementChild
        const button = parser
          .parseFromString(buttonPage, "text/html")
          .querySelector("#example-0 [data-example-preview] button.lc-button--primary")
        card.dataset.defaultCard = ""
        button.dataset.themingButton = ""
        card.append(button)
        return card.outerHTML
      },
      { cardPage, buttonPage },
    )
    await page.setContent(
      `<!doctype html><html lang="en"><head></head><body>${preview}</body></html>`,
    )
    await page.addStyleTag({ content: sources.css })
    await page.addStyleTag({ content: "* { transition: none !important; }" })
    const values = async (theme) => {
      await page.evaluate((value) => {
        document.documentElement.dataset.theme = value
      }, theme)
      return page.evaluate(() => {
        const button = document.querySelector("[data-theming-button]")
        const root = getComputedStyle(document.documentElement)
        const style = getComputedStyle(button)
        return {
          background: getComputedStyle(document.body).backgroundColor,
          primary: style.backgroundColor,
          font: style.fontFamily,
          radius: getComputedStyle(document.querySelector("[data-default-card]")).borderRadius,
          shadow: root.getPropertyValue("--lc-shadow").trim(),
          duration: root.getPropertyValue("--lc-duration-sheet").trim(),
        }
      })
    }
    return { values, customize: () => page.addStyleTag({ content: sources.guide }) }
  }
  // The values of one theme before and after the guide's overrides apply.
  const overridden = async (page, theme) => {
    const { values, customize } = await stage(page)
    const defaults = await values(theme)
    await customize()
    return { defaults, custom: await values(theme) }
  }

  for (const width of [1440, 390, 320]) {
    test(`${width}px: guide and expanded variable reference fit the viewport`, async ({ page }) => {
      await page.setViewportSize({ width, height: 1000 })
      await visit(page, "theming")
      await page.locator("h1").waitFor()
      const widths = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
      expect(widths[0], JSON.stringify(widths)).toBeLessThanOrEqual(widths[1])
    })
  }

  for (const theme of ["light", "dark"]) {
    test(`${theme}: primary button has a default color`, async ({ page }) => {
      const { values } = await stage(page)
      expect((await values(theme)).primary).not.toBe("rgba(0, 0, 0, 0)")
    })

    test(`${theme}: surfaces have a default shadow value`, async ({ page }) => {
      const { values } = await stage(page)
      expect((await values(theme)).shadow.length).toBeGreaterThan(0)
    })

    test(`${theme}: sheet motion has a default duration`, async ({ page }) => {
      const { values } = await stage(page)
      const { duration } = await values(theme)
      expect(Number.parseFloat(duration) * (duration.endsWith("ms") ? 1 : 1000), duration).toBe(420)
    })

    test(`${theme}: system font needs no font download`, async ({ page }) => {
      const { values } = await stage(page)
      expect((await values(theme)).font).toContain("system-ui")
    })

    test(`${theme}: the guide's color overrides restyle primary actions`, async ({ page }) => {
      const { defaults, custom } = await overridden(page, theme)
      expect(custom.primary).not.toBe(defaults.primary)
    })

    test(`${theme}: the guide's radius override restyles cards`, async ({ page }) => {
      const { defaults, custom } = await overridden(page, theme)
      expect(custom.radius).not.toBe(defaults.radius)
    })

    test(`${theme}: the guide's shadow override changes surface shadows`, async ({ page }) => {
      const { defaults, custom } = await overridden(page, theme)
      expect(custom.shadow).not.toBe(defaults.shadow)
    })

    test(`${theme}: the guide's font override reaches components`, async ({ page }) => {
      const { custom } = await overridden(page, theme)
      expect(custom.font).toContain("Inter")
    })
  }

  test("Dark mode changes the default page palette", async ({ page }) => {
    const { values } = await stage(page)
    expect((await values("light")).background).not.toBe((await values("dark")).background)
  })

  test("Dark mode changes the default action palette", async ({ page }) => {
    const { values } = await stage(page)
    expect((await values("light")).primary).not.toBe((await values("dark")).primary)
  })
})
