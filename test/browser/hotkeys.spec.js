import { expect, settled, test, visit } from "./support.js"

// The hotkeys page: Bold (b) and Italic (i) in a "Format" group, Inbox (g i) and Archive (g a) in
// a "Go to" group, a button that opens the ? dialog, grades 1 to 4, and a message field whose Send
// button takes Mod+Enter while typing.
test.describe("hotkeys", () => {
  const bold = (page) => page.getByRole("button", { name: "Bold" })
  const italic = (page) => page.getByRole("button", { name: "Italic" })
  const dialog = (page) => page.locator("dialog#lc-hotkeys")
  const rows = (page) =>
    dialog(page)
      .locator("[data-slot=hotkeys-row]")
      .evaluateAll((rows) =>
        rows.map((row) => [
          row.closest("[data-slot=hotkeys-group]").querySelector("h3")?.textContent ?? "",
          row.querySelector("dt").textContent,
          [...row.querySelectorAll("[data-slot=hotkeys-combo]")]
            .map((combo) => [...combo.children].map((key) => key.textContent).join("+"))
            .join(" "),
        ]),
      )
  const apple = (page) =>
    page.evaluate(() =>
      /mac|iphone|ipad|ipod/i.test(
        navigator.userAgentData?.platform || navigator.platform || navigator.userAgent,
      ),
    )

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/hotkeys")
  })

  test("a key presses the button that declares it", async ({ page }) => {
    await expect(bold(page)).toHaveAttribute("aria-pressed", "false")
    await page.keyboard.press("b")
    await expect(bold(page)).toHaveAttribute("aria-pressed", "true")
    await page.keyboard.press("Shift+B")
    await expect(bold(page)).toHaveAttribute("aria-pressed", "true")
  })

  test("a sequence follows a link, and a broken one starts over", async ({ page }) => {
    await page.keyboard.press("g")
    await page.keyboard.press("x")
    await page.keyboard.press("i")
    await expect(italic(page)).toHaveAttribute("aria-pressed", "true")
    expect(new URL(page.url()).hash).toBe("")

    await page.keyboard.press("g")
    await page.keyboard.press("i")
    await expect.poll(() => new URL(page.url()).hash).toBe("#inbox")
    await expect(italic(page)).toHaveAttribute("aria-pressed", "true")
  })

  test("1 to 4 grade a card", async ({ page }) => {
    await page.keyboard.press("3")
    await expect(page.getByRole("radio", { name: "Good" })).toHaveAttribute("aria-checked", "true")
    await page.keyboard.press("1")
    await expect(page.getByRole("radio", { name: "Again" })).toHaveAttribute("aria-checked", "true")
  })

  test("each hotkey says its keys in aria-keyshortcuts, and a sequence, which ARIA can't say, nothing", async ({
    page,
  }) => {
    await expect(bold(page)).toHaveAttribute("aria-keyshortcuts", "B")
    await expect(page.getByRole("radio", { name: "Easy" })).toHaveAttribute(
      "aria-keyshortcuts",
      "4",
    )
    await expect(page.getByRole("link", { name: "Inbox" })).not.toHaveAttribute(
      "aria-keyshortcuts",
      /./,
    )
    const mod = (await apple(page)) ? "Meta" : "Control"
    await expect(page.getByRole("button", { name: "Send" })).toHaveAttribute(
      "aria-keyshortcuts",
      `${mod}+Enter`,
    )
  })

  test("aria-keyshortcuts comes back after a morph drops it, and reaches a hotkey added later", async ({
    page,
  }) => {
    await bold(page).evaluate((button) => button.removeAttribute("aria-keyshortcuts"))
    await expect(bold(page)).toHaveAttribute("aria-keyshortcuts", "B")
    await page.evaluate(() => {
      const button = document.createElement("button")
      button.textContent = "Later"
      button.dataset.lcHotkey = "l, Mod+l"
      document.querySelector("main").append(button)
    })
    const mod = (await apple(page)) ? "Meta" : "Control"
    await expect(page.getByRole("button", { name: "Later" })).toHaveAttribute(
      "aria-keyshortcuts",
      `L ${mod}+L`,
    )
  })

  test("keys typed in a field are the field's, unless the hotkey allows fields", async ({
    page,
  }) => {
    const field = page.getByRole("textbox", { name: "Message" })
    await field.fill("")
    await field.press("b")
    await field.press("3")
    await expect(field).toHaveValue("b3")
    await expect(bold(page)).toHaveAttribute("aria-pressed", "false")
    await expect(page.getByRole("radio", { name: "Good" })).toHaveAttribute("aria-checked", "false")

    // Mod is the page's: Command where it reports an Apple platform, Control elsewhere.
    await field.press((await apple(page)) ? "Meta+Enter" : "Control+Enter")
    await expect(page.locator("[data-slot=toast]", { hasText: "Message sent." })).toHaveCount(1)
    await expect(field).toHaveValue("b3")
  })

  test("a hidden, disabled or inert hotkey does nothing", async ({ page }) => {
    await bold(page).evaluate((button) => {
      button.hidden = true
    })
    await page.keyboard.press("b")
    await italic(page).evaluate((button) => button.setAttribute("aria-disabled", "true"))
    await page.keyboard.press("i")
    await page
      .getByRole("radio", { name: "Good" })
      .evaluate((radio) => radio.closest("[role=radiogroup]").setAttribute("inert", ""))
    await page.keyboard.press("3")
    await page.locator("[data-lc-hotkey=b]").evaluate((button) => {
      button.hidden = false
    })
    await expect(bold(page)).toHaveAttribute("aria-pressed", "false")
    await expect(italic(page)).toHaveAttribute("aria-pressed", "false")
    await expect(page.locator("[data-lc-hotkey='3']")).toHaveAttribute("aria-checked", "false")
  })

  test("a hotkey behind a modal dialog does nothing, and one inside it works", async ({ page }) => {
    await page.evaluate(async () => {
      const { openDialog } = await import("lostcoords/ui/helpers/dialog")
      const dialog = document.createElement("dialog")
      dialog.innerHTML = '<button type="button" data-lc-hotkey="b">Inside</button>'
      dialog.querySelector("button").addEventListener("click", () => {
        dialog.dataset.pressed = ""
      })
      document.body.append(dialog)
      openDialog(dialog)
    })
    await page.keyboard.press("b")
    await expect(page.locator("dialog[data-pressed]")).toHaveCount(1)
    await expect(bold(page)).toHaveAttribute("aria-pressed", "false")
  })

  test("lc-hotkey:fire comes first and can keep the click from happening", async ({ page }) => {
    await page.evaluate(() => {
      document.addEventListener("lc-hotkey:fire", (event) => {
        window.fired = event.detail.hotkey
        event.preventDefault()
      })
    })
    await page.keyboard.press("g")
    await page.keyboard.press("a")
    expect(await page.evaluate(() => window.fired)).toBe("g a")
    expect(new URL(page.url()).hash).toBe("")
  })

  test("? lists the shortcuts by group, and Escape hands focus back", async ({ page }) => {
    await bold(page).focus()
    await page.keyboard.press("?")
    await expect(dialog(page)).toBeVisible()
    const listed = await rows(page)
    const mod = (await apple(page)) ? "⌘" : "Ctrl"
    expect(listed).toEqual(
      expect.arrayContaining([
        ["", "Keyboard shortcuts", "?"],
        ["", "Search docs…", `${mod}+K`],
        ["", "Good", "3"],
        ["", "Send", `${mod}+Enter`],
        ["Format", "Bold", "B"],
        ["Format", "Italic", "I"],
        ["Go to", "Inbox", "G I"],
        ["Go to", "Archive", "G A"],
      ]),
    )
    // The ungrouped come first, then each group in the order it first appears.
    expect([...new Set(listed.map(([group]) => group))]).toEqual(["", "Format", "Go to"])
    await expect(dialog(page).locator("[data-slot=hotkeys-keys]").first()).toBeVisible()
    await expect(dialog(page).getByText("then", { exact: false }).first()).toBeAttached()

    // Hotkeys behind the dialog are out of reach while it is open.
    await page.keyboard.press("b")
    await expect(bold(page)).toHaveAttribute("aria-pressed", "false")

    await page.keyboard.press("Escape")
    await expect(dialog(page)).toBeHidden()
    await expect(bold(page)).toBeFocused()
  })

  test("? in a field is typed, and a button with data-lc-hotkeys-open opens the list", async ({
    page,
  }) => {
    const field = page.getByRole("textbox", { name: "Message" })
    await field.fill("")
    await field.press("?")
    await expect(field).toHaveValue("?")
    await expect(dialog(page)).toBeHidden()

    await page.getByRole("button", { name: "Keyboard shortcuts" }).click()
    await expect(dialog(page)).toBeVisible()
    await settled(page)
    await dialog(page).getByRole("button", { name: "Close Keyboard shortcuts" }).click()
    await expect(dialog(page)).toBeHidden()
  })
})
