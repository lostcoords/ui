import { expect, test, visit } from "./support.js"

test.describe("a toggle button", () => {
  test("Toggle buttons expose pressed state", async ({ page }) => {
    await visit(page, "components/toggle")
    const pill = page.getByRole("button", { name: "Writing", exact: true }).first()
    await pill.click()
    await expect(pill).toHaveAttribute("aria-pressed", "true")
  })

  // aria-disabled is a statement the kit makes true: the control keeps focus and a click does
  // nothing, for a toggle, a submit button and a link alike.
  test("an aria-disabled control takes focus and ignores a click", async ({ page }) => {
    await visit(page, "components/toggle")
    const toggle = page.getByRole("button", { name: "Sold out", exact: true })
    await toggle.focus()
    await expect(toggle).toBeFocused()
    await toggle.click({ force: true })
    await expect(toggle).toHaveAttribute("aria-pressed", "false")

    const outcome = await page.evaluate(() => {
      const form = document.createElement("form")
      form.action = "#submitted"
      form.innerHTML =
        '<button class="lc-button" aria-disabled="true">Save</button><a class="lc-button" aria-disabled="true" href="#followed">Next</a>'
      let submitted = false
      form.addEventListener("submit", (event) => {
        submitted = true
        event.preventDefault()
      })
      document.querySelector("main").append(form)
      form.querySelector("button").click()
      form.querySelector("a").click()
      return { submitted, hash: location.hash }
    })
    expect(outcome).toEqual({ submitted: false, hash: "" })
  })
})

test.describe("a toggle the server keeps", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/toggle")
  })

  test("It flips as its form submits and stays once saved", async ({ page }) => {
    const chip = page.locator("#example-4").getByRole("button", { name: "Wants to go" })
    await expect(chip).toHaveAttribute("aria-pressed", "false")
    await chip.click()
    await expect(chip).toHaveAttribute("aria-pressed", "true")
    await expect(chip.locator("xpath=ancestor::form")).not.toHaveAttribute("aria-busy", "true")
    await expect(chip).toHaveAttribute("aria-pressed", "true")
  })

  test("It flips back when the request fails, and a toast says so", async ({ page }) => {
    const chip = page.locator("#example-4").getByRole("button", { name: "Notify me" })
    await chip.click()
    await expect(chip).toHaveAttribute("aria-pressed", "false")
    await expect(page.locator("#example-4 [data-lc-request-toast]")).toBeVisible()
    await expect(chip).toHaveAttribute("aria-pressed", "true")
  })
})
