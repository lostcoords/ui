// engines: chromium: a clock and button state: no layout or input (ENGINES=differing leaves it out of WebKit and Firefox)
import { expect, tab, test, visit } from "./support.js"

// lc_button with available_at: ("Resend in 30 s"). The docs render a moment long past, and their
// stand-in for the server starts a 30-second wait on each press. The clock is Playwright's, still
// until a test moves it on.
test.describe("a resend cooldown", () => {
  const open = async (page) => {
    const time = Date.now()
    await page.clock.install({ time })
    await page.clock.pauseAt(time + 1000)
    await visit(page, "components/button")
    const button = page.locator("[data-lc-available-at]").first()
    await expect(button).not.toHaveAttribute("aria-disabled")
    await expect(button).toHaveText("Resend code")
    await button.click()
    await expect(button).toHaveAttribute("aria-disabled", "true")
    return { button, status: page.locator("[data-lc-available-status]") }
  }

  test("It waits, aria-disabled and focusable, and says how long", async ({ page }) => {
    const { button } = await open(page)
    await expect(button).toHaveText("Resend code in 30 s")
    await expect(button).not.toHaveAttribute("disabled")
    // The wait's wording is in the markup, the button's own content kept in a template.
    await expect(button).toHaveAttribute("data-lc-waiting-label", /%\{seconds\}/)
    await expect(button).toHaveAttribute("data-lc-available-label", "Resend code is available")
    await expect(button.locator("template[data-slot=button-ready]")).toHaveCount(1)
    await button.focus()
    await tab(page, { shift: true })
    await tab(page)
    await expect(button).toBeFocused()
  })

  test("It counts the seconds down", async ({ page }) => {
    const { button } = await open(page)
    await page.clock.runFor(1000)
    await expect(button).toHaveText("Resend code in 29 s")
    await page.clock.runFor(18_000)
    await expect(button).toHaveText("Resend code in 11 s")
  })

  test("%{time} counts a longer wait down as m:ss", async ({ page }) => {
    const time = Date.now()
    await page.clock.install({ time })
    await page.clock.pauseAt(time + 1000)
    await visit(page, "components/button")
    const button = page.locator("[data-lc-available-at]").first()
    await button.evaluate((button) => {
      button.dataset.lcWaitingLabel = "Resend code in %{time}"
      button.dataset.cooldownDemoSecondsValue = "90"
    })
    await button.click()
    await expect(button).toHaveText("Resend code in 1:30")
    await page.clock.runFor(31_000)
    await expect(button).toHaveText("Resend code in 0:59")
  })

  test("It can be pressed once time runs out, and only then is it announced", async ({ page }) => {
    const { button, status } = await open(page)
    await expect(status).toHaveText("")
    await page.clock.runFor(29_000)
    await expect(button).toHaveText("Resend code in 1 s")
    await expect(status).toHaveText("")
    await page.clock.runFor(1000)
    await expect(button).not.toHaveAttribute("aria-disabled")
    await expect(button).toHaveText("Resend code")
    await expect(status).toHaveText("Resend code is available")
    await expect(status).toHaveAttribute("role", "status")
    await expect(status).toHaveCount(1)
  })

  test("A press while it waits does nothing, and focus stays as it becomes available", async ({
    page,
  }) => {
    const { button } = await open(page)
    const prevented = await page.evaluate(() => {
      const button = document.querySelector("[data-lc-available-at]")
      let defaultPrevented = null
      document.addEventListener("click", (event) => (defaultPrevented = event.defaultPrevented), {
        once: true,
      })
      button.click()
      return defaultPrevented
    })
    expect(prevented).toBe(true)
    await button.focus()
    await page.clock.runFor(30_000)
    await expect(button).not.toHaveAttribute("aria-disabled")
    await expect(button).toBeFocused()
  })

  test("The moment comes from the markup, so a page rendered later keeps the wait", async ({
    page,
  }) => {
    const { button } = await open(page)
    await button.evaluate((button) => {
      const copy = button.cloneNode(true)
      copy.id = "resend-added"
      copy.removeAttribute("data-controller")
      copy.removeAttribute("data-action")
      copy.dataset.lcAvailableAt = Date.now() + 12_400
      document.querySelector("main").append(copy)
    })
    const added = page.locator("#resend-added")
    await expect(added).toHaveText("Resend code in 13 s")
    await page.clock.runFor(12_400)
    await expect(added).toHaveText("Resend code")
    await expect(added).not.toHaveAttribute("aria-disabled")
  })

  test("A button already available when it arrives is enabled without a word", async ({ page }) => {
    const { button, status } = await open(page)
    await button.evaluate((button) => {
      const copy = button.cloneNode(true)
      copy.id = "resend-late"
      copy.removeAttribute("data-controller")
      copy.removeAttribute("data-action")
      copy.dataset.lcAvailableAt = Date.now() - 1000
      document.querySelector("main").append(copy)
    })
    const late = page.locator("#resend-late")
    await expect(late).toHaveText("Resend code")
    await expect(late).not.toHaveAttribute("aria-disabled")
    await expect(status).toHaveText("")
  })

  test("A new moment starts the wait again", async ({ page }) => {
    const { button } = await open(page)
    await page.clock.runFor(30_000)
    await expect(button).not.toHaveAttribute("aria-disabled")
    await button.click()
    await expect(button).toHaveAttribute("aria-disabled", "true")
    await expect(button).toHaveText("Resend code in 30 s")
  })

  test("An earlier moment enables it without a word", async ({ page }) => {
    const { button, status } = await open(page)
    await button.evaluate((button) => {
      button.dataset.lcAvailableAt = Date.now() - 1
    })
    await expect(button).not.toHaveAttribute("aria-disabled")
    await expect(button).toHaveText("Resend code")
    await expect(status).toHaveText("")
  })
})
