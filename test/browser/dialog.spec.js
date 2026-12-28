import { expect, settled, test, visit } from "./support.js"

test.describe("a dialog on a phone", () => {
  test.use({ viewport: { width: 390, height: 900 } })

  const dialogOf = (page) => page.locator("#example-2 [data-example-preview] dialog")
  const open = async (page) => {
    const dialog = dialogOf(page)
    await page.locator("#example-2 [data-example-preview] button[data-lc-dialog-open]").click()
    await expect(dialog).toBeVisible()
    return dialog
  }

  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/dialog")
  })

  test("Dialog owns the mobile height options", async ({ page }) => {
    await expect(await open(page)).toHaveAttribute("data-lc-sheet-detents", "medium large")
  })

  test("The dialog backdrop dims the scrollbar gutter", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.addStyleTag({ content: "html, body > header { background: #f06 }" })
    const dialog = await open(page)
    await settled(page)
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
    // Measure the paint itself. The gutter can be outside both 100% and 100vw.
    const edge = () => page.screenshot({ clip: { x: 319, y: 4, width: 1, height: 1 } })
    const dimmed = await edge()
    await dialog.evaluate((element) => element.style.setProperty("--lc-scrim-sheet", "transparent"))
    expect(dimmed.equals(await edge())).toBe(false)
  })

  test("Mobile dialogs retain native modal semantics", async ({ page }) => {
    const dialog = await open(page)
    expect(await dialog.evaluate((dialog) => dialog.matches(":modal"))).toBe(true)
  })

  test("A phone confirmation replaces the editor surface and Cancel restores the draft and focus", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" })
    const editor = await open(page)
    await editor.evaluate(async (dialog) => {
      const { ask } = await import("lostcoords/ui/helpers/confirm")
      const content = dialog.querySelector('[data-slot="dialog-content"]')
      content.insertAdjacentHTML(
        "beforeend",
        '<label>Visit date <input type="text"></label><button type="button">Remove visit</button>',
      )
      content.lastElementChild.addEventListener("click", () => ask("Remove this visit?"))
    })
    const input = editor.getByLabel("Visit date")
    const remove = editor.getByRole("button", { name: "Remove visit" })
    await input.fill("2026-12-21")
    await remove.focus()
    await remove.press("Enter")

    const confirmation = page.locator("#lc-confirm")
    await expect(confirmation).toBeVisible()
    await expect(editor).toBeHidden()
    expect(await editor.evaluate((dialog) => dialog.matches(":modal"))).toBe(true)
    expect(
      await editor.evaluate((dialog) => getComputedStyle(dialog, "::backdrop").visibility),
    ).toBe("hidden")
    await expect(confirmation).toHaveCSS("transition-property", "none")
    await confirmation.getByRole("button", { name: "Cancel", exact: true }).click()
    await expect(confirmation).toBeHidden()
    await expect(editor).toBeVisible()
    await expect(remove).toBeFocused()
    await expect(input).toHaveValue("2026-12-21")
  })

  test("Dragging a mobile dialog down dismisses it", async ({ page }) => {
    const dialog = await open(page)
    // Measure once the sheet has finished sliding in, or the drag starts at a stale position.
    await settled(page)
    const rect = await dialog.boundingBox()
    await page.mouse.move(rect.x + rect.width / 2, rect.y + 8)
    await page.mouse.down()
    await page.mouse.move(rect.x + rect.width / 2, Math.min(880, rect.y + 358), { steps: 8 })
    await page.mouse.up()
    await expect(dialog).toBeHidden()
    expect(await dialog.evaluate((dialog) => dialog.open)).toBe(false)
  })

  test("The footer stays at the sheet's bottom edge while a long body scrolls", async ({
    page,
  }) => {
    const long = page
      .locator("section[id^='example-']")
      .filter({ has: page.getByRole("heading", { name: "A long body", exact: true }) })
    await long.locator("button[data-lc-dialog-open]").click()
    const dialog = long.locator("dialog")
    await expect(dialog).toBeVisible()
    await settled(page)
    const footer = dialog.locator("[data-slot=dialog-footer]")
    const inView = () =>
      dialog.evaluate((dialog) => {
        const box = dialog.querySelector("[data-slot=dialog-footer]").getBoundingClientRect()
        const sheet = dialog.getBoundingClientRect()
        return {
          overflows: dialog.scrollHeight > dialog.clientHeight,
          bottom: Math.round(sheet.bottom - box.bottom),
          top: box.top >= sheet.top,
        }
      })
    // The body is longer than the sheet, and the footer is in view before any scrolling.
    let state = await inView()
    expect(state.overflows).toBe(true)
    expect(state.bottom).toBeLessThanOrEqual(1)
    await expect(footer).toBeInViewport({ ratio: 1 })

    await dialog.evaluate((dialog) => dialog.scrollTo(0, dialog.scrollHeight))
    // At the end it rests above the sheet's own bottom padding.
    state = await inView()
    expect(state.bottom).toBeGreaterThanOrEqual(0)
    await expect(footer.getByRole("button", { name: "Agree" })).toBeInViewport({ ratio: 1 })
    // It paints the sheet's fill, so the text it floats over doesn't show through.
    expect(await footer.evaluate((node) => getComputedStyle(node).backgroundColor)).not.toBe(
      "rgba(0, 0, 0, 0)",
    )

    await dialog.evaluate((dialog) => dialog.scrollTo(0, 0))
    await expect(footer).toBeInViewport({ ratio: 1 })
  })
})

test.describe("a dialog with a form", () => {
  const open = async (page) => {
    await visit(page, "components/dialog")
    await page.getByRole("button", { name: "New project", exact: true }).click()
    const dialog = page.getByRole("dialog", { name: "Create project" })
    await expect(dialog).toBeVisible()
    return dialog
  }

  for (const width of [1440, 390]) {
    test.describe(`at ${width}px`, () => {
      test.use({ viewport: { width, height: 900 } })

      test(`Dialog opens natively at ${width}px`, async ({ page }) => {
        const dialog = await open(page)
        expect(await dialog.evaluate((node) => node.matches(":modal"))).toBe(true)
      })

      test(`Dialog has responsive sheet behavior at ${width}px`, async ({ page }) => {
        const dialog = await open(page)
        await expect(dialog).toHaveAttribute("data-controller", "lc-sheet")
      })

      test(`Native dialog form closes at ${width}px`, async ({ page }) => {
        const dialog = await open(page)
        await dialog.getByRole("textbox", { name: "Project name" }).fill("A project")
        await dialog.getByRole("button", { name: "Create project", exact: true }).click()
        await expect(dialog).toBeHidden()
      })
    })
  }
})

test.describe("registerDialog", () => {
  // A padded <dialog> and an opener button on the page, with window.stage holding them, the
  // helper, and a close callback that counts its calls and refuses while stage.keepOpen is true.
  const stage = (page) =>
    page.evaluate(async () => {
      const { registerDialog } = await import("lostcoords/ui/helpers/dialog")
      const opener = document.createElement("button")
      const dialog = document.createElement("dialog")
      dialog.style.padding = "40px"
      dialog.innerHTML = "<p>Body</p>"
      document.body.append(opener, dialog)
      const stage = {
        registerDialog,
        opener,
        dialog,
        keepOpen: true,
        closes: 0,
        restored: 0,
        close() {
          stage.closes++
          if (stage.keepOpen) return false
          dialog.close()
        },
        restoreFocus: () => stage.restored++,
        pressEscape: () =>
          document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
        // A click on the dialog element itself, at an offset from one of its corners.
        click(corner, offset) {
          const box = dialog.getBoundingClientRect()
          const [x, y] = corner === "start" ? [box.left, box.top] : [box.right, box.bottom]
          const at = { bubbles: true, clientX: x + offset, clientY: y + offset }
          dialog.dispatchEvent(new PointerEvent("pointerdown", at))
          dialog.dispatchEvent(new MouseEvent("click", at))
        },
        closed: () =>
          new Promise((resolve) => dialog.addEventListener("close", resolve, { once: true })),
      }
      window.stage = stage
    })
  // Shows the dialog and registers it with the counting close.
  const register = (page, options = {}) =>
    page.evaluate((options) => {
      const { stage } = window
      stage.dialog.showModal()
      stage.unregister = stage.registerDialog(stage.dialog, {
        close: stage.close,
        restoreFocus: stage.restoreFocus,
        ...options,
      })
    }, options)

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/dialog")
    await stage(page)
  })

  test("Registering an open dialog a second time returns its first registration", async ({
    page,
  }) => {
    await register(page)
    const same = await page.evaluate(
      () => window.stage.registerDialog(window.stage.dialog) === window.stage.unregister,
    )
    expect(same).toBe(true)
  })

  test.describe("a close that returns false", () => {
    const refused = async (page) => {
      await register(page, { priority: 25, lockScroll: false })
      return page.evaluate(() => {
        const { stage } = window
        stage.pressEscape()
        return { closes: stage.closes, open: stage.dialog.open, restored: stage.restored }
      })
    }

    test("Escape calls the registered close once", async ({ page }) => {
      expect((await refused(page)).closes).toBe(1)
    })

    test("A close that returns false keeps the dialog open", async ({ page }) => {
      expect((await refused(page)).open).toBe(true)
    })

    test("A refused close does not restore focus", async ({ page }) => {
      expect((await refused(page)).restored).toBe(0)
    })
  })

  test("A registered dialog locks the page's scroll, and unlocks it when it closes", async ({
    page,
  }) => {
    await register(page)
    const locked = () =>
      page.evaluate(() => document.documentElement.hasAttribute("data-lc-scroll-lock"))
    expect(await locked()).toBe(true)
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY)).toBe(
      "hidden",
    )
    await page.evaluate(() => window.stage.dialog.close())
    await expect.poll(locked).toBe(false)
  })

  // OVERLAYS-2: a stream or a morph can remove an open dialog with no close event.
  test("A dialog removed while open leaves the stack and unlocks the page", async ({ page }) => {
    await register(page)
    await page.evaluate(() => window.stage.dialog.remove())
    await expect
      .poll(() => page.evaluate(() => document.documentElement.hasAttribute("data-lc-scroll-lock")))
      .toBe(false)
  })

  // wariwari #32: Cancel on the discard question closes it, and its close event comes a task later.
  // An Escape pressed before then goes to the dialog under it, not to the one that has closed.
  test("Escape right after the top dialog's close() goes to the dialog under it", async ({
    page,
  }) => {
    await register(page)
    const result = await page.evaluate(() => {
      const { stage } = window
      const top = document.createElement("dialog")
      document.body.append(top)
      top.showModal()
      stage.registerDialog(top)
      top.close()
      stage.pressEscape()
      return { closes: stage.closes, topOpen: top.open }
    })
    expect(result).toEqual({ closes: 1, topOpen: false })
  })

  // OVERLAYS-3: text selected by dragging out of the dialog ends with a click on the backdrop.
  test("A press inside the dialog released on the backdrop does not close it", async ({ page }) => {
    await register(page)
    const closes = await page.evaluate(() => {
      const { stage } = window
      stage.dialog
        .querySelector("p")
        .dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))
      const box = stage.dialog.getBoundingClientRect()
      stage.dialog.dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
          clientX: box.right + 10,
          clientY: box.bottom + 10,
        }),
      )
      return stage.closes
    })
    expect(closes).toBe(0)
  })

  test("A click on the dialog's own padding does not ask it to close", async ({ page }) => {
    await register(page)
    const closes = await page.evaluate(() => {
      window.stage.click("start", 5)
      return window.stage.closes
    })
    expect(closes).toBe(0)
  })

  test.describe("a click on the backdrop", () => {
    const backdropClick = async (page) => {
      await register(page)
      return page.evaluate(async () => {
        const { stage } = window
        stage.keepOpen = false
        const closed = stage.closed()
        stage.click("end", 10)
        const result = { closes: stage.closes, open: stage.dialog.open }
        await closed
        return result
      })
    }

    test("A click on the backdrop calls the registered close", async ({ page }) => {
      expect((await backdropClick(page)).closes).toBe(1)
    })

    test("A click on the backdrop closes the dialog", async ({ page }) => {
      expect((await backdropClick(page)).open).toBe(false)
    })
  })

  test.describe("a dialog shown again after it closed", () => {
    const reopened = async (page) => {
      await register(page)
      return page.evaluate(async () => {
        const { stage } = window
        stage.keepOpen = false
        const firstClose = stage.closed()
        stage.dialog.close()
        await firstClose

        stage.dialog.showModal()
        const again = stage.registerDialog(stage.dialog, {
          close: stage.close,
          restoreFocus: stage.restoreFocus,
        })
        const secondClose = stage.closed()
        stage.pressEscape()
        const result = {
          registeredAgain: again !== stage.unregister,
          closes: stage.closes,
          open: stage.dialog.open,
          restored: stage.restored,
        }
        await secondClose
        return result
      })
    }

    test("A dialog that closed and is shown again gets a new registration", async ({ page }) => {
      expect((await reopened(page)).registeredAgain).toBe(true)
    })

    test("Escape closes a reopened dialog through its new registration", async ({ page }) => {
      const result = await reopened(page)
      expect([result.closes, result.open]).toEqual([1, false])
    })

    test("A close that goes through restores focus once", async ({ page }) => {
      expect((await reopened(page)).restored).toBe(1)
    })
  })

  // Back restores a snapshot of the page taken while the dialog was open and locking scroll.
  test.describe("a Turbo snapshot taken while the dialog was open", () => {
    const restoredSnapshot = (page) =>
      page.evaluate(() => {
        const { stage } = window
        stage.dialog.showModal()
        stage.registerDialog(stage.dialog)
        const marked = "lcDialog" in stage.dialog.dataset
        const snapshot = document.body.cloneNode(true)
        const taken = { open: snapshot.querySelector("dialog[data-lc-dialog]").open }
        document.dispatchEvent(
          new CustomEvent("turbo:before-render", { detail: { newBody: snapshot } }),
        )
        const restored = [...snapshot.querySelectorAll("dialog")].find(
          (dialog) => dialog.textContent === "Body",
        )
        return {
          marked,
          taken,
          snapshot: {
            open: restored.open,
            marked: "lcDialog" in restored.dataset,
            position: snapshot.style.position,
          },
          live: {
            open: stage.dialog.open,
            locked: document.documentElement.hasAttribute("data-lc-scroll-lock"),
          },
        }
      })

    test("A registered dialog carries a mark, so a snapshot of the page takes it along", async ({
      page,
    }) => {
      const result = await restoredSnapshot(page)
      expect([result.marked, result.taken]).toEqual([true, { open: true }])
    })

    test("A restored snapshot brings its dialog back closed", async ({ page }) => {
      expect((await restoredSnapshot(page)).snapshot.open).toBe(false)
    })

    test("A restored snapshot's dialog loses its registration mark", async ({ page }) => {
      expect((await restoredSnapshot(page)).snapshot.marked).toBe(false)
    })

    test("A restored snapshot is not left pinned by the scroll lock", async ({ page }) => {
      const { snapshot } = await restoredSnapshot(page)
      expect(snapshot.position).toBe("")
    })

    test("Cleaning a snapshot leaves the live dialog open and the live page locked", async ({
      page,
    }) => {
      expect((await restoredSnapshot(page)).live).toEqual({ open: true, locked: true })
    })
  })

  test("Unregistering a dialog removes its mark", async ({ page }) => {
    const marks = await page.evaluate(() => {
      const { stage } = window
      stage.dialog.showModal()
      const unregister = stage.registerDialog(stage.dialog)
      const before = "lcDialog" in stage.dialog.dataset
      unregister()
      stage.dialog.close()
      return [before, "lcDialog" in stage.dialog.dataset]
    })
    expect(marks).toEqual([true, false])
  })

  // A caller that removes its dialog as it closes unregisters before the close event fires.
  // Safari doesn't focus a button on click, so nothing has focus when the dialog opens.
  test("A dialog removed as it closes returns focus to the control that was pressed", async ({
    page,
  }) => {
    const focused = await page.evaluate(() => {
      const { stage } = window
      document.activeElement?.blur()
      stage.opener.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))
      stage.dialog.showModal()
      const unregister = stage.registerDialog(stage.dialog)
      stage.dialog.close()
      stage.dialog.remove()
      unregister()
      return document.activeElement === stage.opener
    })
    expect(focused).toBe(true)
  })
})

test.describe("dialogs", () => {
  const isOpen = (dialog) => dialog.evaluate((element) => element.open)
  const opened = (dialog) => expect.poll(() => isOpen(dialog)).toBe(true)
  const closed = (dialog) => expect.poll(() => isOpen(dialog)).toBe(false)

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/dialog")
  })

  test.describe("a large dialog with header actions", () => {
    const members = (page) => page.locator("dialog[id$='-members']")
    const trigger = (page) => page.locator("[data-lc-dialog-open$='-members']").first()
    const openMembers = async (page) => {
      await trigger(page).click()
      await opened(members(page))
      return members(page)
    }

    test("size: :lg opens a 40rem dialog on desktop", async ({ page }) => {
      const dialog = await openMembers(page)
      await expect.poll(() => dialog.evaluate((element) => element.offsetWidth)).toBe(640)
    })

    test("the dialog body scrolls under a fixed header on desktop", async ({ page }) => {
      const dialog = await openMembers(page)
      await expect(dialog.locator("[data-slot=dialog-body]")).toHaveCSS("overflow-y", "auto")
    })

    test("the dialog takes focus on open rather than its close button", async ({ page }) => {
      await expect(await openMembers(page)).toBeFocused()
    })

    test("a dialog without a built-in trigger closes through the caller's controller", async ({
      page,
    }) => {
      const dialog = await openMembers(page)
      await dialog.locator("[data-slot=dialog-dismiss]").click()
      await closed(dialog)
    })

    test("a dialog opened from the keyboard takes focus without drawing the focus halo around itself", async ({
      page,
    }) => {
      await trigger(page).focus()
      await page.keyboard.press("Enter")
      const dialog = members(page)
      await opened(dialog)
      await expect(dialog).toBeFocused()
      await expect(dialog).toHaveCSS("outline-style", "none")
    })
  })

  test("a custom trigger opens the dialog, and size: :md widens a context dialog to 32rem", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Invite with your own trigger" }).click()
    const invite = page.locator("dialog[id$='-invite']")
    await opened(invite)
    await expect.poll(() => invite.evaluate((element) => element.offsetWidth)).toBe(512)
  })

  test.describe("the confirm", () => {
    const sheet = (page) => page.locator("#lc-confirm")
    // The accept buttons the confirm shows, as "variant:label".
    const accepts = (page) =>
      sheet(page)
        .locator("[data-slot=confirm-dialog-accept]")
        .evaluateAll((buttons) =>
          buttons
            .filter((button) => !button.hidden)
            .map(
              (button) =>
                `${button.matches(".lc-button--destructive") ? "destructive" : "primary"}:${button.textContent.trim()}`,
            ),
        )
    const description = (page) => sheet(page).locator("[data-slot=confirm-dialog-description]")
    // What the demo form recorded once its confirm was answered.
    const answer = (page, form) =>
      page.locator(form).evaluate((element) => element.dataset.confirmed ?? null)

    test.describe("for a destructive submit button", () => {
      const form =
        "form:has(button.lc-button--destructive)[data-turbo-confirm]:not([data-turbo-confirm-phrase])"

      test.beforeEach(async ({ page }) => {
        const button = page.getByRole("button", { name: "Delete project", exact: true })
        await button.scrollIntoViewIfNeeded()
        await button.click()
        await opened(sheet(page))
      })

      test("the sheet shows the Turbo confirm message", async ({ page }) => {
        await expect(sheet(page).locator("[data-slot=confirm-dialog-message]")).toHaveText(
          "Delete this project?",
        )
      })

      test("data-turbo-confirm-description adds a line under the message", async ({ page }) => {
        await expect(description(page)).toBeVisible()
        await expect(description(page)).toHaveText("Its pages and files are deleted for everyone.")
      })

      test("a destructive submitter gets the destructive accept button", async ({ page }) => {
        const variants = (await accepts(page)).map((accept) => accept.split(":")[0])
        expect(variants).toEqual(["destructive"])
      })

      test("a short submitter label relabels the accept button", async ({ page }) => {
        const labels = (await accepts(page)).map((accept) => accept.split(":")[1])
        expect(labels[0]).toBe("Delete project")
      })

      test("the sheet takes focus rather than its Cancel button", async ({ page }) => {
        await expect(sheet(page)).toBeFocused()
      })

      test("the confirm dialog has no ✕ on desktop, where Cancel is beside the accept button", async ({
        page,
      }) => {
        await expect(sheet(page).locator("[data-slot=confirm-dialog-dismiss]")).toBeHidden()
      })

      test("Escape declines the confirmation", async ({ page }) => {
        await page.keyboard.press("Escape")
        await closed(sheet(page))
        await expect.poll(() => answer(page, form)).toBe("false")
      })
    })

    test.describe("with an accept label", () => {
      const form = "form[data-turbo-confirm='Archive this project?']"

      test.beforeEach(async ({ page }) => {
        await page.getByRole("button", { name: "Archive", exact: true }).click()
        await opened(sheet(page))
      })

      test("data-turbo-confirm-accept labels the primary accept button", async ({ page }) => {
        expect(await accepts(page)).toEqual(["primary:Archive project"])
      })

      test("a confirm without a description hides the line", async ({ page }) => {
        await expect(description(page)).toHaveJSProperty("hidden", true)
      })

      test("the accept button confirms", async ({ page }) => {
        await sheet(page).locator("[data-slot=confirm-dialog-accept]:not([hidden])").click()
        await expect.poll(() => answer(page, form)).toBe("true")
      })

      test("the sheet closes after answering", async ({ page }) => {
        await sheet(page).locator("[data-slot=confirm-dialog-accept]:not([hidden])").click()
        await expect.poll(() => answer(page, form)).toBe("true")
        await closed(sheet(page))
      })
    })

    test.describe("raised from a menu", () => {
      test.beforeEach(async ({ page }) => {
        const membership = page.getByRole("button", { name: "Membership", exact: true })
        await membership.scrollIntoViewIfNeeded()
        await membership.click()
        await page.getByRole("menuitem", { name: "Leave project" }).click({ scroll: "none" })
        await opened(sheet(page))
      })

      test("a confirm raised from a menu opens beside the menu on desktop", async ({ page }) => {
        await expect(sheet(page)).toHaveAttribute("data-anchored")
      })

      test("a destructive menu option gets the destructive accept button", async ({ page }) => {
        expect(await accepts(page)).toEqual(["destructive:Leave"])
      })

      test("the anchored sheet closes on Escape", async ({ page }) => {
        await page.keyboard.press("Escape")
        await closed(sheet(page))
      })
    })
  })
})

test.describe("the scroll lock", () => {
  // The body's width and top edge, and the page's scroll position, before the lock, while it is
  // held and after it is released.
  const lockAndRelease = (page, scrollTo = 0) =>
    page.evaluate(async (scrollTo) => {
      const { holdScroll } = await import("lostcoords/ui/helpers/dismiss_stack")
      window.scrollTo({ top: scrollTo, behavior: "instant" })
      const measure = () => {
        const rect = document.body.getBoundingClientRect()
        return { width: rect.width, top: rect.top, scrollY: window.scrollY }
      }
      const before = measure()
      const release = holdScroll()
      let locked
      let held
      try {
        locked = measure()
        held = document.documentElement.hasAttribute("data-lc-scroll-lock")
      } finally {
        release()
      }
      return { before, locked, held, restored: measure() }
    }, scrollTo)

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/dialog")
  })

  test("Scroll lock preserves the page width and position through locking and unlocking", async ({
    page,
  }) => {
    const { before, locked, restored } = await lockAndRelease(page)
    const box = ({ width, top }) => ({ width, top })
    expect(box(locked), JSON.stringify({ before, locked })).toEqual(box(before))
    expect(box(restored), JSON.stringify({ before, restored })).toEqual(box(before))
  })

  test.describe("on a page scrolled down", () => {
    const scrolled = async (page) => {
      const result = await lockAndRelease(page, 600)
      expect(result.before.scrollY, "the page scrolled before the lock").toBe(600)
      expect(result.held, "the lock was held").toBe(true)
      return result
    }

    test("Locking keeps the body at the width it had", async ({ page }) => {
      const { before, locked } = await scrolled(page)
      expect(locked.width, JSON.stringify({ before, locked })).toBe(before.width)
    })

    test("Locking keeps the scrolled page where it was on screen", async ({ page }) => {
      const { before, locked } = await scrolled(page)
      expect(locked.top, JSON.stringify({ before, locked })).toBe(before.top)
    })

    test("Unlocking gives the body back the width it had", async ({ page }) => {
      const { before, restored } = await scrolled(page)
      expect(restored.width, JSON.stringify({ before, restored })).toBe(before.width)
    })

    test("Unlocking puts the page back where it was on screen", async ({ page }) => {
      const { before, restored } = await scrolled(page)
      expect(restored.top, JSON.stringify({ before, restored })).toBe(before.top)
    })

    test("Unlocking returns the page to its scroll position", async ({ page }) => {
      const { before, restored } = await scrolled(page)
      expect(restored.scrollY).toBe(before.scrollY)
    })
  })
})

test.describe("dialogs as phone sheets", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/dialog")
  })

  test.describe("a dialog sheet's title bar", () => {
    // Where the close button, the title and the title bar sit in the open sheet.
    const titleBar = async (page) => {
      const sheet = page.locator('dialog[data-lc-sheet-detents="medium large"]')
      const trigger = page.locator(`[data-lc-dialog-open="${await sheet.getAttribute("id")}"]`)
      await trigger.evaluate((element) => element.scrollIntoView())
      await trigger.click()
      await expect.poll(() => sheet.evaluate((dialog) => dialog.open)).toBe(true)
      await settled(page)
      return sheet.evaluate((dialog) => {
        const rect = dialog.getBoundingClientRect()
        // A sheet paints over the scrollbar gutter, but its controls stay in the usable viewport.
        const viewport = document.documentElement.getBoundingClientRect()
        const header = dialog.querySelector("[data-slot=dialog-header]").getBoundingClientRect()
        const close = dialog.querySelector("[data-slot=dialog-dismiss]").getBoundingClientRect()
        const title = dialog.querySelector("[data-slot=dialog-title]").getBoundingClientRect()
        return {
          closeLeft: close.left - rect.left,
          closeSize: close.width,
          titleOffCentre: Math.abs((title.left + title.right - viewport.left - viewport.right) / 2),
          headerTop: header.top - rect.top,
        }
      })
    }

    test("a dialog sheet has a 44px close button at its start", async ({ page }) => {
      const { closeLeft, closeSize } = await titleBar(page)
      expect(closeLeft).toBeLessThan(20)
      expect(closeSize).toBe(44)
    })

    test("a dialog sheet centres its title", async ({ page }) => {
      expect((await titleBar(page)).titleOffCentre).toBeLessThan(1)
    })

    test("a dialog sheet's title bar sits at its top edge", async ({ page }) => {
      expect((await titleBar(page)).headerTop).toBeLessThan(2)
    })
  })

  // The confirm sheet has the ✕ every phone sheet closes from, and it cancels.
  test.describe("the confirm sheet", () => {
    const sheet = (page) => page.locator("#lc-confirm")
    const isOpen = (page) => sheet(page).evaluate((dialog) => dialog.open)
    const openConfirm = async (page) => {
      const button = page.getByRole("button", { name: "Delete project", exact: true })
      await button.scrollIntoViewIfNeeded()
      await button.click()
      await expect.poll(() => isOpen(page)).toBe(true)
      await settled(page)
    }
    const dismissBox = async (page) => {
      await openConfirm(page)
      return sheet(page).evaluate((dialog) => {
        const rect = dialog.getBoundingClientRect()
        const viewport = document.documentElement.getBoundingClientRect()
        const close = dialog
          .querySelector("[data-slot=confirm-dialog-dismiss]")
          .getBoundingClientRect()
        const message = dialog
          .querySelector("[data-slot=confirm-dialog-message]")
          .getBoundingClientRect()
        return {
          left: close.left - rect.left,
          top: close.top - rect.top,
          size: close.width,
          clearOfMessage: close.right <= message.left,
          offCentre: Math.abs((message.left + message.right - viewport.left - viewport.right) / 2),
        }
      })
    }

    test("the confirm sheet has the 44px ✕ at its top start", async ({ page }) => {
      const { size, left, top } = await dismissBox(page)
      expect(size).toBe(44)
      expect(left).toBeLessThan(16)
      expect(top).toBeLessThan(16)
    })

    test("the confirm message is centred, clear of the ✕", async ({ page }) => {
      const { clearOfMessage, offCentre } = await dismissBox(page)
      expect(clearOfMessage).toBe(true)
      expect(offCentre).toBeLessThan(1)
    })

    test("the confirm sheet's ✕ declines, as Cancel does", async ({ page }) => {
      await openConfirm(page)
      await sheet(page).locator("[data-slot=confirm-dialog-dismiss]").click()
      await expect.poll(() => isOpen(page)).toBe(false)
      await expect
        .poll(() =>
          page
            .locator(
              "form:has(button.lc-button--destructive)[data-turbo-confirm]:not([data-turbo-confirm-phrase])",
            )
            .evaluate((form) => form.dataset.confirmed ?? null),
        )
        .toBe("false")
    })
  })
})

// data-lc-dialog-open="<id>" opens a dialog from any element, as popovertarget opens a popover.
test.describe("a dialog opened by id", () => {
  const rename = (page) => page.locator("dialog[id$='-rename']")

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/dialog")
  })

  test("A button names the dialog and opens it; focus goes back to the button when it closes", async ({
    page,
  }) => {
    const button = page.getByRole("button", { name: "Rename from a button" })
    await button.click()
    await expect.poll(() => rename(page).evaluate((dialog) => dialog.open)).toBe(true)
    await page.keyboard.press("Escape")
    await expect.poll(() => rename(page).evaluate((dialog) => dialog.open)).toBe(false)
    await expect(button).toBeFocused()
  })

  test("A menu option opens it beside the dialog's own trigger, as the menu has closed", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Note actions" }).click()
    await page.getByRole("menuitem", { name: "Rename" }).click({ scroll: "none" })
    await expect.poll(() => rename(page).evaluate((dialog) => dialog.open)).toBe(true)
    await expect(page.getByRole("menuitem", { name: "Rename" })).toBeHidden()
    const [dialog, trigger] = await Promise.all([
      rename(page).boundingBox(),
      page.getByRole("button", { name: "Rename", exact: true }).boundingBox(),
    ])
    expect(Math.abs(dialog.x + dialog.width - (trigger.x + trigger.width))).toBeLessThan(2)
  })

  test("anchored: true opens it beside the control pressed, over a clear backdrop", async ({
    page,
  }) => {
    const button = page.getByRole("button", { name: "Rename from a button" })
    await button.click()
    await expect.poll(() => rename(page).evaluate((dialog) => dialog.open)).toBe(true)
    const [dialog, opener, backdrop] = await Promise.all([
      rename(page).boundingBox(),
      button.boundingBox(),
      rename(page).evaluate((element) => {
        for (const animation of element.getAnimations({ subtree: true })) animation.finish()
        return getComputedStyle(element, "::backdrop").backgroundColor
      }),
    ])
    expect(Math.abs(dialog.x + dialog.width - (opener.x + opener.width))).toBeLessThan(2)
    expect(backdrop).toBe("rgba(0, 0, 0, 0)")
  })

  test("An aria-disabled opener opens nothing", async ({ page }) => {
    const button = page.getByRole("button", { name: "Rename from a button" })
    await button.evaluate((element) => element.setAttribute("aria-disabled", "true"))
    await button.click({ force: true })
    expect(await rename(page).evaluate((dialog) => dialog.open)).toBe(false)
  })
})

test.describe("a dialog's frame", () => {
  test("is drawn outside the box, so the content is exactly the dialog's width", async ({
    page,
  }) => {
    await visit(page, "components/dialog")
    await page.locator("[data-lc-dialog-open$='-members']").first().click()
    const dialog = page.locator("dialog[id$='-members']")
    await expect.poll(() => dialog.evaluate((element) => element.clientWidth)).toBe(640)
  })
})

// A context dialog opened low on the screen is held by its bottom edge, so content that arrives
// after it opens grows it upward instead of off the screen.
test.describe("a context dialog low on the screen", () => {
  test.use({ viewport: { width: 1280, height: 600 } })

  test("keeps its bottom by the opener as it grows", async ({ page }) => {
    await visit(page, "components/dialog")
    const trigger = page.getByRole("button", { name: "Open compact dialog" })
    await trigger.evaluate((element) => {
      document.documentElement.style.scrollBehavior = "auto"
      window.scrollBy(0, element.getBoundingClientRect().top - 520)
    })
    await trigger.click()
    const dialog = page.locator("dialog[id$='-context']")
    await expect.poll(() => dialog.evaluate((element) => element.open)).toBe(true)
    // To a pixel, not to the same rounded number: an edge on a half pixel rounds either way.
    const bottom = () =>
      dialog.evaluate((element) => {
        for (const animation of element.getAnimations({ subtree: true })) animation.finish()
        return element.getBoundingClientRect().bottom
      })
    const before = await bottom()
    await dialog.evaluate((element) =>
      element
        .querySelector("p")
        .insertAdjacentHTML("afterend", "<p style='block-size: 120px'>More</p>"),
    )
    expect(Math.abs((await bottom()) - before)).toBeLessThan(1)
    expect(before).toBeGreaterThan(500)
  })
})
