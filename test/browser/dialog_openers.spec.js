import { expect, test, visit } from "./support.js"

// Every dialog the kit renders opens one way: an element with data-lc-dialog-open="<its id>",
// wherever it is on the page, and closes from an element in it with data-lc-dialog-close. One
// listener on the document serves them all (helpers/dialog); no host or controller of the page's own.

const isOpen = (dialog) => dialog.evaluate((element) => element.open)
const opened = (dialog) => expect.poll(() => isOpen(dialog)).toBe(true)
const closed = (dialog) => expect.poll(() => isOpen(dialog)).toBe(false)

// A button of the page's own at the end of the body, far from the dialog it opens.
const openerElsewhere = async (page, id) => {
  await page.evaluate((id) => {
    const button = document.createElement("button")
    button.type = "button"
    button.textContent = "Open from elsewhere"
    button.dataset.lcDialogOpen = id
    document.body.append(button)
  }, id)
  return page.getByRole("button", { name: "Open from elsewhere" })
}

// What Back sends on Android: a close watcher's cancel at the top dialog.
const back = (dialog) =>
  dialog.evaluate((element) => element.dispatchEvent(new Event("cancel", { cancelable: true })))

test.describe("on the dialog page", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/dialog")
  })

  test("reopening during a review exit restores the details @LCUI-206-reopen", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    const opener = page.getByRole("button", { name: "Invite a reviewer" })
    await opener.click()
    const dialog = page.getByRole("dialog", { name: "Invite Mina Chen" })
    const review = dialog.getByRole("button", { name: "Review" })
    await review.click()
    await expect(dialog.getByRole("heading", { name: "Send this invitation?" })).toBeFocused()
    await expect(dialog.getByText("Field notes · Viewer access")).toBeInViewport()
    await expect(dialog.getByText("Mina can read the project and its files.")).toBeInViewport()
    await expect(dialog.getByRole("button", { name: "Send invitation" })).toBeInViewport()

    // Native close queues its event. A sheet can also reopen while its exit is playing.
    await dialog.evaluate(async (element) => {
      const { openDialog } = await import("lostcoords/ui/helpers/dialog")
      element.close()
      openDialog(element)
    })
    await expect(review).toBeVisible()
    await expect(dialog.getByRole("button", { name: "Send invitation" })).toBeHidden()
    await page.keyboard.press("Escape")
    await expect(opener).toBeFocused()
  })

  test("a double click on Review cannot send the invitation @LCUI-206-double", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole("button", { name: "Invite a reviewer" }).click()
    const dialog = page.getByRole("dialog", { name: "Invite Mina Chen" })
    const review = dialog.getByRole("button", { name: "Review" })
    const send = dialog.getByRole("button", { name: "Send invitation" })
    await review.dblclick()
    await expect(dialog).toHaveJSProperty("open", true)
    await expect(dialog.getByRole("heading", { name: "Send this invitation?" })).toBeFocused()
    await send.click()
    await expect(dialog).toBeHidden()
  })

  test("only a pointer animates the new review heading, with motion enabled", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" })
    await page.getByRole("button", { name: "Invite a reviewer" }).click()
    const dialog = page.getByRole("dialog", { name: "Invite Mina Chen" })
    const review = dialog.getByRole("button", { name: "Review" })
    const prompt = dialog.getByRole("heading", { name: "Send this invitation?" })
    const durations = () =>
      prompt.evaluate((node) => node.getAnimations().map((a) => a.effect.getTiming().duration))
    // Hold the entrance long enough to interrupt it. Focus should already be on the prompt.
    await dialog.evaluate((node) => node.style.setProperty("--lc-duration-enter-sm", "10s"))
    await review.click()
    await expect(prompt).toBeFocused()
    expect(await durations()).toEqual([10000])
    await page.keyboard.press("Escape")
    await review.press("Enter")
    expect(await durations()).toEqual([])
    await page.keyboard.press("Escape")
    await page.emulateMedia({ reducedMotion: "reduce" })
    await review.click()
    expect(await durations()).toEqual([])
  })

  test("no dialog sits in a host with a controller", async ({ page }) => {
    await expect(page.locator("[data-controller~='lc-dialog'], .lc-dialog-host")).toHaveCount(0)
    await expect(page.locator("[data-slot=dialog-trigger]").first()).toHaveAttribute(
      "data-lc-dialog-open",
      /\w/,
    )
  })

  test("a dialog with trigger: false opens from a button elsewhere; its ✕ closes it and focus goes back", async ({
    page,
  }) => {
    const dialog = page.locator("dialog[id$='-members']")
    const opener = await openerElsewhere(page, await dialog.getAttribute("id"))
    await opener.click()
    await opened(dialog)
    await expect(dialog).toBeFocused()
    await dialog.locator("[data-slot=dialog-dismiss]").click()
    await closed(dialog)
    await expect(opener).toBeFocused()
  })

  test("a dialog's own trigger and a second opener open the same dialog; Escape and Back close it", async ({
    page,
  }) => {
    const dialog = page.locator("dialog[id$='-members']")
    const trigger = page.getByRole("button", { name: "Show members" })
    await expect(trigger).toHaveAttribute("aria-controls", await dialog.getAttribute("id"))
    await trigger.click()
    await opened(dialog)
    await page.keyboard.press("Escape")
    await closed(dialog)
    await expect(trigger).toBeFocused()

    const opener = await openerElsewhere(page, await dialog.getAttribute("id"))
    await opener.click()
    await opened(dialog)
    await back(dialog)
    await closed(dialog)
    await expect(opener).toBeFocused()
  })

  test("an lc_sheet opens from its button and from elsewhere, and its own Done and its sheet.close ✕ close it", async ({
    page,
  }) => {
    const button = page.getByRole("button", { name: "Filters", exact: true })
    const sheet = page.locator(`dialog#${await button.getAttribute("data-lc-dialog-open")}`)
    await expect(sheet).toHaveClass(/lc-sheet/)
    await button.click()
    await opened(sheet)
    await sheet.getByRole("button", { name: "Done" }).click()
    await closed(sheet)
    await expect(button).toBeFocused()

    await button.click()
    await opened(sheet)
    await sheet.getByRole("button", { name: "Close filters" }).click()
    await closed(sheet)
    await expect(button).toBeFocused()

    const opener = await openerElsewhere(page, await sheet.getAttribute("id"))
    await opener.click()
    await opened(sheet)
    await page.keyboard.press("Escape")
    await closed(sheet)
    await expect(opener).toBeFocused()
  })

  test("a dialog's close asks first: the close it was registered with decides", async ({
    page,
  }) => {
    const dialog = page.locator("dialog[id$='-members']")
    await page.getByRole("button", { name: "Show members" }).click()
    await opened(dialog)
    await dialog.evaluate(async (element) => {
      const { registerDialog } = await import("lostcoords/ui/helpers/dialog")
      window.asked = 0
      registerDialog(element, {
        close: () => {
          window.asked++
          return false
        },
      })
    })
    await dialog.locator("[data-slot=dialog-dismiss]").click()
    expect(await page.evaluate(() => window.asked)).toBe(1)
    expect(await isOpen(dialog)).toBe(true)
  })

  test("an opener that names no dialog, or is aria-disabled, opens nothing", async ({ page }) => {
    const dialog = page.locator("dialog[id$='-members']")
    const opener = await openerElsewhere(page, "nowhere")
    await opener.click()
    expect(await page.evaluate(() => document.querySelector("dialog[open]"))).toBe(null)
    await opener.evaluate(
      (element, id) => {
        element.dataset.lcDialogOpen = id
        element.setAttribute("aria-disabled", "true")
      },
      await dialog.getAttribute("id"),
    )
    await opener.click({ force: true })
    expect(await isOpen(dialog)).toBe(false)
  })

  // A frame's answer brings a dialog and its opener in after the page loaded, or replaces the
  // dialog an opener outside it names: the opener finds whatever dialog has the id when pressed.
  test("a dialog a Turbo frame brings opens from inside the frame and from outside it", async ({
    page,
  }) => {
    const framed = (text) => `
      <button type="button" data-lc-dialog-open="fixture-framed">Open framed</button>
      <dialog id="fixture-framed" class="lc-sheet lc-dialog lc-dialog--sm" aria-label="Framed"
        data-controller="lc-sheet" data-lc-sheet-detents="fit">
        <p>${text}</p><button type="button" data-lc-dialog-close>Close framed</button>
      </dialog>`
    await page.evaluate(
      (html) =>
        document.body.insertAdjacentHTML(
          "beforeend",
          `<turbo-frame id="fixture-frame">${html}</turbo-frame>`,
        ),
      framed("First"),
    )
    const dialog = page.locator("#fixture-framed")
    const inside = page.getByRole("button", { name: "Open framed" })
    await inside.click()
    await opened(dialog)
    await dialog.getByRole("button", { name: "Close framed" }).click()
    await closed(dialog)
    await expect(inside).toBeFocused()

    const outside = await openerElsewhere(page, "fixture-framed")
    await page.evaluate((html) => {
      document.getElementById("fixture-frame").innerHTML = html
    }, framed("Second"))
    await outside.click()
    await opened(dialog)
    await expect(dialog.locator("p")).toHaveText("Second")
    await page.keyboard.press("Escape")
    await closed(dialog)
    await expect(outside).toBeFocused()
  })

  test("a Turbo frame in a dialog with data-lc-dialog-src loads as it opens, and again each time", async ({
    page,
  }) => {
    let loads = 0
    await page.route("**/fixture-dialog-src", (route) => {
      loads++
      route.fulfill({
        contentType: "text/html",
        body: `<html><body><turbo-frame id="fixture-src"><p>Load ${loads}</p></turbo-frame></body></html>`,
      })
    })
    const dialog = page.locator("dialog[id$='-members']")
    await dialog.evaluate((element) =>
      element
        .querySelector("[data-slot=dialog-body]")
        .insertAdjacentHTML(
          "beforeend",
          '<turbo-frame id="fixture-src" data-lc-dialog-src="/fixture-dialog-src"><p>Loading</p></turbo-frame>',
        ),
    )
    const trigger = page.getByRole("button", { name: "Show members" })
    await trigger.click()
    await opened(dialog)
    await expect(dialog.locator("#fixture-src p")).toHaveText("Load 1")
    await page.keyboard.press("Escape")
    await closed(dialog)
    await trigger.click()
    await opened(dialog)
    await expect(dialog.locator("#fixture-src p")).toHaveText("Load 2")
  })

  test("the dialog a modal frame loads closes from its ✕ and its Cancel, and leaves the frame", async ({
    page,
  }) => {
    const link = page.getByRole("link", { name: "Edit project" })
    const dialog = page.locator("dialog#project-edit")
    for (const close of ["[data-slot=dialog-dismiss]", "[data-slot=dialog-close]"]) {
      await link.click()
      await expect(dialog).toBeVisible()
      await dialog.locator(close).click()
      await expect(dialog).toHaveCount(0)
      await expect(link).toBeFocused()
    }
  })
})

test.describe("a picker panel", () => {
  test("opens from its button and from elsewhere, and Escape closes it with focus back", async ({
    page,
  }) => {
    await visit(page, "components/emoji")
    const button = page.getByRole("button", { name: "Choose a colour" })
    const panel = page.locator("dialog[aria-label=Colours]")
    await button.click()
    await expect(panel).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(panel).toBeHidden()
    await expect(button).toBeFocused()

    const opener = await openerElsewhere(page, await panel.getAttribute("id"))
    await opener.click()
    await expect(panel).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(panel).toBeHidden()
    await expect(opener).toBeFocused()
  })
})
