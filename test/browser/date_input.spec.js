import { expect, test, visit } from "./support.js"

test.describe("date inputs", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/input")
  })

  test("a Date reaches the field as its value, min and max", async ({ page }) => {
    const due = page.getByLabel("Due date")
    await expect(due).toHaveValue("2026-12-10")
    await expect(due).toHaveAttribute("min", "2026-01-01")
    await expect(due).toHaveAttribute("max", "2026-12-31")
  })

  test("a value outside min and max is marked once its form has been sent", async ({ page }) => {
    const due = page.getByLabel("Due date")
    const edge = () => due.evaluate((input) => getComputedStyle(input).borderTopColor)
    const resting = await edge()
    // :user-invalid waits for the person: a change they make, or a submit of the form.
    await due.evaluate((input) => {
      const form = document.createElement("form")
      input.parentElement.insertBefore(form, input)
      form.append(input)
      input.value = "2027-03-01"
      form.requestSubmit()
    })
    await expect.poll(edge).not.toBe(resting)
    const destructive = await due.evaluate((input) => {
      const probe = document.createElement("i")
      probe.style.color = "var(--destructive)"
      input.parentElement.append(probe)
      const color = getComputedStyle(probe).color
      probe.remove()
      return color
    })
    await expect.poll(edge).toBe(destructive)
  })

  test("format: writes the value out in the page's locale and follows the field", async ({
    page,
  }) => {
    const date = page.getByLabel("予約日")
    const output = page.locator(`#${await date.getAttribute("aria-describedby")}`)
    await expect(output).toHaveText(/^2026年12月10日\s?木曜日$/)
    await date.fill("2027-01-05")
    await expect(output).toHaveText(/^2027年1月5日\s?火曜日$/)
    await date.fill("")
    await expect(output).toHaveText("")
    await expect(output).toBeHidden()

    const month = page.getByLabel("請求月")
    await month.fill("2027-03")
    await expect(page.locator(`#${await month.getAttribute("aria-describedby")}`)).toHaveText(
      "2027年3月",
    )
  })

  test("a native reset button restores the localized date after the field resets @LCUI-129-date", async ({
    page,
  }) => {
    const date = page.getByLabel("予約日")
    const output = page.locator(`#${await date.getAttribute("aria-describedby")}`)
    await date.evaluate((input) => {
      const form = document.createElement("form")
      form.id = "date-form"
      form.innerHTML = '<button type="reset">Reset date</button>'
      input.closest("main").append(form)
      input.setAttribute("form", form.id)
    })
    await date.fill("2027-01-05")
    await expect(output).toHaveText(/2027年/)
    await page.getByRole("button", { name: "Reset date" }).click()
    await expect(date).toHaveValue("2026-12-10")
    await expect(output).toHaveText(/^2026年12月10日\s?木曜日$/)
  })

  test("a morph that puts the server's empty text back is written out again", async ({ page }) => {
    const output = page.locator("[data-slot=input-format-output]").first()
    await expect(output).toHaveText(/^2026年12月10日\s?木曜日$/)
    await output.evaluate((element) => {
      element.textContent = ""
      document.dispatchEvent(new Event("turbo:morph"))
    })
    await expect(output).toHaveText(/^2026年12月10日\s?木曜日$/)
  })
})
