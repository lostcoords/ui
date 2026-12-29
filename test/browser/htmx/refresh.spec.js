import { expect, test, visit } from "./support.js"

// A live update fetches the page again and morphs the body, while a person is in the middle of
// something. What they opened stays open, and what they typed stays typed.

const refresh = (page) =>
  page.evaluate(async () => {
    const arrived = new Promise((resolve) =>
      document.addEventListener("lc:arrive", resolve, { once: true }),
    )
    window.htmx.ajax("GET", location.href, { target: "body", swap: "innerMorph" })
    await arrived
  })

test("an open menu stays open, with its focus, and still closes", async ({ page }) => {
  await visit(page, "refresh")
  const trigger = page.locator("[aria-haspopup=menu]")
  await trigger.focus()
  await page.keyboard.press("ArrowDown")
  const menu = page.locator("[role=menu]:popover-open")
  await expect(menu).toBeVisible()
  const focused = await page.evaluate(() => document.activeElement.textContent.trim())
  await refresh(page)
  await expect(menu).toBeVisible()
  await expect(trigger).toHaveAttribute("aria-expanded", "true")
  expect(await page.evaluate(() => document.activeElement.textContent.trim())).toBe(focused)
  await page.keyboard.press("Escape")
  await expect(menu).toBeHidden()
  await expect(trigger).toHaveAttribute("aria-expanded", "false")
})

test("an open combobox keeps its list and what was typed", async ({ page }) => {
  await visit(page, "refresh")
  const input = page.locator("[role=combobox]")
  await input.click()
  await input.pressSequentially("a")
  await expect(input).toHaveAttribute("aria-expanded", "true")
  await refresh(page)
  await expect(input).toHaveAttribute("aria-expanded", "true")
  await expect(input).toHaveValue("a")
})

test("an open search keeps its query", async ({ page }) => {
  await visit(page, "refresh")
  const input = page.locator("[data-slot=search-input]")
  await page.locator("[data-slot=search-trigger]").click()
  await input.fill("a")
  await refresh(page)
  await expect(input).toBeVisible()
  await expect(input).toHaveValue("a")
})

test("an open dialog stays open over the page", async ({ page }) => {
  await visit(page, "swaps")
  await page.locator("#confirm").click()
  const dialog = page.locator("#lc-confirm")
  await expect(dialog).toBeVisible()
  await refresh(page)
  await expect(dialog).toBeVisible()
  expect(await dialog.evaluate((element) => element.matches(":modal"))).toBe(true)
})
