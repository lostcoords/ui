import { expect, test, visit } from "./support.js"

// The "A form in steps" example on the stepper page: Account (email, password), Profile (display
// name), Confirm (terms and the submit).
const form = (page) => page.locator("#example-1 .lc-form-steps")
const step = (page, number) =>
  form(page)
    .locator(`> fieldset[data-slot=form-steps-step]`)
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
    await page.evaluate(() => {
      window.heard = []
      for (const type of ["lc-form-steps:shown", "lc-form-steps:left", "lc-form-steps:change"])
        document.addEventListener(type, ({ detail }) => window.heard.push({ type, ...detail }))
    })
    await step(page, 1).getByRole("button", { name: "Next" }).click()
    await expect(step(page, 2)).toBeVisible()
    await expect(step(page, 1)).toBeHidden()
    // The step left, the step shown and the change, each naming its step.
    const heard = await page.evaluate(() => window.heard)
    expect(heard.map(({ type, index }) => [type, index])).toEqual([
      ["lc-form-steps:left", 0],
      ["lc-form-steps:shown", 1],
      ["lc-form-steps:change", 1],
    ])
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

// The "A step passed over, and the answers echoed" example: Delivery (deliver or pick up), Address
// (skipped while Pickup is chosen) and Confirm, which echoes both.
test.describe("form steps that skip and echo", () => {
  const order = (page) => page.locator("#example-2 .lc-form-steps")
  const orderStep = (page, number) =>
    order(page)
      .locator("> fieldset[data-slot=form-steps-step]")
      .nth(number - 1)
  const numbers = (page) =>
    order(page).locator("ol.lc-stepper > li:visible [data-slot=stepper-number]").allTextContents()

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.steps = []
      for (const type of ["shown", "left"])
        document.addEventListener(`lc-form-steps:${type}`, ({ target, detail }) =>
          window.steps.push([type, detail.index, target.id === detail.id, target.parentElement.id]),
        )
    })
    await visit(page, "components/stepper")
  })

  test("reset at confirmation restores delivery and requires an address again @LCUI-141-review", async ({
    page,
  }) => {
    await order(page).getByLabel("Pick up at the cafe").check()
    await orderStep(page, 1).getByRole("button", { name: "Next" }).click()
    const review = orderStep(page, 3)
    await review.evaluate((step) => {
      step.insertAdjacentHTML("beforeend", '<button type="reset">Start over</button>')
      step.form.addEventListener("reset", (event) => event.preventDefault(), { once: true })
    })
    const reset = review.getByRole("button", { name: "Start over" })
    await reset.click()
    await expect(review).toBeVisible()
    await expect(order(page).getByLabel("Address")).toBeDisabled()
    expect(await numbers(page)).toEqual(["1", "2"])

    await reset.press("Enter")
    await expect(orderStep(page, 1)).toBeFocused()
    await expect(order(page).getByLabel("Deliver to me")).toBeChecked()
    await expect(order(page).locator("[aria-current=step]")).toContainText("Delivery")
    expect(await numbers(page)).toEqual(["1", "2", "3"])
    await expect(review.locator("[data-lc-echo]").first()).toHaveText("Deliver to me")
    expect(new URL(page.url()).hash).toBe("#example-2-order-1")

    // Native validation must block submitting the restored delivery without its address.
    await review.evaluate((step) => step.form.requestSubmit())
    const address = order(page).getByLabel("Address")
    await expect(address).toBeFocused()
    await address.fill("1-2-3 Kanda")
    await address.press("Enter")
    await expect(review.locator("[data-lc-echo]")).toHaveText(["Deliver to me", "1-2-3 Kanda"])
    expect(
      await review.evaluate((step) => Object.fromEntries(new FormData(step.form))),
    ).toMatchObject({
      "order[delivery]": "deliver",
      "order[address]": "1-2-3 Kanda",
    })
  })

  test("Skipping a completed step omits its answer but keeps the draft", async ({ page }) => {
    const address = order(page).getByLabel("Address")
    await order(page).getByLabel("Deliver to me").check()
    await orderStep(page, 1).getByRole("button", { name: "Next" }).click()
    await address.fill("1-2-3 Kanda")
    await address.press("Enter")
    await orderStep(page, 3).getByRole("button", { name: "Back" }).click()
    await orderStep(page, 2).getByRole("button", { name: "Back" }).click()
    await order(page).getByLabel("Pick up at the cafe").check()
    await orderStep(page, 1).getByRole("button", { name: "Next" }).click()
    await expect(orderStep(page, 3).locator("[data-lc-echo]")).toHaveText([
      "Pick up at the cafe",
      "None: you pick it up",
    ])
    await orderStep(page, 3).getByRole("button", { name: "Back" }).click()
    await order(page).getByLabel("Deliver to me").check()
    await orderStep(page, 1).getByRole("button", { name: "Next" }).click()
    await expect(address).toHaveValue("1-2-3 Kanda")
  })

  test("Next and Back pass over a step while its skip_if: matches", async ({ page }) => {
    await order(page).getByLabel("Pick up at the cafe").check()
    await orderStep(page, 1).getByRole("button", { name: "Next" }).click()
    await expect(orderStep(page, 3)).toBeVisible()
    await expect(orderStep(page, 2)).toHaveAttribute("disabled")
    await expect(order(page).locator("ol.lc-stepper > li").nth(1)).toBeHidden()
    expect(await numbers(page)).toEqual(["1", "2"])
    await expect(orderStep(page, 3).locator("[data-lc-echo]")).toHaveText([
      "Pick up at the cafe",
      "None: you pick it up",
    ])

    await orderStep(page, 3).getByRole("button", { name: "Back" }).click()
    await expect(orderStep(page, 1)).toBeVisible()
    await order(page).getByLabel("Deliver to me").check()
    await orderStep(page, 1).getByRole("button", { name: "Next" }).click()
    await expect(orderStep(page, 2)).toBeVisible()
    await expect(orderStep(page, 2)).not.toHaveAttribute("disabled")
    expect(await numbers(page)).toEqual(["1", "2", "3"])
    await order(page).getByLabel("Address").fill("1-2-3 Kanda")
    await order(page).getByLabel("Address").press("Enter")
    await expect(orderStep(page, 3).locator("[data-lc-echo]")).toHaveText([
      "Deliver to me",
      "1-2-3 Kanda",
    ])
    const events = await page.evaluate(() => window.steps)
    expect(events.every(([, , own]) => own)).toBe(true)
    expect(
      events
        .filter(([, , , root]) => root === "example-2-order")
        .map(([type, index]) => `${type} ${index}`),
    ).toEqual([
      "shown 0",
      "left 0",
      "shown 2",
      "left 2",
      "shown 0",
      "left 0",
      "shown 1",
      "left 1",
      "shown 2",
    ])
  })

  test("Enter presses the step's own data-lc-step-enter button", async ({ page }) => {
    await order(page).getByLabel("Deliver to me").check()
    await orderStep(page, 1).getByRole("button", { name: "Next" }).click()
    await orderStep(page, 2).evaluate((step) => {
      const button = document.createElement("button")
      button.type = "button"
      button.dataset.lcStepEnter = ""
      button.textContent = "Look up"
      button.addEventListener("click", () => {
        button.textContent = "Looked up"
      })
      step.append(button)
    })
    await order(page).getByLabel("Address").fill("100-0001")
    await order(page).getByLabel("Address").press("Enter")
    await expect(orderStep(page, 2).getByRole("button", { name: "Looked up" })).toBeVisible()
    await expect(orderStep(page, 2)).toBeVisible()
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

// The "A step that holds Next..." example: Place (ready once a choice is made, short stepper name),
// Details (a Kind fieldset passed over for a listed place) and Send it.
test.describe("form steps that hold Next", () => {
  const place = (page) => page.locator("#example-3 .lc-form-steps")
  const placeStep = (page, number) =>
    place(page)
      .locator("> fieldset[data-slot=form-steps-step]")
      .nth(number - 1)
  const next = (page, number) => placeStep(page, number).getByRole("button", { name: "Next" })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/stepper")
  })

  test("Next waits until ready_if: matches, and the stepper doesn't go past it", async ({
    page,
  }) => {
    await expect(next(page, 1)).toBeDisabled()
    await place(page)
      .getByRole("link", { name: /Details/ })
      .click()
    await expect(placeStep(page, 1)).toBeVisible()

    await place(page).getByLabel("It is a new place").check()
    await expect(next(page, 1)).toBeEnabled()
    await next(page, 1).click()
    await expect(placeStep(page, 2)).toBeVisible()
    await expect(placeStep(page, 2)).toHaveAttribute("data-current", "")
    await expect(placeStep(page, 1)).not.toHaveAttribute("data-current")
  })

  test("reset restores a skipped fieldset and holds Next for a new choice @LCUI-141-branch", async ({
    page,
  }) => {
    await place(page).getByLabel("It is already listed").check()
    await next(page, 1).click()
    const kind = place(page).locator("fieldset[data-lc-skip-if]")
    const cafe = kind.getByLabel("Cafe")
    await expect(cafe).toBeDisabled()
    await placeStep(page, 2).evaluate((step) => step.form.reset())
    await expect(next(page, 1)).toBeDisabled()
    await expect(cafe).toBeEnabled()
    await expect(kind).not.toHaveAttribute("hidden")
    await place(page)
      .getByRole("link", { name: /Details/ })
      .click()
    await expect(placeStep(page, 1)).toBeVisible()
  })

  test("the stepper names the step by label: and the legend by its title", async ({ page }) => {
    await expect(place(page).locator("[data-slot=stepper-title]").first()).toHaveText("Place")
    await expect(placeStep(page, 1).locator("legend").first()).toHaveText(
      "Which place do you mean?",
    )
  })

  test("a fieldset's skip_if: hides and disables it while it matches", async ({ page }) => {
    await place(page).getByLabel("It is already listed").check()
    await next(page, 1).click()
    const kind = place(page).locator("fieldset[data-lc-skip-if]")
    await expect(kind).toBeHidden()
    await expect(kind).toHaveAttribute("disabled")

    await placeStep(page, 2).getByRole("button", { name: "Back" }).click()
    await place(page).getByLabel("It is a new place").check()
    await next(page, 1).click()
    await expect(kind).toBeVisible()
    await expect(kind).not.toHaveAttribute("disabled")
  })

  test("data-lc-skip-if on any element hides it and disables only the fields it disabled", async ({
    page,
  }) => {
    await place(page).getByLabel("It is a new place").check()
    await next(page, 1).click()
    await placeStep(page, 2).evaluate((step) => {
      step.insertAdjacentHTML(
        "afterbegin",
        '<div id="skipped" data-lc-skip-if="#example-3-listed:checked"><input name="a"><input name="b" disabled></div>',
      )
    })
    await placeStep(page, 2).getByRole("button", { name: "Back" }).click()
    await place(page).getByLabel("It is already listed").check()
    await next(page, 1).click()
    await expect(page.locator("#skipped")).toBeHidden()
    await expect(page.locator("#skipped input[name=a]")).toBeDisabled()

    await placeStep(page, 2).getByRole("button", { name: "Back" }).click()
    await place(page).getByLabel("It is a new place").check()
    await next(page, 1).click()
    await expect(page.locator("#skipped input[name=a]")).toBeEnabled()
    await expect(page.locator("#skipped input[name=b]")).toBeDisabled()
  })
})
