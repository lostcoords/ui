import { assertScreenLayout } from "../../lib/lostcoords/ui/test/testing.mjs"
import { expect, test, visit } from "./support.js"

// lc_code_block: the examples on the Code block page, whose previews are the blocks themselves.
test.describe("code block", () => {
  const preview = (page, example) => page.locator(`#example-${example} [data-example-preview]`)
  const block = (page, example, index = 0) =>
    preview(page, example).locator('[data-slot="code-block"]').nth(index)
  const px = (page, selector, property) =>
    page
      .locator(selector)
      .first()
      .evaluate((node, name) => parseFloat(getComputedStyle(node)[name]), property)

  // The pre's padding and its line height, read from the page: code is inline, so its own box is a font tall.
  const metrics = (node) =>
    node.locator("pre").evaluate((pre) => {
      const style = getComputedStyle(pre)
      return { inset: parseFloat(style.paddingTop), line: parseFloat(style.lineHeight) }
    })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/code_block")
  })

  for (const [name, size] of [
    ["desktop", { width: 1280, height: 900 }],
    ["phone", { width: 390, height: 800 }],
  ]) {
    test(`a one-line block is its line and the inset on every side, on ${name}`, async ({
      page,
    }) => {
      await page.setViewportSize(size)
      const one = block(page, 0, 0)
      const { inset, line } = await metrics(one)
      const height = (await one.boundingBox()).height
      // On a phone the chip has a row above the code, so the block is one line taller.
      const rows = size.width < 640 ? 2 : 1
      expect(Math.abs(height - (rows * line + 2 * inset))).toBeLessThan(1.5)

      // The chip floats over the first line, centred on it, and never adds to the block's height.
      const chip = await one.locator('[data-slot="code-block-actions"]').boundingBox()
      const top = (await one.boundingBox()).y + inset
      expect(Math.abs(chip.y + chip.height / 2 - (top + line / 2))).toBeLessThan(1.5)
    })
  }

  test("on a phone the chip does not overlap a long first line", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    const one = block(page, 0, 0)
    await one.locator("code").evaluate((code) => {
      code.textContent =
        "class ApplicationController < ActionController::Base\n  allow_browser versions: :modern"
    })
    const chip = await one.locator('[data-slot="code-block-actions"]').boundingBox()
    const text = await one.locator("code").evaluate((code) => {
      const range = document.createRange()
      range.selectNodeContents(code)
      const { top, bottom, left, right } = range.getClientRects()[0]
      return { top, bottom, left, right }
    })
    // The first line of the code starts below the chip's row.
    expect(text.top).toBeGreaterThanOrEqual(chip.y + chip.height - 1)
  })

  test("a three-line block is three lines and the inset", async ({ page }) => {
    const three = block(page, 0, 1)
    const { inset, line } = await metrics(three)
    expect(Math.abs((await three.boundingBox()).height - (3 * line + 2 * inset))).toBeLessThan(1.5)
  })

  test("the first line keeps the chip's width clear, and a long line scrolls", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    const one = block(page, 0, 0)
    await one.locator("code").evaluate((code) => {
      code.textContent =
        "bin/rails generate scaffold Project name:string description:text owner:references archived:boolean"
    })
    const pre = one.locator("pre")
    expect(await pre.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true)
    // The first line reserves the chip's width at its end: a float as tall as the line.
    const reserved = await pre.evaluate((node) =>
      parseFloat(getComputedStyle(node, "::before").width),
    )
    const chip = await one.locator('[data-slot="code-block-actions"]').boundingBox()
    expect(reserved).toBeGreaterThanOrEqual(chip.width)
  })

  test("several sources have a header whose tabs start where the code does, and a tab shows its source", async ({
    page,
  }) => {
    const pair = block(page, 1)
    const tabs = pair.getByRole("tab")
    await expect(tabs).toHaveCount(2)
    await expect(tabs.first()).toHaveAttribute("aria-selected", "true")
    await expect(pair.locator("pre").first()).toBeVisible()
    await expect(pair.locator("pre").last()).toBeHidden()
    const icon = await tabs.first().locator(".lc-icon-badge").boundingBox()
    const code = await pair.locator("pre code").first().boundingBox()
    expect(Math.abs(icon.x - code.x)).toBeLessThan(1.5)

    await tabs.last().click()
    await expect(tabs.last()).toHaveAttribute("aria-selected", "true")
    await expect(pair.locator("pre").last()).toBeVisible()
    await expect(pair.locator("pre").first()).toBeHidden()
    await expect(pair.locator('[data-slot="code-block-language"]:visible')).toHaveText("Shell")
  })

  test("the source tabs move with the arrow keys, Home and End, and the source follows", async ({
    page,
  }) => {
    const pair = block(page, 1)
    const tabs = pair.getByRole("tab")
    const selects = async (tab, source) => {
      await expect(tab).toHaveAttribute("aria-selected", "true")
      await expect(tab).toBeFocused()
      await expect(pair.locator("pre:visible")).toHaveCount(1)
      await expect(pair.locator("pre:visible")).toHaveText(source)
    }
    const first = await pair.locator("pre").first().innerText()
    const last = await pair.locator("pre").last().innerText()
    const same = (text) =>
      new RegExp(`^\\s*${text.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`)

    await tabs.first().focus()
    await page.keyboard.press("ArrowRight")
    await selects(tabs.last(), same(last))
    // Past either end it wraps round.
    await page.keyboard.press("ArrowRight")
    await selects(tabs.first(), same(first))
    await page.keyboard.press("ArrowLeft")
    await selects(tabs.last(), same(last))
    await page.keyboard.press("Home")
    await selects(tabs.first(), same(first))
    await page.keyboard.press("End")
    await selects(tabs.last(), same(last))
  })

  test("a long source shows its first lines, then all of them", async ({ page }) => {
    const long = block(page, 2)
    const pre = long.locator("pre")
    const collapsed = await pre.evaluate((node) => node.clientHeight)
    await long.getByRole("button", { name: "Show all code" }).click()
    await expect.poll(() => pre.evaluate((node) => node.clientHeight)).toBeGreaterThan(collapsed)
    await expect(long.getByRole("button", { name: "Show less code" })).toBeVisible()
  })

  test("attached joins the block to what is above: square corners and a hairline", async ({
    page,
  }) => {
    const joined = block(page, 3)
    expect(
      await px(
        page,
        `#example-3 [data-example-preview] .lc-code-block--attached`,
        "borderTopLeftRadius",
      ),
    ).toBe(0)
    const card = await preview(page, 3).locator(".lc-card").boundingBox()
    const code = await joined.boundingBox()
    expect(Math.abs(code.x - card.x)).toBeLessThan(1.5)
    expect(Math.abs(code.x + code.width - (card.x + card.width))).toBeLessThan(1.5)
  })

  test("copy: :hover shows the button while the pointer is over the block or focus is in it", async ({
    page,
  }) => {
    const hover = block(page, 4)
    const copy = hover.locator('[data-slot="code-block-copy"]')
    await expect(copy).toHaveCSS("opacity", "0")
    await hover.hover()
    await expect(copy).toHaveCSS("opacity", "1")
    await page.mouse.move(0, 0)
    await expect(copy).toHaveCSS("opacity", "0")
    await hover.locator("pre").focus()
    await expect(copy).toHaveCSS("opacity", "1")
  })
})

test.describe("code block touch targets", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 640 } })

  test("a source tab and its copy button have a full row to tap", async ({ page }) => {
    await visit(page, "components/code_block")
    const scope = "#example-1 [data-example-preview]"
    const tab = page.locator(scope).getByRole("tab").first()
    expect((await tab.boundingBox()).height).toBeGreaterThanOrEqual(44)
    await assertScreenLayout(page, { scope, touch: true })
  })
})
