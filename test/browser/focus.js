async function _verifyFocus(page) {
  await page.bringToFront()
  await page.setViewportSize({ width: 1440, height: 900 })
  page.setDefaultTimeout(10000)
  const origin = await page.evaluate(() => location.origin)
  const checks = []
  const verify = (condition, message) => {
    if (!condition) throw new Error(message)
    checks.push(message)
  }
  const visit = async (path) => {
    await page.goto(`${origin}${path}`)
    await page.waitForFunction(() => {
      const application = window.Stimulus
      if (!application) return false
      return [...document.querySelectorAll("[data-controller]")].every((element) =>
        element.dataset.controller
          .split(/\s+/)
          .every((name) => application.getControllerForElementAndIdentifier(element, name)),
      )
    })
  }
  // Where focus is, and whether the ring is drawn there.
  const focus = (locator) =>
    locator.evaluate((element) => ({
      here: document.activeElement === element,
      ring: getComputedStyle(element).outlineStyle !== "none",
    }))
  const closed = (selector) =>
    page.waitForFunction((selector) => !document.querySelector(selector).open, selector)

  await visit("/components/dialog.html")
  const members = "dialog[id$='-members']"
  const opener = page.locator(`[data-controller~='lc-dialog']:has(${members}) > button`).first()

  await opener.click()
  await page.waitForFunction((selector) => document.querySelector(selector).open, members)
  await page.keyboard.press("Escape")
  await closed(members)
  let state = await focus(opener)
  verify(state.here, "Escape returns focus to the button that opened the dialog")
  verify(!state.ring, "a dialog opened with the mouse and closed with Escape leaves no ring")

  await page.keyboard.press("Tab")
  await page.keyboard.press("Shift+Tab")
  state = await focus(opener)
  verify(state.here && state.ring, "tabbing back to the button shows the ring again")

  await page.keyboard.press("Enter")
  await page.waitForFunction((selector) => document.querySelector(selector).open, members)
  await page.keyboard.press("Escape")
  await closed(members)
  state = await focus(opener)
  verify(
    state.here && state.ring,
    "a dialog opened and closed by keyboard returns focus with its ring",
  )

  // Safari on a Mac doesn't focus a button on click: a press and a click that leave focus on the body.
  await page.evaluate(() => document.activeElement.blur())
  await opener.dispatchEvent("pointerdown")
  await opener.evaluate((button) => button.click())
  await page.waitForFunction((selector) => document.querySelector(selector).open, members)
  await page.locator(`${members} [data-slot=dialog-dismiss]`).evaluate((button) => button.click())
  await closed(members)
  // The close event, which returns focus, fires after the dialog reads as closed.
  await page.waitForFunction(
    (button) => document.activeElement === button,
    await opener.elementHandle(),
  )
  state = await focus(opener)
  verify(
    state.here && !state.ring,
    "a dialog closed with nothing focused before it returns focus to the pressed button",
  )

  await visit("/components/menu.html")
  const trigger = page.getByRole("button", { name: "Project actions", exact: true }).first()
  const triggerId = await trigger.getAttribute("id")
  const expanded = (value) =>
    page.waitForFunction(
      ([id, value]) => document.getElementById(id)?.getAttribute("aria-expanded") === value,
      [triggerId, value],
    )

  await trigger.click()
  await expanded("true")
  await page.keyboard.press("Escape")
  await expanded("false")
  state = await focus(trigger)
  verify(
    state.here && !state.ring,
    "a menu opened with the mouse and closed with Escape leaves no ring",
  )

  await trigger.click()
  await expanded("true")
  await page.getByRole("menuitem").first().click()
  await expanded("false")
  state = await focus(trigger)
  verify(state.here, "choosing a menu item returns focus to the menu's button")
  verify(!state.ring, "choosing a menu item with the mouse leaves no ring on the button")

  await page.keyboard.press("Tab")
  await page.keyboard.press("Shift+Tab")
  await page.keyboard.press("ArrowDown")
  await expanded("true")
  await page.keyboard.press("Escape")
  await expanded("false")
  state = await focus(trigger)
  verify(
    state.here && state.ring,
    "a menu opened and closed by keyboard returns focus with its ring",
  )

  await visit("/components/emoji.html")
  const picker = page.getByRole("button", { name: "Choose an emoji", exact: true }).first()
  await picker.click()
  const emoji = page.locator(".lc-emoji-picker__body button[data-emoji]").first()
  await emoji.waitFor()
  await emoji.click()
  await page.waitForFunction(() => !document.querySelector(".lc-emoji-picker__popover[data-open]"))
  state = await focus(picker)
  verify(state.here && !state.ring, "choosing an emoji with the mouse returns focus without a ring")

  // The options are one listbox of options marked aria-selected, in labelled groups.
  await picker.click()
  await emoji.waitFor()
  const options = await page.evaluate(() => {
    const listbox = document.querySelector(".lc-emoji-picker__popover[data-open] [role=listbox]")
    const buttons = [...listbox.querySelectorAll("button[data-emoji]")]
    return {
      named: !!listbox.getAttribute("aria-label"),
      allOptions: buttons.every(
        (b) => b.getAttribute("role") === "option" && b.hasAttribute("aria-selected"),
      ),
      noCurrent: buttons.every((b) => !b.hasAttribute("aria-current")),
      groups: [...listbox.querySelectorAll("section")].every(
        (s) => s.getAttribute("role") === "group" && s.getAttribute("aria-label"),
      ),
    }
  })
  verify(
    options.named && options.allOptions && options.noCurrent && options.groups,
    `a catalog picker's options are one named listbox of options in labelled groups: ${JSON.stringify(options)}`,
  )
  // Tab out of the desktop panel closes it.
  await page.locator(".lc-emoji-picker__popover[data-open] input[type=search]").focus()
  await page.evaluate(() => {
    const picker = document.querySelector(".lc-emoji-picker:has([data-open])")
    ;[...document.querySelectorAll("main button, main a[href]")]
      .find((control) => !picker.contains(control) && control.checkVisibility())
      .focus()
  })
  await page.waitForFunction(() => !document.querySelector(".lc-emoji-picker__popover[data-open]"))
  checks.push("focus leaving the desktop picker closes it")

  // On a phone the picker is a modal sheet: focus moves into it, the page behind is inert, and
  // Escape closes it and hands focus back to the trigger.
  await page.setViewportSize({ width: 390, height: 844 })
  await picker.click()
  await page.waitForFunction(() => document.querySelector(".lc-emoji-picker__popover[data-open]"))
  const sheet = await page.evaluate(() => {
    const sheet = document.querySelector(".lc-emoji-picker__popover[data-open]")
    return {
      modal: sheet.getAttribute("aria-modal") === "true",
      focused: sheet.contains(document.activeElement),
      triggerInert: !!document.querySelector(".lc-emoji-picker__trigger").closest("[inert]"),
      sheetLive: !sheet.closest("[inert]"),
    }
  })
  verify(
    sheet.modal && sheet.focused && sheet.triggerInert && sheet.sheetLive,
    `the phone picker sheet is modal, holds focus and leaves the page inert: ${JSON.stringify(sheet)}`,
  )
  await page.keyboard.press("Escape")
  await page.waitForFunction(() => !document.querySelector(".lc-emoji-picker__popover[data-open]"))
  await page.waitForFunction(
    () => !document.querySelector(".lc-emoji-picker__trigger").closest("[inert]"),
  )
  state = await focus(picker)
  verify(
    state.here,
    "Escape closes the phone picker sheet, restores the page and returns focus to its trigger",
  )
  await page.setViewportSize({ width: 1440, height: 900 })

  return checks
}
