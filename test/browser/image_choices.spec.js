import { expect, tab, test, visit } from "./support.js"

test.describe("image choices", () => {
  test.use({ viewport: { width: 320, height: 720 } })

  test("the photo and placeholder cards each have a single target under the decoration", async ({
    page,
  }) => {
    await visit(page, "components/image")
    const cards = page.locator("[data-example-preview] .lc-card")
    await expect(cards).toHaveCount(2)
    for (const [index, name] of ["Window seats", "Night cafés"].entries()) {
      const card = cards.nth(index)
      await expect(card.getByRole("link")).toHaveAccessibleName(name)
      await card.scrollIntoViewIfNeeded()
      expect(
        await card.evaluate((node) => {
          const cutout = node.nextElementSibling
          const art = cutout.getBoundingClientRect()
          const edge = node.getBoundingClientRect()
          return (
            cutout.alt === "" &&
            cutout.tabIndex < 0 &&
            art.top < edge.top &&
            art.bottom > edge.top &&
            document.elementFromPoint(art.x + art.width / 2, art.bottom - 6) ===
              node.querySelector("a")
          )
        }),
      ).toBe(true)
    }
    await cards.first().getByRole("link").focus()
    await tab(page)
    await expect(cards.last().getByRole("link")).toBeFocused()
  })

  test("native arrows change the checked pictures and form reset restores both", async ({
    page,
  }) => {
    await visit(page, "components/image")
    const form = page.locator("[data-example-preview] form")
    const values = () => form.evaluate((node) => [...new FormData(node)])
    const initial = [
      ["cover", "sunrise"],
      ["avatar", "sun"],
    ]
    expect(await values()).toEqual(initial)
    for (const [name, next] of [
      ["cover", "Twilight"],
      ["avatar", "Moon"],
    ]) {
      const choices = form.locator(`input[name="${name}"]`)
      await choices.first().focus()
      await page.keyboard.press("ArrowRight")
      await expect(choices.nth(1)).toHaveAccessibleName(next)
      await expect(choices.nth(1)).toBeFocused()
      await expect(choices.nth(1)).toBeChecked()
      await expect(choices.nth(1).locator("..").locator("svg")).toBeVisible()
      await expect(choices.first().locator("..").locator("svg")).toBeHidden()
    }
    expect(await values()).toEqual([
      ["cover", "twilight"],
      ["avatar", "moon"],
    ])
    await form.getByRole("button", { name: "Reset" }).click()
    expect(await values()).toEqual(initial)
  })
})
