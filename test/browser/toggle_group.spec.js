import { expect, test, visit } from "./support.js"

test.describe("toggle group selection", () => {
  const selected = (page) =>
    page
      .locator('main section[id^="example-"]')
      .first()
      .locator('[data-lc-selection-target="option"][aria-checked="true"]')
  const item = (page, text) =>
    page.locator('label[data-slot="toggle-group-item"]', { hasText: text })
  const checkedBilling = (page) => page.locator('input[name="billing"]:checked')
  // Where anchor positioning is supported, the track's one indicator follows the checked item;
  // elsewhere the checked item paints its own fill.
  const surface = (page, text) =>
    item(page, text).evaluate((node) => {
      const style = getComputedStyle(node)
      return CSS.supports("anchor-name: --a") && CSS.supports("anchor-scope: all")
        ? style.anchorName
        : style.backgroundColor
    })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/toggle_group")
  })

  test("Keyboard selection moves the selected option", async ({ page }) => {
    await selected(page).focus()
    await page.keyboard.press("ArrowRight")
    await expect(selected(page)).toHaveAttribute("data-value", "year")
  })

  test("A toggle group keeps exactly one selected option", async ({ page }) => {
    await selected(page).focus()
    await page.keyboard.press("ArrowRight")
    await expect(selected(page)).toHaveAttribute("data-value", "year")
    await expect(selected(page)).toHaveCount(1)
  })

  test("A named toggle group submits the checked radio", async ({ page }) => {
    await item(page, "Annual").click()
    await expect(checkedBilling(page)).toHaveValue("annual")
  })

  test("A native radio item shows its checked state", async ({ page }) => {
    await item(page, "Annual").click()
    await expect(checkedBilling(page)).toHaveValue("annual")
    await expect
      .poll(async () => (await surface(page, "Annual")) !== (await surface(page, "Monthly")))
      .toBe(true)
  })

  test("Native form reset restores the initial selection", async ({ page }) => {
    await item(page, "Annual").click()
    await expect(checkedBilling(page)).toHaveValue("annual")
    await page.getByRole("button", { name: "Reset", exact: true }).click()
    await expect(checkedBilling(page)).toHaveValue("monthly")
  })

  test("Disabled choices stay disabled", async ({ page }) => {
    await item(page, "Annual").click()
    await page.getByRole("button", { name: "Reset", exact: true }).click()
    await expect(checkedBilling(page)).toHaveValue("monthly")
    await expect(page.getByRole("radio", { name: "Custom", exact: true })).toBeDisabled()
  })
})

// One Tab stop, arrows wrap.
test.describe("toggle group keyboard", () => {
  test("Toggle group arrows wrap and keep one Tab stop", async ({ page }) => {
    await visit(page, "components/toggle_group")
    const options = page.locator('#example-0 [data-lc-selection-target="option"]')
    await options.first().focus()
    await page.keyboard.press("ArrowLeft")
    await expect(options.last()).toHaveAttribute("aria-checked", "true")
    expect(
      await options.evaluateAll((nodes) => nodes.filter((node) => node.tabIndex === 0).length),
    ).toBe(1)
  })
})
