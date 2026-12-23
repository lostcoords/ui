import { expect, tab, test, visit } from "./support.js"

for (const theme of ["light", "dark"]) {
  test(`Daily reminder preserves its time but only submits it when enabled (${theme})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 720 })
    if (theme === "dark") await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/switch")
    await page.evaluate((theme) => {
      document.documentElement.dataset.theme = theme
      document.documentElement.style.fontSize = "125%"
    }, theme)
    const form = page.locator("form[data-controller=reminder]")
    await form.evaluate((form) => {
      window.reminders = []
      form.addEventListener("submit", () => window.reminders.push([...new FormData(form)]))
    })
    const toggle = form.getByRole("switch")
    const time = form.getByLabel("Time")
    const save = form.getByRole("button", { name: "Save" })
    const summary = form.locator("[data-reminder-target=summary]")

    await time.fill("08:30")
    await expect(summary).toHaveText("Remind me at 08:30")
    await toggle.focus()
    await page.keyboard.press("Space")
    await page.keyboard.press("Space")
    await expect(toggle).toBeFocused()
    await expect(time).toBeEnabled()
    await expect(time).toHaveValue("08:30")
    await expect(summary).toHaveText("Remind me at 08:30")
    await save.click()
    await expect(summary).toHaveText("Saved reminder for 08:30")
    expect(await form.evaluate((form) => form.scrollWidth <= form.clientWidth)).toBe(true)

    await time.fill("")
    expect(await time.evaluate((field) => field.willValidate && !field.validity.valid)).toBe(true)
    await toggle.press("Space")
    await expect(time).toBeHidden()
    await expect(time).toBeDisabled()
    expect(await time.evaluate((field) => field.willValidate)).toBe(false)
    await tab(page)
    await expect(save).toBeFocused()
    await page.keyboard.press("Enter")
    await expect(summary).toHaveText("Saved with reminders off")
    expect(await page.evaluate(() => window.reminders)).toEqual([
      [
        ["daily", "1"],
        ["time", "08:30"],
      ],
      [],
    ])
    const reset = form.getByRole("button", { name: "Reset" })
    await form.evaluate((form) =>
      form.addEventListener("reset", (event) => event.preventDefault(), { once: true }),
    )
    await reset.click()
    await expect(toggle).not.toBeChecked()
    await expect(time).toBeDisabled()
    await expect(summary).toHaveText("Saved with reminders off")
    await reset.click()
    await expect(toggle).toBeChecked()
    await expect(time).toBeVisible()
    await expect(time).toHaveValue("09:00")
    await expect(summary).toHaveText("Remind me at 09:00")
  })
}
