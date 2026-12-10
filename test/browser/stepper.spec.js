import { expect, test, visit } from "./support.js"

// The "A form in steps" example on the stepper page: Account (email, password), Profile (display
// name), Confirm (terms and the submit).
const form = (page) => page.locator("#example-1 .lc-form-steps")
const step = (page, number) =>
  form(page)
    .locator(`> fieldset[data-slot=form-step]`)
    .nth(number - 1)
const states = (page) =>
  form(page)
    .locator("ol.lc-stepper > li")
    .evaluateAll((items) => items.map((item) => item.dataset.state))

async function fillAccount(page) {
  await page.getByLabel("Email").fill("ana@example.com")
  await page.getByLabel("Password").fill("correct horse")
}

test.describe("form steps", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/stepper")
  })

  test("one step shows at a time, with Next and no Back on the first", async ({ page }) => {
    await expect(step(page, 1)).toBeVisible()
    await expect(step(page, 2)).toBeHidden()
    await expect(step(page, 3)).toBeHidden()
    await expect(step(page, 1).getByRole("button", { name: "Next" })).toBeVisible()
    await expect(step(page, 1).getByRole("button", { name: "Back" })).toHaveCount(0)
    expect(await states(page)).toEqual(["current", "upcoming", "upcoming"])
  })

  test("Next stops at the step's first invalid field, then moves on once it is valid", async ({
    page,
  }) => {
    await step(page, 1).getByRole("button", { name: "Next" }).click()
    await expect(page.getByLabel("Email")).toBeFocused()
    await expect(step(page, 2)).toBeHidden()

    await page.getByLabel("Email").fill("ana@example.com")
    await page.getByLabel("Password").fill("short")
    await step(page, 1).getByRole("button", { name: "Next" }).click()
    await expect(page.getByLabel("Password")).toBeFocused()

    await page.getByLabel("Password").fill("correct horse")
    await step(page, 1).getByRole("button", { name: "Next" }).click()
    await expect(step(page, 2)).toBeVisible()
    await expect(step(page, 1)).toBeHidden()
    await expect(step(page, 2)).toBeFocused()
    expect(await states(page)).toEqual(["done", "current", "upcoming"])
    await expect(form(page).locator("[aria-current=step]")).toContainText("Profile")
    expect(new URL(page.url()).hash).toBe("#example-1-signup-2")
  })

  test("Back keeps every value, and Enter in a field presses Next", async ({ page }) => {
    await fillAccount(page)
    await page.getByLabel("Password").press("Enter")
    await expect(step(page, 2)).toBeVisible()

    await page.getByLabel("Display name").fill("Ana")
    await step(page, 2).getByRole("button", { name: "Back" }).click()
    await expect(step(page, 1)).toBeVisible()
    await expect(page.getByLabel("Email")).toHaveValue("ana@example.com")
    await expect(page.getByLabel("Password")).toHaveValue("correct horse")
    await step(page, 1).getByRole("button", { name: "Next" }).click()
    await expect(page.getByLabel("Display name")).toHaveValue("Ana")
  })

  // Safari sends the Enter that confirms an IME's text with isComposing false and keyCode 229.
  test("an IME's confirming Enter stays on the step", async ({ page }) => {
    await fillAccount(page)
    await page.getByLabel("Email").evaluate((input) => {
      const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })
      Object.defineProperty(enter, "keyCode", { value: 229 })
      input.dispatchEvent(enter)
    })
    await expect(step(page, 1)).toBeVisible()
    await page.getByLabel("Email").press("Enter")
    await expect(step(page, 2)).toBeVisible()
  })

  test("the stepper goes back at once and forward only past valid steps", async ({ page }) => {
    await form(page).getByRole("link", { name: "Confirm" }).click()
    await expect(step(page, 1)).toBeVisible()
    await expect(page.getByLabel("Email")).toBeFocused()

    await fillAccount(page)
    await form(page).getByRole("link", { name: "Confirm" }).click()
    await expect(step(page, 2)).toBeVisible()
    await expect(page.getByLabel("Display name")).toBeFocused()

    await page.getByLabel("Display name").fill("Ana")
    await form(page).getByRole("link", { name: "Confirm" }).click()
    await expect(step(page, 3)).toBeVisible()
    await form(page)
      .getByRole("link", { name: /Account/ })
      .click()
    await expect(step(page, 1)).toBeVisible()
  })

  test("a submit that finds an invalid field on a hidden step shows that step", async ({
    page,
  }) => {
    await fillAccount(page)
    await step(page, 1).getByRole("button", { name: "Next" }).click()
    await page.getByLabel("Display name").fill("Ana")
    await step(page, 2).getByRole("button", { name: "Next" }).click()
    await expect(step(page, 3)).toBeVisible()

    await page.getByLabel("Display name").evaluate((input) => {
      input.value = ""
    })
    await page.getByRole("checkbox", { name: "I agree to the terms" }).check()
    await step(page, 3).getByRole("button", { name: "Create account" }).click()
    await expect(step(page, 2)).toBeVisible()
    await expect(page.getByLabel("Display name")).toBeFocused()
    expect(await states(page)).toEqual(["done", "current", "upcoming"])
  })
})

test.describe("form steps on a URL with a step's hash", () => {
  test("opens on the first step before it that is not yet valid", async ({ page }) => {
    await page.goto("/components/stepper.html#example-1-signup-3")
    await expect(step(page, 1)).toBeVisible()
    await expect(step(page, 3)).toBeHidden()
  })
})

test.describe("form steps without JavaScript", () => {
  test.use({ javaScriptEnabled: false })

  test("are one long form, every step showing, with the submit at its end", async ({ page }) => {
    await page.goto("/components/stepper.html")
    for (const number of [1, 2, 3]) await expect(step(page, number)).toBeVisible()
    const nav = form(page).locator("[data-slot=form-steps-next], [data-slot=form-steps-back]")
    await expect(nav).toHaveCount(4)
    for (const button of await nav.all()) await expect(button).toBeHidden()
    await expect(form(page).getByRole("button", { name: "Create account" })).toBeVisible()
  })
})
