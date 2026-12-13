import { expect, settled, test, visit } from "./support.js"

// A phone's on-screen keyboard under a sheet. iOS and Android lay the keyboard over the page and
// say so only through visualViewport, and no test browser has a keyboard to raise: here the
// visible part is made to report what a phone's does (the numbers are the Simulator's), which
// holds what the sheets do with it. That a real keyboard reports this is checked by hand, in the
// iOS Simulator (18.2 and 26.5) and on a phone, on this same page: fixtures/sheets.
test.describe("a sheet over the on-screen keyboard", () => {
  test.use({ viewport: { width: 390, height: 760 } })

  const SCREEN = 760
  const KEYBOARD = 340
  // What the sheet keeps clear at the top of the screen: 12px and 10px with no safe area.
  const TOP = 22

  // The keyboard rises to cover `keyboard` pixels, and the browser pans the visible part down by
  // `panned` of them to show the field (Android and a field high on iOS: 0; iOS otherwise: all).
  const raise = (page, { keyboard = KEYBOARD, panned = 0 } = {}) =>
    page.evaluate(
      ({ keyboard, panned }) => {
        const viewport = window.visualViewport
        const height = window.innerHeight - keyboard
        Object.defineProperty(viewport, "height", { get: () => height, configurable: true })
        Object.defineProperty(viewport, "offsetTop", { get: () => panned, configurable: true })
        viewport.dispatchEvent(new Event("resize"))
        viewport.dispatchEvent(new Event("scroll"))
      },
      { keyboard, panned },
    )
  const lower = (page) => raise(page, { keyboard: 0 })

  const box = (locator) =>
    locator.evaluate((element) => {
      const { top, bottom, height } = element.getBoundingClientRect()
      return { top: Math.round(top), bottom: Math.round(bottom), height: Math.round(height) }
    })

  const open = async (page, id) => {
    const dialog = page.locator(`#${id}`)
    await page.locator(`[data-lc-dialog-open="${id}"]`).click()
    await expect(dialog).toHaveJSProperty("open", true)
    await settled(page)
    return dialog
  }

  test.beforeEach(async ({ page }) => {
    await visit(page, "fixtures/sheets")
  })

  test("a short sheet stands on the keyboard with its footer, and returns when the keyboard goes", async ({
    page,
  }) => {
    const dialog = await open(page, "short-form")
    const rest = await box(dialog)
    expect(rest.bottom).toBe(SCREEN)

    await dialog.getByLabel("Project name").focus()
    await raise(page)
    await expect.poll(async () => (await box(dialog)).bottom).toBe(SCREEN - KEYBOARD)
    await expect(dialog).toHaveAttribute("data-keyboard", "")
    const footer = await box(dialog.locator("[data-slot=dialog-footer]"))
    expect(footer.bottom).toBeLessThanOrEqual(SCREEN - KEYBOARD)
    // The keyboard covers the home indicator's inset, so the sheet gives it no room.
    expect((await box(dialog)).height).toBeLessThanOrEqual(rest.height)

    await lower(page)
    await expect.poll(async () => (await box(dialog)).bottom).toBe(SCREEN)
    await expect(dialog).not.toHaveAttribute("data-keyboard")
  })

  test("a long sheet is no taller than what the keyboard leaves, and its focused field is clear of its bars", async ({
    page,
  }) => {
    const dialog = await open(page, "long-form")
    const field = dialog.getByLabel("Notes")
    await field.focus()
    await raise(page)
    await expect.poll(async () => (await box(dialog)).bottom).toBe(SCREEN - KEYBOARD)
    const sheet = await box(dialog)
    expect(sheet.top).toBeGreaterThanOrEqual(TOP)
    expect(sheet.height).toBe(SCREEN - KEYBOARD - TOP)

    const [header, footer, focused] = [
      await box(dialog.locator("[data-slot=dialog-header]")),
      await box(dialog.locator("[data-slot=dialog-footer]")),
      await box(field),
    ]
    expect(footer.bottom).toBe(SCREEN - KEYBOARD)
    expect(focused.bottom).toBeLessThanOrEqual(footer.top)
    expect(focused.top).toBeGreaterThanOrEqual(header.bottom)

    // The keyboard's own arrows, or Tab, move focus to a field under a bar: it comes clear too.
    const first = dialog.getByLabel("Name", { exact: true })
    await first.focus()
    await expect.poll(async () => (await box(first)).top).toBeGreaterThanOrEqual(header.bottom)
    await field.focus()
    await expect.poll(async () => (await box(field)).bottom).toBeLessThanOrEqual(footer.top)
  })

  // iOS pans the screen until its bottom edge is on the keyboard: nothing of the sheet is covered,
  // and its top would be out of sight above the visible part.
  test("where the browser has panned the screen down to the keyboard, the sheet stays and is only held to the room", async ({
    page,
  }) => {
    const dialog = await open(page, "long-form")
    await dialog.getByLabel("Notes").focus()
    await raise(page, { panned: KEYBOARD })
    await expect.poll(async () => (await box(dialog)).height).toBe(SCREEN - KEYBOARD - TOP)
    expect((await box(dialog)).bottom).toBe(SCREEN)
  })

  test("a sheet at its medium detent takes the room over the keyboard and returns to medium", async ({
    page,
  }) => {
    const dialog = await open(page, "notes")
    const medium = await box(dialog)
    expect(medium.height).toBe(SCREEN / 2)

    await dialog.getByLabel("Note", { exact: true }).focus()
    await raise(page)
    await expect.poll(async () => (await box(dialog)).height).toBe(SCREEN - KEYBOARD - TOP)
    await expect.poll(async () => (await box(dialog)).bottom).toBe(SCREEN - KEYBOARD)

    await lower(page)
    await expect.poll(async () => (await box(dialog)).height).toBe(medium.height)
    await expect.poll(async () => (await box(dialog)).bottom).toBe(SCREEN)
  })

  test("a few pixels missing from the visible part are no keyboard", async ({ page }) => {
    const dialog = await open(page, "short-form")
    await dialog.getByLabel("Project name").focus()
    await raise(page, { keyboard: 24 })
    await settled(page)
    await expect(dialog).not.toHaveAttribute("data-keyboard")
    expect((await box(dialog)).bottom).toBe(SCREEN)
  })

  test.describe("the snap sheet", () => {
    const sheet = (page) => page.locator("#results")
    const lifted = (page) =>
      sheet(page).evaluate((element) => element.style.getPropertyValue("--_lc-snap-sheet-keyboard"))

    test("stands on the keyboard while a field in it has it, no taller than the room, and goes back", async ({
      page,
    }) => {
      await sheet(page).getByLabel("Search cafés").focus()
      await raise(page)
      await expect.poll(() => lifted(page)).toBe(`${KEYBOARD}px`)
      await settled(page)
      const at = await box(sheet(page))
      expect(at.top).toBeGreaterThanOrEqual(TOP)
      expect(at.height).toBe(SCREEN - KEYBOARD - TOP)

      await lower(page)
      await expect.poll(() => lifted(page)).toBe("")
    })

    test("a field in its body opens it fully and is scrolled clear of the keyboard", async ({
      page,
    }) => {
      const field = sheet(page).getByLabel("Suggest a café")
      await field.focus()
      await expect(sheet(page)).toHaveAttribute("data-snap", "full")
      await raise(page)
      await expect.poll(() => lifted(page)).toBe(`${KEYBOARD}px`)
      await settled(page)
      await expect
        .poll(async () => (await box(field)).bottom)
        .toBeLessThanOrEqual(SCREEN - KEYBOARD)
    })

    test("a keyboard for a field elsewhere leaves it where it is, and so does focus leaving it", async ({
      page,
    }) => {
      await raise(page)
      await settled(page)
      expect(await lifted(page)).toBe("")

      await sheet(page).getByLabel("Search cafés").focus()
      await expect.poll(() => lifted(page)).toBe(`${KEYBOARD}px`)
      await page.locator('[data-lc-dialog-open="plain"]').focus()
      await expect.poll(() => lifted(page)).toBe("")
    })
  })
})
