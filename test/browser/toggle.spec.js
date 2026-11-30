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
