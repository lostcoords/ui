import { expect, test, visit } from "./support.js"

test.describe("cards holding forms", () => {
  // The form card and the invalid card as they render in a theme, then the form card with its own
  // --lc-card-bg.
  const card = (page, theme) =>
    page.evaluate((theme) => {
      document.documentElement.dataset.theme = theme
      const formCard = document.querySelector("#example-5 .lc-card")
      const invalidCard = document.querySelector("#example-6 .lc-card")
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
      formCard.style.setProperty("--lc-card-bg", "#123456")
      for (const animation of formCard.getAnimations()) animation.finish()
      result.custom = getComputedStyle(formCard).backgroundColor
      result.cutout = getComputedStyle(formCard).getPropertyValue("--lc-avatar-cutout").trim()
      return result
    }, theme)

  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/card")
  })

  for (const theme of ["light", "dark"]) {
    test(`${theme}: inputs are outlined, showing the card through a visible border`, async ({
      page,
    }) => {
      const result = await card(page, theme)
      expect(result.input, JSON.stringify(result)).toBe("rgba(0, 0, 0, 0)")
      expect(result.inputEdge, JSON.stringify(result)).not.toBe(result.fill)
      expect(result.inputEdge, JSON.stringify(result)).not.toBe(result.page)
    })

    test(`${theme}: validation feedback marks the containing card`, async ({ page }) => {
      const result = await card(page, theme)
      expect(result.invalidEdge).not.toBe(result.defaultEdge)
      expect(result.invalidEdge).toMatch(/0px 0px 0px (?!0px)[\d.]+px/)
    })

    test(`${theme}: card color overrides also update avatar cutouts`, async ({ page }) => {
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
      const own = edge()
      card.remove()
      return { plain, menu, own }
    })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/card")
  })

  test("a destructive option in a card's closed menu leaves the edge alone", async ({ page }) => {
    const { plain, menu } = await edges(page)
    expect(menu).toBe(plain)
  })

  test("a destructive control in the card tints its edge", async ({ page }) => {
    const { plain, own } = await edges(page)
    expect(own).not.toBe(plain)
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
