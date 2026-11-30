import { expect, test, visit } from "./support.js"

test.describe("list group rows", () => {
  const rows = (page) =>
    page.evaluate(() => {
      const group = document.querySelector("[data-slot=list-group]")
      const list = [...group.querySelectorAll(":scope > [data-slot=list-row]")]
      const radius = (row, corner) => parseFloat(getComputedStyle(row)[corner])
      return {
        gaps: list
          .slice(1)
          .map(
            (row, index) =>
              row.getBoundingClientRect().top - list[index].getBoundingClientRect().bottom,
          ),
        firstTop: radius(list[0], "borderTopLeftRadius"),
        firstBottom: radius(list[0], "borderBottomLeftRadius"),
        middle: radius(list[1], "borderTopLeftRadius") + radius(list[1], "borderBottomLeftRadius"),
        lastBottom: radius(list.at(-1), "borderBottomLeftRadius"),
      }
    })
  const linked = (page) =>
    page.locator("[data-slot=list-row]").filter({ has: page.locator("[data-slot=list-link]") })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/list_group")
  })

  test("rows sit 2px apart", async ({ page }) => {
    const { gaps } = await rows(page)
    expect(gaps.length).toBeGreaterThan(0)
    for (const gap of gaps) expect(Math.abs(gap - 2), JSON.stringify(gaps)).toBeLessThan(0.5)
  })

  test("only the first row's top corners round", async ({ page }) => {
    const { firstTop, firstBottom } = await rows(page)
    expect(firstTop).toBeGreaterThan(0)
    expect(firstBottom).toBe(0)
  })

  test("middle rows are square", async ({ page }) => {
    expect((await rows(page)).middle).toBe(0)
  })

  test("the last row's bottom corners round", async ({ page }) => {
    expect((await rows(page)).lastBottom).toBeGreaterThan(0)
  })

  test("a click anywhere in a linked row follows its title", async ({ page }) => {
    await linked(page).click({ position: { x: 8, y: 8 } })
    await expect(page).toHaveURL(/#laptop$/)
  })

  test("a linked row's own controls sit above its link", async ({ page }) => {
    const button = linked(page).locator("button")
    await button.scrollIntoViewIfNeeded()
    const onTop = await button.evaluate((button) => {
      const box = button.getBoundingClientRect()
      return (
        document
          .elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
          ?.closest("button") === button
      )
    })
    expect(onTop).toBe(true)
  })

  // Secondary fills sit a step above --accent everywhere, rows included, so a resting button never
  // matches a hovered row.
  test("secondary buttons in rows keep --secondary, apart from the --accent row hover", async ({
    page,
  }) => {
    const surfaces = await page.evaluate(() => {
      const button = document.querySelector("[data-slot=list-row] [data-slot=button]")
      button.style.transition = "none"
      const probe = (value) => {
        const element = document.createElement("i")
        element.style.color = value
        button.parentElement.append(element)
        const color = getComputedStyle(element).color
        element.remove()
        return color
      }
      return {
        button: getComputedStyle(button).backgroundColor,
        secondary: probe("var(--secondary)"),
        accent: probe("var(--accent)"),
      }
    })
    expect(surfaces.button).toBe(surfaces.secondary)
    expect(surfaces.button).not.toBe(surfaces.accent)
  })
})
