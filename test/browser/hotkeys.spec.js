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
      .locator("[data-slot=hotkeys-dialog-row]")
      .evaluateAll((rows) =>
        rows.map((row) => [
          row.closest("[data-slot=hotkeys-dialog-group]").querySelector("h3")?.textContent ?? "",
          row.querySelector("dt").textContent,
          [...row.querySelectorAll("[data-slot=hotkeys-dialog-combo]")]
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

  // Safari and Firefox hold a closing dialog open in its closed pose ([data-closing]) while its exit
  // plays. The page is the one in reach by then: its hotkeys and ? work at once. The exit is slowed
  // so each key lands during it, and each key notes whether it did.
  test.describe("as a dialog's exit plays", () => {
    test.beforeEach(async ({ page }) => {
      await page.evaluate(() => {
        const style = document.createElement("style")
        style.textContent = "dialog[data-closing] { transition-duration: 3s !important }"
        document.head.append(style)
        // Each key after an Escape: whether a dialog was playing its exit as it landed.
        window.duringExit = null
        window.addEventListener(
          "keydown",
          (event) => {
            if (event.key === "Escape") window.duringExit = []
            else window.duringExit?.push(document.querySelector("dialog[data-closing]") !== null)
          },
          true,
        )
      })
    })
    const exitsNatively = (page) => page.evaluate(() => CSS.supports("overlay", "auto"))
    const keysLandedDuringExit = async (page) => {
      if (await exitsNatively(page)) return
      expect(await page.evaluate(() => window.duringExit)).toEqual([true])
    }

    test("the page's hotkeys fire", async ({ page }) => {
      await page.keyboard.press("?")
      await expect(dialog(page)).toBeVisible()
      await settled(page)
      await page.keyboard.press("Escape")
      await page.keyboard.press("b")
      await expect(bold(page)).toHaveAttribute("aria-pressed", "true")
      await keysLandedDuringExit(page)
    })

    test("a hotkey that focuses a field does so once the dialog has closed", async ({ page }) => {
      await page.evaluate(() => {
        const field = document.createElement("input")
        field.id = "hotkey-field"
        field.setAttribute("aria-label", "Hotkey field")
        field.dataset.lcHotkey = "g"
        document.body.append(field)
      })
      await page.keyboard.press("?")
      await expect(dialog(page)).toBeVisible()
      await settled(page)
      await page.keyboard.press("Escape")
      await page.keyboard.press("g")
      await expect(page.locator("#hotkey-field")).toBeFocused()
      await expect(dialog(page)).toBeHidden()
    })

    test("? opens the list", async ({ page }) => {
      // A second lc_dialog, with no hotkeys of its own.
      await page.evaluate(() => {
        const host = document.querySelector("#lc-hotkeys").parentElement.cloneNode(true)
        const other = host.querySelector("dialog")
        other.id = "other-dialog"
        other.removeAttribute("aria-labelledby")
        other.setAttribute("aria-label", "Other")
        other.querySelector("[data-slot=hotkeys-dialog-groups]").remove()
        document.body.append(host)
      })
      const other = page.locator("dialog#other-dialog")
      await page.waitForFunction(() =>
        window.Stimulus.getControllerForElementAndIdentifier(
          document.querySelector("#other-dialog"),
          "lc-sheet",
        ),
      )
      await page.evaluate(async () => {
        const { openDialog } = await import("lostcoords/ui/helpers/dialog")
        openDialog(document.querySelector("#other-dialog"))
      })
      await expect(other).toBeVisible()
      await settled(page)
      await page.keyboard.press("Escape")
      await page.keyboard.press("?")
      await expect(dialog(page)).toBeVisible()
      await expect(dialog(page).getByText("Bold")).toBeVisible()
      await keysLandedDuringExit(page)
    })

    // ? calls the list's own exit off: it stays open, listing the page's hotkeys, and Escape
    // closes it again.
    test("? opens the list again as it leaves", async ({ page }) => {
      await page.keyboard.press("?")
      await expect(dialog(page)).toBeVisible()
      await settled(page)
      await page.keyboard.press("Escape")
      await page.keyboard.press("?")
      await keysLandedDuringExit(page)
      await expect(dialog(page)).not.toHaveAttribute("data-closing")
      await settled(page)
      await expect(dialog(page)).toBeVisible()
      await expect(dialog(page).getByText("Bold")).toBeVisible()
      await page.keyboard.press("Escape")
      await expect(dialog(page)).toBeHidden()
    })

    test("the page's hotkeys fire as search fades, in every browser", async ({ page }) => {
      const search = page.locator("dialog.lc-search")
      await page.keyboard.press((await apple(page)) ? "Meta+k" : "Control+k")
      await expect(search).toBeVisible()
      await settled(page)
      // Search fades with animations it starts on Escape; slowed once they have.
      await page.evaluate(() =>
        window.addEventListener(
          "keydown",
          (event) => {
            if (event.key !== "Escape") return
            setTimeout(() => {
              for (const animation of document.getAnimations()) animation.updatePlaybackRate(0.05)
            })
          },
          { capture: true, once: true },
        ),
      )
      await page.keyboard.press("Escape")
      await page.keyboard.press("b")
      await expect(bold(page)).toHaveAttribute("aria-pressed", "true")
      expect(await page.evaluate(() => window.duringExit)).toEqual([true])
    })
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
    await expect(dialog(page).locator("[data-slot=hotkeys-dialog-keys]").first()).toBeVisible()
    await expect(dialog(page).getByText("then", { exact: false }).first()).toBeAttached()

    // Hotkeys behind the dialog are out of reach while it is open.
    await page.keyboard.press("b")
    await expect(bold(page)).toHaveAttribute("aria-pressed", "false")

    await page.keyboard.press("Escape")
    await expect(dialog(page)).toBeHidden()
    await expect(bold(page)).toBeFocused()
  })

  test("? in a field is typed, and a button with data-lc-dialog-open='lc-hotkeys' opens the list, filled", async ({
    page,
  }) => {
    const field = page.getByRole("textbox", { name: "Message" })
    await field.fill("")
    await field.press("?")
    await expect(field).toHaveValue("?")
    await expect(dialog(page)).toBeHidden()

    await page.getByRole("button", { name: "Keyboard shortcuts" }).click()
    await expect(dialog(page)).toBeVisible()
    await expect(dialog(page).getByText("Bold")).toBeVisible()
    await settled(page)
    await dialog(page).getByRole("button", { name: "Close Keyboard shortcuts" }).click()
    await expect(dialog(page)).toBeHidden()
  })
})

// The button can be pressed before helpers/hotkeys has arrived: the press waits for it, so the
// dialog opens filled, not empty.
test("a button pressed before the hotkeys have loaded opens the list, filled", async ({ page }) => {
  let release
  const arrived = new Promise((resolve) => {
    release = resolve
  })
  await page.route(/\/lostcoords\/ui\/helpers\/hotkeys-[0-9a-f]+\.js$/, async (route) => {
    await arrived
    await route.continue()
  })
  // WebKit's load event waits for the module the page preloads, which is held.
  await page.goto("/components/hotkeys.html", { waitUntil: "domcontentloaded" })
  await page.waitForFunction(() => window.Stimulus)
  await page.getByRole("button", { name: "Keyboard shortcuts" }).click()
  release()
  const dialog = page.locator("dialog#lc-hotkeys")
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText("Bold")).toBeVisible()
})
