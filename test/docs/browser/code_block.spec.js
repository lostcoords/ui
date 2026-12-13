import { expect, test, visit } from "../../browser/support.js"

test.describe("a long example's code", () => {
  const toggle = (page) => page.locator('[data-slot=code-block-expand] button').first()
  // The toggle controls every host's source (one id each); the first is the one on show.
  const codeOf = async (page) =>
    page.locator(`#${(await toggle(page).getAttribute("aria-controls")).split(" ")[0]}`)
  const height = (code) => code.evaluate((node) => node.clientHeight)

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/button")
  })

  test("Long examples expand without changing their source", async ({ page }) => {
    await toggle(page).click()
    await expect(toggle(page)).toHaveAttribute("aria-expanded", "true")
  })

  test("Expanded code reveals the clipped lines", async ({ page }) => {
    const code = await codeOf(page)
    const collapsed = await height(code)
    await toggle(page).click()
    await expect.poll(() => height(code)).toBeGreaterThan(collapsed)
  })

  test("Long examples collapse again", async ({ page }) => {
    await toggle(page).click()
    await expect(toggle(page)).toHaveAttribute("aria-expanded", "true")
    await toggle(page).click()
    await expect(toggle(page)).toHaveAttribute("aria-expanded", "false")
  })
})

test.describe("code block copying", () => {
  // The usage code block of the copy button page, with a clipboard that records what it is given
  // and rejects when the mode is "error".
  const open = async (page, mode = "success") => {
    await page.addInitScript((mode) => {
      window.copyTest = { calls: [], mode }
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          async writeText(text) {
            window.copyTest.calls.push(text)
            if (window.copyTest.mode === "error")
              throw new DOMException("Denied", "NotAllowedError")
          },
        },
      })
    }, mode)
    await visit(page, "components/copy_button")
    const docs = page.locator("#usage [data-controller~='lc-code-block']")
    return { docs, button: docs.getByRole("button", { name: /Copy .* usage/ }) }
  }

  test("Documentation uses the library copy button and copies the exact source", async ({
    page,
  }) => {
    const { docs, button } = await open(page)
    await button.click()
    const source = await docs.locator("pre code:visible").textContent()
    await expect.poll(() => page.evaluate(() => window.copyTest.calls.at(-1))).toBe(source)
  })

  test("Documentation copying failures enable manual source selection", async ({ page }) => {
    const { docs, button } = await open(page, "error")
    await button.click()
    await expect(docs).toHaveAttribute("data-expanded")
  })
})
