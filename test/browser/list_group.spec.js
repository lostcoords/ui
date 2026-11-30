import { expect, test, visit } from "./support.js"

test.describe("list group rows", () => {
  // The group's own corners, which clip its rows, and the gaps between its list items.
  const rows = (page) =>
    page.evaluate(() => {
      const group = document.querySelector("[data-slot=list-group]")
      const items = [...group.querySelectorAll(":scope > li")]
      const style = getComputedStyle(group)
      return {
        gaps: items
          .slice(1)
          .map(
            (item, index) =>
              item.getBoundingClientRect().top - items[index].getBoundingClientRect().bottom,
          ),
        children: [...group.children].map((child) => child.localName),
        corners: [style.borderTopLeftRadius, style.borderBottomRightRadius].map(Number.parseFloat),
        clips: style.overflow,
        rowCorners: items
          .flatMap((item) => [...item.children])
          .map((row) => Number.parseFloat(getComputedStyle(row).borderTopLeftRadius)),
      }
    })
  const linked = (page) =>
    page
      .locator("[data-slot=list-row]")
      .filter({ has: page.locator("[data-slot=list-link][href$='#laptop']") })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/list_group")
  })

  test("rows sit 2px apart", async ({ page }) => {
    const { gaps } = await rows(page)
    expect(gaps.length).toBeGreaterThan(0)
    for (const gap of gaps) expect(Math.abs(gap - 2), JSON.stringify(gaps)).toBeLessThan(0.5)
  })

  test("the group is a list of list items", async ({ page }) => {
    const { children } = await rows(page)
    expect(new Set(children)).toEqual(new Set(["li"]))
  })

  test("the group rounds and clips its corners, and its rows are square", async ({ page }) => {
    const { corners, clips, rowCorners } = await rows(page)
    expect(Math.min(...corners)).toBeGreaterThan(0)
    expect(clips).toBe("clip")
    expect(Math.max(...rowCorners)).toBe(0)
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
