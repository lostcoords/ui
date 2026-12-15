import { assertStableLayout } from "../../lib/lostcoords/ui/test/testing.mjs"
import { expect, test, visit } from "./support.js"

test.describe("the expense list at phone width", () => {
  test.use({ viewport: { width: 320, height: 800 } })

  test("the action, long labels and comparable amounts stay readable", async ({ page }) => {
    await visit(page, "components/foundations")
    await page.evaluate(() => document.fonts.ready)

    const section = page.locator("section[id$=-expenses]").filter({
      has: page.getByRole("heading", { name: "Recent expenses" }),
    })
    const rows = section.getByRole("listitem")
    const amount = rows.first().getByText("¥8,400", { exact: true })

    const opener = section.getByRole("button", { name: "Add expense" })
    await opener.click()
    const editor = page.getByRole("dialog", { name: "Add expense" })
    await expect(editor.getByRole("textbox", { name: "Expense name" })).toBeFocused()
    await editor.getByRole("button", { name: "Close Add expense", exact: true }).click()
    await expect(editor).toBeHidden()
    await expect(opener).toBeFocused()
    await expect(section.getByText("Aiko Tanaka · Needs receipt")).toBeVisible()
    await expect(rows).toHaveCount(3)
    const columns = await rows.evaluateAll((items) =>
      items.map((item) => {
        const row = item.getBoundingClientRect()
        const label = item.querySelector("[data-slot=list-item-text]").getBoundingClientRect()
        const figure = item.querySelector(".tabular-nums").getBoundingClientRect()
        return {
          fits: label.left >= row.left && label.right <= figure.left && figure.right <= row.right,
          right: figure.right,
        }
      }),
    )
    expect(columns.every((column) => column.fits)).toBe(true)
    expect(
      Math.max(...columns.map(({ right }) => Math.abs(right - columns[0].right))),
    ).toBeLessThan(1)

    await expect(amount).toHaveCSS("font-variant-numeric", "tabular-nums")
    await assertStableLayout(
      page,
      () =>
        amount.evaluate((element) => {
          element.textContent = "¥1,111"
        }),
      {
        elements: [
          "section[id$=-expenses] li:first-child .tabular-nums",
          "section[id$=-expenses] li:first-child [data-slot=list-item-text]",
        ],
      },
    )
    const changed = rows.first().getByText("¥1,111", { exact: true })
    await expect(changed).toBeVisible()
    const right = await changed.evaluate((element) => {
      element.textContent = "¥1,280,000"
      return element.getBoundingClientRect().right
    })
    expect(right).toBeCloseTo(columns[0].right, 0)
    await expect(rows.first().getByText("¥1,280,000", { exact: true })).toBeVisible()
    expect(await section.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true,
    )
  })
})

test("English and Japanese reading paragraphs wrap on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await visit(page, "components/foundations")
  for (const [language, sentence] of [
    ["en", "A shared plan is easier to follow"],
    ["ja", "みんなで予定を考えるときは"],
  ]) {
    const paragraph = page.locator("[data-slot=prose] p").filter({ hasText: sentence }).first()
    const layout = await paragraph.evaluate((element) => {
      const style = getComputedStyle(element)
      return {
        inside: element.scrollWidth <= element.clientWidth,
        pretty: !CSS.supports("text-wrap-style", "pretty") || style.textWrapStyle === "pretty",
        lineBreak: style.lineBreak,
      }
    })
    expect(layout.inside).toBe(true)
    expect(layout.pretty).toBe(true)
    if (language === "ja") expect(layout.lineBreak).toBe("strict")
  }
})

test("the photo outline follows the theme without taking room or replacing link focus", async ({
  page,
}) => {
  await visit(page, "components/image")
  const photo = page.getByRole("img", { name: "Person working beside a café window" })
  const logo = page.getByRole("img", { name: "A rounded bar" })
  const link = page.getByRole("link", { name: "Person working beside a café window" })

  const appearance = (picture) =>
    picture.evaluate((element) => {
      const { outlineColor, outlineOffset, outlineStyle } = getComputedStyle(element)
      const { width, height } = element.getBoundingClientRect()
      return { outlineColor, outlineOffset, outlineStyle, width, height }
    })
  const light = await appearance(photo)
  expect(Number.parseFloat(light.outlineOffset)).toBeLessThan(0)
  await expect(logo).toHaveCSS("outline-style", "none")

  await page.getByRole("button", { name: /Switch to (light|dark) theme/ }).click()
  await expect.poll(async () => (await appearance(photo)).outlineColor).not.toBe(light.outlineColor)
  const dark = await appearance(photo)
  expect(dark.outlineStyle).toBe("solid")
  expect([dark.width, dark.height]).toEqual([light.width, light.height])
  await photo.evaluate((element) => element.classList.remove("lc-image--outline"))
  const plain = await appearance(photo)
  expect(plain.outlineStyle).toBe("none")
  expect([plain.width, plain.height]).toEqual([dark.width, dark.height])
  await photo.evaluate((element) => element.classList.add("lc-image--outline"))

  await page.keyboard.press("Tab")
  await link.focus()
  await expect(link).toBeFocused()
  await expect(link).toHaveCSS("outline-style", "solid")
})
