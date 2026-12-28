import { expect, test, visit } from "./support.js"

test.describe("cards holding forms", () => {
  // The form card and the invalid card as they render in a theme, then the form card with its own
  // --lc-surface.
  const card = (page, theme) =>
    page.evaluate((theme) => {
      document.documentElement.dataset.theme = theme
      const formCard = document.querySelector("#example-5 [data-example-preview] .lc-card")
      const invalidCard = document.querySelector("#example-6 [data-example-preview] .lc-card")
      const input = formCard.querySelector("input")
      const probe = document.createElement("span")
      probe.style.backgroundColor = "var(--background)"
      formCard.append(probe)
      for (const animation of document.getAnimations()) animation.finish()
      const root = getComputedStyle(formCard)
      const result = {
        fill: root.backgroundColor,
        input: getComputedStyle(input).backgroundColor,
        inputEdge: getComputedStyle(input).borderTopColor,
        page: getComputedStyle(probe).backgroundColor,
        invalidEdge: getComputedStyle(invalidCard).boxShadow,
        defaultEdge: root.boxShadow,
      }
      formCard.style.setProperty("--lc-card-surface", "var(--background)")
      for (const animation of formCard.getAnimations()) animation.finish()
      result.matching = getComputedStyle(formCard).backgroundColor
      result.matchingEdge = getComputedStyle(input).borderTopColor
      formCard.style.setProperty("--lc-surface", "#123456")
      for (const animation of formCard.getAnimations()) animation.finish()
      result.custom = getComputedStyle(formCard).backgroundColor
      result.cutout = getComputedStyle(formCard).getPropertyValue("--lc-surface").trim()
      return result
    }, theme)

  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/card")
  })

  for (const theme of ["light", "dark"]) {
    test(`${theme}: inputs on a card have the page fill and a visible edge`, async ({ page }) => {
      const result = await card(page, theme)
      expect(result.input, JSON.stringify(result)).toBe(result.page)
      expect(result.inputEdge).not.toBe("rgba(0, 0, 0, 0)")
      expect(result.inputEdge).not.toBe(result.input)
      expect(result.matching).toBe(result.input)
      expect(result.matchingEdge).toBe(result.inputEdge)
    })

    test(`${theme}: validation feedback marks the containing card`, async ({ page }) => {
      const result = await card(page, theme)
      expect(result.invalidEdge).not.toBe(result.defaultEdge)
      expect(result.invalidEdge).toMatch(/0px 0px 0px (?!0px)[\d.]+px/)
    })

    test(`${theme}: a card's own --lc-surface fills it and the cutouts inside it`, async ({
      page,
    }) => {
      const result = await card(page, theme)
      expect([result.custom, result.cutout]).toEqual(["rgb(18, 52, 86)", "#123456"])
    })
  }
})

test.describe("a card's edge", () => {
  const edges = (page) =>
    page.evaluate(() => {
      const card = document.createElement("div")
      card.className = "lc-card"
      card.style.transition = "none"
      document.body.append(card)
      const edge = () => getComputedStyle(card).boxShadow
      const plain = edge()
      card.innerHTML =
        '<div data-slot="menu"><button class="lc-button lc-button--destructive">Remove</button></div>'
      const menu = edge()
      card.innerHTML = '<button class="lc-button lc-button--destructive">Delete</button>'
      const button = edge()
      card.innerHTML = '<input aria-invalid="true">'
      const invalid = edge()
      card.innerHTML = '<div class="lc-alert lc-alert--destructive">Declined</div>'
      const alert = edge()
      card.className = "lc-card lc-card--destructive"
      card.innerHTML = ""
      const danger = edge()
      card.remove()
      return { plain, menu, button, invalid, alert, danger }
    })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/card")
  })

  test("a destructive option in a card's closed menu leaves the edge alone", async ({ page }) => {
    const { plain, menu } = await edges(page)
    expect(menu).toBe(plain)
  })

  test("a destructive button in the card leaves the edge alone", async ({ page }) => {
    const { plain, button } = await edges(page)
    expect(button).toBe(plain)
  })

  test("an invalid control, a destructive alert and a danger card tint the edge", async ({
    page,
  }) => {
    const { plain, invalid, alert, danger } = await edges(page)
    expect([invalid === plain, alert === plain, danger === plain]).toEqual([false, false, false])
    expect(new Set([invalid, alert, danger]).size).toBe(1)
  })

  // A card in an open dialog stands apart from the dialog, in every theme and surface.
  for (const theme of ["light", "dark"])
    for (const surface of [null])
      test(`${theme}${surface ? " canvas" : ""}: a card in a dialog stands apart from it`, async ({
        page,
      }) => {
        const nested = await page.evaluate(
          ([theme, surface]) => {
            const root = document.documentElement
            root.dataset.theme = theme
            if (surface) root.dataset.surface = surface
            else delete root.dataset.surface
            const dialog = document.createElement("dialog")
            dialog.style.background = "var(--popover)"
            dialog.innerHTML = '<div class="lc-card" style="transition: none">Card</div>'
            document.body.append(dialog)
            dialog.showModal()
            const card = dialog.querySelector(".lc-card")
            return {
              fill: getComputedStyle(card).backgroundColor,
              edge: getComputedStyle(card).boxShadow,
              dialog: getComputedStyle(dialog).backgroundColor,
            }
          },
          [theme, surface],
        )
        const apart =
          nested.fill !== nested.dialog || /0px 0px 0px (?!0px)[\d.]+px/.test(nested.edge)
        expect(apart, JSON.stringify(nested)).toBe(true)
      })
})

// On a page-coloured card the field edge separates it from the card. Tiles switch to muted.
test.describe("fills that follow the surface", () => {
  const fills = (page, theme) =>
    page.evaluate((theme) => {
      document.documentElement.dataset.theme = theme
      for (const animation of document.getAnimations()) animation.finish()
      const probe = (color) => {
        const span = document.createElement("span")
        span.style.backgroundColor = color
        document.body.append(span)
        return getComputedStyle(span).backgroundColor
      }
      const [card, pageCard] = document.querySelectorAll(
        "#example-7 [data-example-preview] .lc-card",
      )
      const read = (element) => ({
        fill: getComputedStyle(element).backgroundColor,
        input: getComputedStyle(element.querySelector("input")).backgroundColor,
        edge: getComputedStyle(element.querySelector("input")).borderTopColor,
        badge: getComputedStyle(element.querySelector(".lc-badge")).backgroundColor,
      })
      return {
        card: read(card),
        page: read(pageCard),
        background: probe("var(--background)"),
        muted: probe("var(--muted)"),
      }
    }, theme)

  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/card")
  })

  for (const theme of ["light", "dark"]) {
    test(`${theme}: a field and a tile on a card share one fill`, async ({ page }) => {
      const result = await fills(page, theme)
      expect(result.card.input, JSON.stringify(result)).toBe(result.background)
      expect(result.card.badge, JSON.stringify(result)).toBe(result.background)
      expect(result.card.fill).not.toBe(result.background)
    })

    test(`${theme}: on a page-coloured card tiles are muted and fields keep their edge`, async ({
      page,
    }) => {
      const result = await fills(page, theme)
      expect(result.page.fill, JSON.stringify(result)).toBe(result.background)
      expect(result.page.badge, JSON.stringify(result)).toBe(result.muted)
      expect(result.page.input, JSON.stringify(result)).toBe(result.background)
      expect(result.page.edge).not.toBe(result.page.fill)
      expect(result.page.edge).not.toBe("rgba(0, 0, 0, 0)")
    })
  }

  test("a field on the page takes the page colour", async ({ page }) => {
    const { fill, field } = await page.evaluate(() => {
      const input = Object.assign(document.createElement("input"), { className: "lc-input" })
      const probe = document.createElement("span")
      probe.style.backgroundColor = "var(--background)"
      document.body.append(input, probe)
      return {
        fill: getComputedStyle(input).backgroundColor,
        field: getComputedStyle(probe).backgroundColor,
      }
    })
    expect(fill).toBe(field)
    expect(fill).not.toBe("rgba(0, 0, 0, 0)")
  })
})

// Padding and the gap inside follow one value: --lc-card-padding at md, a step either side at sm and
// lg. A card inside another keeps its own (the outer card's --spacing-inset used to reach it).
test.describe("card padding", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/card")
  })

  test("sm, md and lg pad and gap in steps, --lc-card-padding sets md, and a nested card keeps its own", async ({
    page,
  }) => {
    const sizes = await page.evaluate(() => {
      const host = document.createElement("div")
      host.innerHTML = `
        <div class="lc-card lc-card--padding-sm"><p>a</p><div class="lc-card"><p>b</p><p>c</p></div></div>
        <div class="lc-card"><p>a</p><p>b</p></div>
        <div class="lc-card lc-card--padding-lg"><p>a</p><p>b</p></div>
        <div class="lc-card" style="--lc-card-padding: 2rem"><p>a</p><p>b</p></div>`
      document.querySelector("main").append(host)
      const read = (card) => {
        const { paddingTop, rowGap } = getComputedStyle(card)
        return [paddingTop, rowGap].map(Number.parseFloat)
      }
      const [sm, md, lg, custom] = host.children
      return {
        sm: read(sm),
        nested: read(sm.querySelector(".lc-card")),
        md: read(md),
        lg: read(lg),
        custom: read(custom),
      }
    })
    expect(sizes).toEqual({
      sm: [16, 16],
      nested: [20, 20],
      md: [20, 20],
      lg: [24, 24],
      custom: [32, 32],
    })
  })
})

test.describe("an interactive card on the page's fill (--lc-card-surface)", () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/card")
  })

  for (const theme of ["light", "dark"]) {
    test(`${theme}: rests on the page's colour, fills with --accent while hovered, and outlines when selected`, async ({
      page,
    }) => {
      const result = await page.evaluate((theme) => {
        document.documentElement.dataset.theme = theme
        const card = document.querySelector(".lc-card--interactive[data-selected]")
        const probe = (name) => {
          const el = document.createElement("span")
          el.style.backgroundColor = `var(--${name})`
          card.append(el)
          const color = getComputedStyle(el).backgroundColor
          el.remove()
          return color
        }
        for (const animation of document.getAnimations()) animation.finish()
        const rest = getComputedStyle(card).backgroundColor
        const edge = getComputedStyle(card).boxShadow
        card.dataset.hovered = ""
        for (const animation of card.getAnimations()) animation.finish()
        return {
          rest,
          hover: getComputedStyle(card).backgroundColor,
          edge,
          background: probe("background"),
          accent: probe("accent"),
        }
      }, theme)
      expect(result.rest, JSON.stringify(result)).toBe(result.background)
      expect(result.hover, JSON.stringify(result)).toBe(result.accent)
      expect(result.edge, JSON.stringify(result)).toMatch(/0px 0px 0px 1px,/)
    })
  }
})
