import { expect, ready, settled, test, visit } from "./support.js"

// Dialogs a Turbo frame or a stream delivers (lc_dialog open:, lc_modal_frame): what the three apps
// did by hand around them, each reproduced here on the docs page with a fixture.

const isOpen = (locator) => locator.evaluate((dialog) => dialog.open)

// Puts markup at the end of the body, as a frame's or a stream's answer would arrive.
const deliver = (page, html) =>
  page.evaluate((html) => document.body.insertAdjacentHTML("beforeend", html), html)

const sheet = (id, body = "<p>Body</p>", attributes = "") =>
  `<dialog id="${id}" class="lc-sheet lc-dialog lc-dialog--sm" aria-label="${id}" data-controller="lc-sheet" data-lc-sheet-open-value="true" ${attributes}>${body}</dialog>`

test.beforeEach(async ({ page }) => {
  await visit(page, "components/dialog")
})

test.describe("a dialog that arrives open", () => {
  // wariwari's "who are you?" dialog arrives open in the group's body frame, among the page's own
  // content, and a button opens it again later: closing it must not take it out of the page.
  test("among its frame's other content stays where it is when it closes", async ({ page }) => {
    await deliver(
      page,
      `<turbo-frame id="fixture-body"><p>Members</p>${sheet("fixture-who")}</turbo-frame>`,
    )
    const dialog = page.locator("#fixture-who")
    await expect.poll(() => isOpen(dialog)).toBe(true)
    await page.keyboard.press("Escape")
    await expect.poll(() => isOpen(dialog)).toBe(false)
    await expect(dialog).toHaveCount(1)
    await expect(page.locator("#fixture-body > p")).toHaveText("Members")
  })

  test("as all its frame holds leaves the frame when it closes", async ({ page }) => {
    await deliver(
      page,
      `<turbo-frame id="fixture-modal"><div class="contents">${sheet("fixture-alone")}</div></turbo-frame>`,
    )
    const dialog = page.locator("#fixture-alone")
    await expect.poll(() => isOpen(dialog)).toBe(true)
    await page.keyboard.press("Escape")
    await expect(dialog).toHaveCount(0)
  })

  // wariwari #28: the merge dialog is a context dialog a row's link loads into the modal frame.
  test("as a context dialog a link loaded into a frame opens beside that link", async ({
    page,
  }) => {
    await page.route("**/fixture-context", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<html><body><turbo-frame id="fixture-frame"><dialog id="fixture-context" class="lc-sheet lc-dialog lc-dialog--context" aria-label="Merge" data-controller="lc-sheet" data-lc-sheet-open-value="true" data-lc-dialog-context><p>Body</p></dialog></turbo-frame></body></html>`,
      }),
    )
    await deliver(
      page,
      `<a id="fixture-link" href="/fixture-context" data-turbo-frame="fixture-frame" style="position: fixed; top: 120px; left: 600px">Merge</a><turbo-frame id="fixture-frame"></turbo-frame>`,
    )
    await page.locator("#fixture-link").click()
    const dialog = page.locator("#fixture-context")
    await expect.poll(() => isOpen(dialog)).toBe(true)
    await expect(dialog).toHaveAttribute("data-anchored")
    const link = await page.locator("#fixture-link").boundingBox()
    await expect
      .poll(async () => {
        const box = await dialog.boundingBox()
        return Math.round(box.x + box.width - (link.x + link.width))
      })
      .toBe(0)
  })

  // shirabe's sources dialog is all its frame holds, and its own trigger opens it again.
  test("with keep_in_frame: stays in its frame when it closes", async ({ page }) => {
    await deliver(
      page,
      `<turbo-frame id="fixture-kept">${sheet("fixture-keep", "<p>Body</p>", 'data-lc-sheet-keep-in-frame-value="true"')}</turbo-frame>`,
    )
    const dialog = page.locator("#fixture-keep")
    await expect.poll(() => isOpen(dialog)).toBe(true)
    await page.keyboard.press("Escape")
    await expect.poll(() => isOpen(dialog)).toBe(false)
    await expect(dialog).toHaveCount(1)
  })
})

// sagyocafe's sign-in: each step's answer replaces the dialog in the frame with the next one, which
// opens from a button inside the step it replaced.
test.describe("a dialog that replaces the last step in its frame", () => {
  const stage = (page, { open }) =>
    page.evaluate(async (open) => {
      const { openDialog } = await import("lostcoords/ui/helpers/dialog")
      const opener = Object.assign(document.createElement("button"), {
        id: "fixture-opener",
        textContent: "Sign in",
      })
      const frame = Object.assign(document.createElement("turbo-frame"), { id: "fixture-steps" })
      const step = (n) =>
        open === "kit"
          ? `<dialog id="fixture-step-${n}" class="lc-sheet lc-dialog lc-dialog--sm" aria-label="Step ${n}" data-controller="lc-sheet" data-lc-sheet-open-value="true"><button type="button">Next</button></dialog>`
          : `<dialog id="fixture-step-${n}" aria-label="Step ${n}"><button type="button">Next</button></dialog>`
      // An app's controller opens each step as it connects, before the stack has seen the last
      // step leave.
      const show = (n) => {
        frame.innerHTML = step(n)
        if (open === "app") openDialog(frame.querySelector("dialog"))
      }
      opener.addEventListener("click", () => show(1))
      frame.addEventListener("click", (event) => {
        if (event.target.closest("button")) show(2)
      })
      document.body.append(opener, frame)
    }, open)

  for (const open of ["app", "kit"]) {
    test(`gives focus back to the first step's opener (${open} opens each step)`, async ({
      page,
    }) => {
      await stage(page, { open })
      await page.getByRole("button", { name: "Sign in" }).click()
      await expect.poll(() => isOpen(page.locator("#fixture-step-1"))).toBe(true)
      await page.locator("#fixture-step-1").getByRole("button", { name: "Next" }).click()
      await expect.poll(() => isOpen(page.locator("#fixture-step-2"))).toBe(true)
      await page.keyboard.press("Escape")
      await expect
        .poll(() => page.evaluate(() => document.activeElement?.id))
        .toBe("fixture-opener")
    })
  }
})

// wariwari's transaction form asks whether to discard its changes before it closes: its own close,
// registered as it connects, must be the one Escape, the backdrop and the ✕ ask.
test.describe("a form's own close registration", () => {
  const stage = async (page) => {
    await deliver(
      page,
      `<turbo-frame id="fixture-form">${sheet("fixture-editor", '<button type="button" data-lc-dialog-close>Close</button>')}</turbo-frame>`,
    )
    const dialog = page.locator("#fixture-editor")
    await expect.poll(() => isOpen(dialog)).toBe(true)
    await page.evaluate(async () => {
      const { registerDialog } = await import("lostcoords/ui/helpers/dialog")
      window.asked = 0
      registerDialog(document.getElementById("fixture-editor"), {
        close: () => {
          window.asked++
          return false
        },
      })
    })
    return dialog
  }

  test("wins over the kit's when the kit opened the dialog first", async ({ page }) => {
    const dialog = await stage(page)
    await page.keyboard.press("Escape")
    expect(await page.evaluate(() => window.asked)).toBe(1)
    expect(await isOpen(dialog)).toBe(true)
  })

  test("is what the dialog's ✕ asks", async ({ page }) => {
    const dialog = await stage(page)
    await dialog.getByRole("button", { name: "Close" }).click()
    expect(await page.evaluate(() => window.asked)).toBe(1)
    expect(await isOpen(dialog)).toBe(true)
  })
})

// The confirm dialog sits in a layout on every page; wariwari paid about 12 KB gzipped of dialog
// and sheet code on each, whether or not anything asked.
test.describe("lc_confirm_dialog", () => {
  test("loads its sheet code only once a confirm opens", async ({ page }) => {
    const connected = () =>
      page.evaluate(() =>
        Boolean(
          window.Stimulus.getControllerForElementAndIdentifier(
            document.getElementById("lc-confirm"),
            "lc-sheet",
          ),
        ),
      )
    expect(await connected()).toBe(false)
    await page.evaluate(async () => {
      const { ask } = await import("lostcoords/ui/helpers/confirm")
      window.answer = ask("Delete?")
    })
    await expect.poll(() => isOpen(page.locator("#lc-confirm"))).toBe(true)
    await ready(page)
    expect(await connected()).toBe(true)
  })
})

// The docs' modal frame example: lc_modal_frame on the page, a link into it, and the page it loads,
// whose "modal" frame holds lc_dialog open: true, page_url: the project page.
test.describe("lc_modal_frame", () => {
  const link = (page) => page.getByRole("link", { name: "Edit project" })
  const dialog = (page) => page.locator("dialog#project-edit")
  const frame = (page) => page.locator("turbo-frame#modal")
  const EDIT = /\/examples\/project\/edit(\.html)?$/

  const open = async (page) => {
    await link(page).click()
    await expect(dialog(page)).toBeVisible()
  }

  test("opens the dialog a link loads over the page, and leaves the address alone", async ({
    page,
  }) => {
    await open(page)
    expect(await dialog(page).evaluate((element) => element.matches(":modal"))).toBe(true)
    expect(new URL(page.url()).pathname).toBe("/components/dialog")
  })

  test("is empty again once its dialog has closed, so the link loads it again", async ({
    page,
  }) => {
    await open(page)
    await page.keyboard.press("Escape")
    await expect(dialog(page)).toHaveCount(0)
    await expect(frame(page)).not.toHaveAttribute("src")
    expect(await frame(page).evaluate((element) => element.childElementCount)).toBe(0)
    await open(page)
  })

  // The press starts the load, before the press ends; the frame takes that answer instead of
  // asking again. Turbo's hover prefetch is held off here, so the request can only be the press's.
  test("loads its link once, from the press", async ({ page }) => {
    const requests = []
    page.on("request", (request) => {
      if (EDIT.test(new URL(request.url()).pathname)) requests.push(request)
    })
    await page.evaluate(() =>
      document.addEventListener("turbo:before-prefetch", (event) => event.preventDefault()),
    )
    await link(page).scrollIntoViewIfNeeded()
    const box = await link(page).boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    const pressed = page.waitForRequest((request) => EDIT.test(new URL(request.url()).pathname))
    await page.mouse.down()
    const request = await pressed
    expect(await request.headerValue("turbo-frame")).toBe("modal")
    await page.mouse.up()
    await expect(dialog(page)).toBeVisible()
    expect(requests).toHaveLength(1)
  })

  test("keeps Turbo's hover prefetch off its links", async ({ page }) => {
    await page.evaluate(() => {
      addEventListener("turbo:before-prefetch", (event) => {
        window.hoverPrefetch = event.defaultPrevented ? "skipped" : "made"
      })
    })
    await link(page).hover()
    await expect.poll(() => page.evaluate(() => window.hoverPrefetch)).toBe("skipped")
  })

  // A save answers with a stream that empties the frame: the dialog plays its exit, closing while
  // it is still on the page, instead of being cut off with its backdrop in one frame.
  test("plays its dialog's exit before a stream empties it", async ({ page }) => {
    await open(page)
    await page.evaluate(() => {
      const dialog = document.getElementById("project-edit")
      // Ahead of the dialog's own listeners: one of them may empty the frame once the exit is over.
      addEventListener(
        "close",
        (event) => {
          if (event.target === dialog) window.closedOnPage = dialog.isConnected
        },
        true,
      )
      document.body.insertAdjacentHTML(
        "beforeend",
        '<turbo-stream action="update" target="modal"><template></template></turbo-stream>',
      )
    })
    await expect(dialog(page)).toHaveCount(0)
    expect(await page.evaluate(() => window.closedOnPage)).toBe(true)
  })

  // The refresh after a save morphs the page against the server's, whose frame is empty. close:
  // closes the dialog first, in the same task, so the morph lands as its exit starts however slow the
  // runner is.
  test.describe("through a morph against an empty frame", () => {
    const morph = (page, { close = false } = {}) =>
      page.evaluate((close) => {
        if (close) document.getElementById("project-edit").close()
        const frame = document.getElementById("modal")
        window.Turbo.morphElements(frame, frame.cloneNode(false))
        return document.getElementById("project-edit")?.isConnected ?? false
      }, close)

    test("keeps its open dialog open", async ({ page }) => {
      await open(page)
      expect(await morph(page)).toBe(true)
      expect(await dialog(page).evaluate((element) => element.matches(":modal"))).toBe(true)
    })

    // Shown first: a dialog closed before its entry has drawn has nothing to fade out, and leaves
    // at once.
    test("keeps its leaving dialog until it has left", async ({ page }) => {
      await open(page)
      await settled(page, "#project-edit")
      expect(await morph(page, { close: true })).toBe(true)
      await expect(dialog(page)).toHaveCount(0)
    })
  })
})

// A visit of the dialog's own address renders the page behind it with the frame filled in.
test.describe("a dialog with page_url: on a visit of its own", () => {
  test("gives the address bar and Turbo the page behind it", async ({ page }) => {
    await visit(page, "examples/project/edit")
    await expect(page.locator("dialog#project-edit")).toBeVisible()
    expect(new URL(page.url()).pathname).toBe("/examples/project")
    expect(await page.evaluate(() => window.Turbo.session.view.lastRenderedLocation.pathname)).toBe(
      "/examples/project",
    )
  })
})
