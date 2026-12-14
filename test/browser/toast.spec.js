import { expect, settled, test, visit } from "./support.js"

test.describe("a toast without a timeout", () => {
  test.use({ viewport: { width: 390, height: 900 } })

  test("A zero-timeout toast remains visible", async ({ page }) => {
    await visit(page, "components/toast")
    await expect(
      page.locator("[data-slot=toast]").filter({ hasText: "Project saved." }),
    ).toHaveCount(1)
  })
})

// Toasts open in the top layer, above a modal dialog opened before them. The modal makes the page
// outside it inert, which hides the toast from hit testing, so the paint check reads the pixel.
test.describe("toast layer", () => {
  const region = (page) => page.locator("#example-1-toasts")
  const regionState = (page) =>
    page.evaluate(() => {
      const region = document.getElementById("example-1-toasts")
      return {
        open: Boolean(region?.matches(":popover-open")),
        insideModal: Boolean(region?.closest("dialog")),
        toasts: region?.querySelectorAll('[data-slot="toast"]').length ?? 0,
      }
    })
  // A blue modal over the whole page, then a toast shown from behind it, at rest. The demo's toast
  // leaves by itself after four seconds, so the template is made persistent first.
  const toastOverModal = async (page) => {
    await page.evaluate(() => {
      const template = document.getElementById("example-1-toast")
      template.content.firstElementChild.dataset.lcToastTimeout = "0"
      const region = document.getElementById("example-1-toasts")
      const dialog = document.createElement("dialog")
      dialog.id = "layers-cover"
      dialog.style.cssText =
        "inset: 0; margin: 0; width: 100vw; height: 100vh; max-width: none; max-height: none; background: rgb(0 0 255)"
      document.body.append(dialog)
      dialog.showModal()
      const button = region.parentElement.querySelector('[data-controller="toast-demo"]')
      window.Stimulus.getControllerForElementAndIdentifier(button, "toast-demo").show()
    })
    await expect.poll(async () => (await regionState(page)).toasts).toBe(1)
    await settled(page)
  }
  // Closing and removing the modal in one task, as a Turbo render does.
  const dropModal = async (page) => {
    await page.evaluate(() => {
      const dialog = document.getElementById("layers-cover")
      dialog.close()
      dialog.remove()
    })
  }

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/toast")
  })

  test("an empty toast region stays closed", async ({ page }) => {
    expect(await regionState(page)).toEqual({ open: false, insideModal: false, toasts: 0 })
  })

  test("a toast opens the region in the top layer", async ({ page }) => {
    await toastOverModal(page)
    expect((await regionState(page)).open).toBe(true)
  })

  test("the region moves inside an open modal, so its toasts stay interactive", async ({
    page,
  }) => {
    await toastOverModal(page)
    expect(
      await page.evaluate(() =>
        document
          .getElementById("layers-cover")
          .contains(document.getElementById("example-1-toasts")),
      ),
    ).toBe(true)
  })

  test("the toast paints above a modal dialog", async ({ page }) => {
    await toastOverModal(page)
    const box = await region(page).locator('[data-slot="toast"]').boundingBox()
    const point = { x: Math.round(box.x + 12), y: Math.round(box.y + box.height / 2) }
    const pixel = await page.screenshot({ clip: { ...point, width: 1, height: 1 } })
    const [red, green, blue] = await page.evaluate(async (data) => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = 1
      const context = canvas.getContext("2d")
      context.drawImage(image, 0, 0)
      return [...context.getImageData(0, 0, 1, 1).data]
    }, pixel.toString("base64"))
    const coveredByDialog = blue > 200 && red < 80 && green < 80
    expect(coveredByDialog, `rgb(${red}, ${green}, ${blue}) at ${JSON.stringify(point)}`).toBe(
      false,
    )
  })

  test("the region returns to the page with its toasts when the modal goes", async ({ page }) => {
    await toastOverModal(page)
    await dropModal(page)
    await expect.poll(() => regionState(page)).toMatchObject({ insideModal: false, toasts: 1 })
    expect(
      await region(page).evaluate(
        (region) => region.querySelectorAll(":scope > :not(template)").length,
      ),
    ).toBe(1)
  })

  // The dialog's close event comes a task later, so for a moment it is closed and still on the
  // dismiss stack. The region must not move into it: it would come out and go in again without end.
  test("a toast shown in the task a dialog closes in stays on the page", async ({ page }) => {
    await page.evaluate(async () => {
      const { openDialog } = await import("lostcoords/ui/helpers/dialog")
      const template = document.getElementById("example-1-toast")
      template.content.firstElementChild.dataset.lcToastTimeout = "0"
      const dialog = document.createElement("dialog")
      document.body.append(dialog)
      openDialog(dialog)
      dialog.close()
      const button = document.querySelector('[data-controller="toast-demo"]')
      window.Stimulus.getControllerForElementAndIdentifier(button, "toast-demo").show()
    })
    await expect
      .poll(() => regionState(page))
      .toEqual({ open: true, insideModal: false, toasts: 1 })
  })

  test("the toast region over a modal dialog sits in its top corner", async ({ page }) => {
    await toastOverModal(page)
    const corner = await region(page)
      .locator('[data-slot="toast"]')
      .evaluate((toast) => {
        const box = toast.getBoundingClientRect()
        return {
          fromRight: window.innerWidth - box.right,
          fromTop: box.top,
        }
      })
    expect(corner.fromRight, JSON.stringify(corner)).toBeLessThan(80)
    expect(corner.fromTop, JSON.stringify(corner)).toBeLessThan(120)
  })

  // OVERLAYS-14: the visible region is no live region; two hidden nodes that are always on the
  // page announce.
  test("a toast is announced through the polite live node", async ({ page }) => {
    await page.getByRole("button", { name: "Save project" }).click()
    await expect(page.locator("#lc-toast-live-polite")).toHaveText("Project saved.")
    // The toast is marked once spoken, so a region that moves it does not read it again.
    await expect(
      page
        .locator("[data-slot=toast][data-lc-toast-announced]")
        .filter({ hasText: "Project saved." }),
    ).toHaveCount(1)
    expect(
      await page.evaluate(() => {
        const node = document.getElementById("lc-toast-live-polite")
        return [
          node.getAttribute("aria-live"),
          node.getAttribute("aria-atomic"),
          node.parentElement.localName,
        ]
      }),
    ).toEqual(["polite", "true", "body"])
  })

  // OVERLAYS-16: a modal opened after the toast would cover it.
  test("a dialog that opens while a toast shows gets the region inside it", async ({ page }) => {
    await page.evaluate(() => {
      document.getElementById("example-1-toast").content.firstElementChild.dataset.lcToastTimeout =
        "0"
    })
    await page.getByRole("button", { name: "Save project" }).click()
    await expect.poll(async () => (await regionState(page)).toasts).toBe(1)
    await page.evaluate(async () => {
      const { openDialog } = await import("lostcoords/ui/helpers/dialog")
      const dialog = document.createElement("dialog")
      dialog.id = "layers-late"
      document.body.append(dialog)
      openDialog(dialog)
    })
    await expect
      .poll(regionState.bind(null, page))
      .toEqual({ open: true, insideModal: true, toasts: 1 })
  })

  // OVERLAYS-12: a page restored from Turbo's cache can bring the region back inside a dialog that
  // is closed, where nothing shows.
  test("a region that comes back inside a closed dialog moves out to the page", async ({
    page,
  }) => {
    await page.evaluate(() => {
      const dialog = document.createElement("dialog")
      dialog.id = "layers-closed"
      document.body.append(dialog)
      dialog.append(document.getElementById("example-1-toasts"))
    })
    await expect.poll(async () => (await regionState(page)).insideModal).toBe(false)
    await page.getByRole("button", { name: "Save project" }).click()
    await expect.poll(async () => (await regionState(page)).open).toBe(true)
  })

  test("the region closes when its last toast leaves", async ({ page }) => {
    await toastOverModal(page)
    await dropModal(page)
    await expect.poll(() => regionState(page)).toMatchObject({ insideModal: false, toasts: 1 })
    await region(page).evaluate((region) => region.querySelector('[data-slot="toast"]').remove())
    await expect.poll(async () => (await regionState(page)).open).toBe(false)
  })
})

test.describe("a placed toast region", () => {
  const region = (page) => page.locator('[data-slot=toast-region][data-placement="bottom-center"]')
  // Empties the region, adds a toast and measures the region once it is in the top layer. The
  // width is a fixed box's room: the window less the gutter of a scrollbar that takes room
  // (Windows, Linux), so the toast centres over the page, as the page's own content does.
  const show = async (page) => {
    await region(page).evaluate((element) => element.replaceChildren())
    await page.getByRole("button", { name: "Add expense" }).click()
    await expect(region(page).locator("[data-slot=toast]")).toBeVisible()
    await expect
      .poll(() => region(page).evaluate((element) => element.matches(":popover-open")))
      .toBe(true)
    return region(page).evaluate((element) => {
      const box = element.getBoundingClientRect()
      const room = document.createElement("div")
      room.style.cssText = "position: fixed; inset: 0; visibility: hidden"
      document.body.append(room)
      const { width } = room.getBoundingClientRect()
      room.remove()
      return {
        centre: box.left + box.width / 2,
        top: box.top,
        bottom: box.bottom,
        width,
        height: innerHeight,
      }
    })
  }

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/toast")
  })

  test("a placed region still opens in the top layer", async ({ page }) => {
    await show(page)
  })

  test("bottom_center centres the region", async ({ page }) => {
    const desktop = await show(page)
    expect(Math.abs(desktop.centre - desktop.width / 2), JSON.stringify(desktop)).toBeLessThan(2)
  })

  test("bottom_center sits at the bottom", async ({ page }) => {
    const desktop = await show(page)
    expect(desktop.height - desktop.bottom, JSON.stringify(desktop)).toBeLessThan(40)
  })

  test.describe("below sm", () => {
    test.use({ viewport: { width: 390, height: 800 } })

    test("mobile top_center centres the region", async ({ page }) => {
      const phone = await show(page)
      expect(Math.abs(phone.centre - phone.width / 2), JSON.stringify(phone)).toBeLessThan(2)
    })

    // The region's top edge clears the sticky header: --lc-sticky-offset, or the safe area.
    const headerClearance = (page) =>
      page.evaluate(() => {
        const probe = document.createElement("div")
        probe.style.cssText =
          "position:fixed;inset-block-start:var(--lc-sticky-offset, env(safe-area-inset-top))"
        document.body.append(probe)
        const top = probe.getBoundingClientRect().top
        probe.remove()
        return top
      })

    test("mobile_placement moves the region to the top below sm, under the header", async ({
      page,
    }) => {
      const phone = await show(page)
      const header = await headerClearance(page)
      expect(phone.top, JSON.stringify(phone)).toBeGreaterThanOrEqual(header)
      expect(phone.top - header, JSON.stringify(phone)).toBeLessThan(40)
    })

    test("--lc-toast-offset-top moves only the top edge", async ({ page }) => {
      await region(page).evaluate((element) =>
        element.style.setProperty("--lc-toast-offset-top", "80px"),
      )
      const belowHeader = await show(page)
      const header = await headerClearance(page)
      expect(Math.abs(belowHeader.top - header - 80), JSON.stringify(belowHeader)).toBeLessThan(2)
    })
  })
})

// The undo example: "Delete expense" shows "Expense deleted." with an Undo button that posts to
// /expenses/42/restoration. Examples don't submit, so the region moves out of the example first,
// and the route stands in for the app, answering with a stream as a Rails action would.
test.describe("an undo toast", () => {
  const toast = (page) => page.locator("[data-slot=toast]", { hasText: "Expense deleted." })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/toast")
    await page.evaluate(() => document.body.append(document.getElementById("example-3-toasts")))
  })

  test("Undo submits through Turbo, and the toast closes as it does", async ({ page }) => {
    const requests = []
    await page.route("**/expenses/42/restoration", (route) => {
      requests.push({ method: route.request().method(), accept: route.request().headers().accept })
      return route.fulfill({
        contentType: "text/vnd.turbo-stream.html",
        body: '<turbo-stream action="lc_announce"><template>Expense restored.</template></turbo-stream>',
      })
    })
    await page.getByRole("button", { name: "Delete expense" }).click()
    await expect(toast(page)).toBeVisible()
    await expect(page.locator("#lc-toast-live-polite")).toHaveText(
      "Expense deleted. Undo is available.",
    )

    // A press on the message would lose the undo; only the toast's buttons close it.
    await toast(page).locator("[data-slot=toast-message]").click()
    await expect(toast(page)).toBeVisible()

    await toast(page).getByRole("button", { name: "Undo" }).click()
    await expect(toast(page)).toHaveCount(0)
    expect(requests).toEqual([
      { method: "POST", accept: expect.stringContaining("text/vnd.turbo-stream.html") },
    ])
    await expect(page.locator("#lc-toast-live-polite")).toHaveText("Expense restored.")
  })

  // The app's Undo redirects back to the same page, whose refresh morph brings a new flash toast
  // while the undo toast fades out. Morphed into the leaving toast, the notice would be removed
  // with it, or stay without its clock. Playwright can't answer a redirect's second request, so a
  // refresh stream stands in for the redirect: the same visit, rendered by the same morph.
  test("an Undo that refreshes the page shows the page's new toast", async ({ page }) => {
    await page.route("**/expenses/42/restoration", (route) =>
      route.fulfill({
        contentType: "text/vnd.turbo-stream.html",
        body: '<turbo-stream action="refresh"></turbo-stream>',
      }),
    )
    await page.route(page.url(), async (route) => {
      const response = await route.fetch()
      const body = await page.evaluate(
        (html) => {
          const parsed = new DOMParser().parseFromString(html, "text/html")
          const region = parsed.getElementById("example-3-toasts")
          parsed.body.append(region)
          const notice = parsed
            .getElementById("example-3-toast")
            .content.querySelector("[data-slot=toast]")
            .cloneNode(true)
          notice.querySelector("[data-slot=toast-message]").textContent = "Expense restored."
          notice.querySelector("[data-slot=toast-action]").remove()
          notice.removeAttribute("data-lc-toast-hint")
          notice.dataset.lcToastTimeout = "3000"
          region.append(notice)
          return `<!DOCTYPE html>${parsed.documentElement.outerHTML}`
        },
        await response.text(),
      )
      await route.fulfill({ response, body })
    })
    await page.getByRole("button", { name: "Delete expense" }).click()
    await expect(toast(page)).toBeVisible()
    // A fade long enough that the morph arrives while it runs.
    await toast(page).evaluate((toast) => {
      toast.style.transitionDuration = "5s"
    })
    const morphed = page.evaluate(
      () =>
        new Promise((resolve) => {
          document.addEventListener(
            "turbo:morph",
            () => requestAnimationFrame(() => requestAnimationFrame(resolve)),
            { once: true },
          )
        }),
    )
    await toast(page).getByRole("button", { name: "Undo" }).click()
    await morphed

    const restored = page.locator("[data-slot=toast]", { hasText: "Expense restored." })
    await expect(restored).toBeVisible()
    await expect(page.locator("#example-3-toasts > [data-slot=toast]")).toHaveCount(1)
    await expect(page.locator("#lc-toast-live-polite")).toHaveText("Expense restored.")
    // Its own clock runs once the pointer leaves it (it is where Undo was): it goes after 3 seconds.
    await page.mouse.move(0, 0)
    await expect(restored).toHaveCount(0, { timeout: 10_000 })
  })

  test("its close button closes it", async ({ page }) => {
    await page.getByRole("button", { name: "Delete expense" }).click()
    await toast(page).getByRole("button", { name: "Dismiss" }).click()
    await expect(toast(page)).toHaveCount(0)
  })

  test("it waits while the pointer is on it, and leaves after its time", async ({ page }) => {
    await page.clock.install()
    await visit(page, "components/toast")
    await page.getByRole("button", { name: "Delete expense" }).click()
    await expect(toast(page)).toHaveAttribute("data-lc-toast-timeout", "10000")
    await toast(page).hover()
    // The pause keeps the time the toast had left.
    await expect(toast(page)).toHaveAttribute("data-lc-toast-remaining", /^\d+(\.\d+)?$/)
    await page.clock.runFor(20_000)
    await expect(toast(page)).toBeVisible()

    await page.mouse.move(0, 0)
    await page.clock.runFor(20_000)
    await expect(toast(page)).toHaveCount(0)
  })
})

// The announce example: "Save note" stands in for a response with turbo_stream.lc_announce.
test.describe("turbo_stream.lc_announce", () => {
  const record = (page, id) =>
    page.evaluate((id) => {
      window.spoken = []
      new MutationObserver(() =>
        window.spoken.push(document.getElementById(id).textContent),
      ).observe(document.getElementById(id), {
        childList: true,
        characterData: true,
        subtree: true,
      })
    }, id)

  // The node empties, then takes the text; a repeat ends in a no-break space, so it differs.
  test("reads a stream's message out, and the same message again", async ({ page }) => {
    await visit(page, "components/toast")
    await record(page, "lc-toast-live-polite")
    const save = page.getByRole("button", { name: "Save note" })
    await save.click()
    await expect(page.locator("#lc-toast-live-polite")).toHaveText("Note saved.")
    await save.click()
    await expect
      .poll(() => page.evaluate(() => window.spoken.slice(-3)))
      .toEqual(["Note saved.", "", "Note saved.\u00A0"])
  })

  test("an assertive message interrupts", async ({ page }) => {
    await visit(page, "components/toast")
    await page.evaluate(() =>
      document.body.insertAdjacentHTML(
        "beforeend",
        '<turbo-stream action="lc_announce" politeness="assertive"><template>Couldn’t save.</template></turbo-stream>',
      ),
    )
    await expect(page.locator("#lc-toast-live-assertive")).toHaveText("Couldn’t save.")
    await expect(page.locator("#lc-toast-live-polite")).not.toHaveText("Couldn’t save.")
  })

  test("a page without a toast region gets the live region from the first announcement", async ({
    page,
  }) => {
    await visit(page, "components/badge")
    await expect(page.locator("#lc-toast-live-polite")).toHaveCount(0)
    await page.evaluate(() =>
      document.body.insertAdjacentHTML(
        "beforeend",
        '<turbo-stream action="lc_announce"><template>Saved.</template></turbo-stream>',
      ),
    )
    await expect(page.locator("#lc-toast-live-polite")).toHaveText("Saved.")
    await expect(page.locator("#lc-toast-live-polite")).toHaveAttribute("aria-live", "polite")
  })

  test("inside an open modal dialog, the message is read from within it", async ({ page }) => {
    await visit(page, "components/toast")
    await page.evaluate(async () => {
      const { openDialog } = await import("lostcoords/ui/helpers/dialog")
      const dialog = document.createElement("dialog")
      dialog.id = "announce-modal"
      document.body.append(dialog)
      openDialog(dialog)
      document.body.insertAdjacentHTML(
        "beforeend",
        '<turbo-stream action="lc_announce"><template>Saved in a dialog.</template></turbo-stream>',
      )
    })
    await expect(page.locator("#announce-modal #lc-toast-live-polite")).toHaveText(
      "Saved in a dialog.",
    )
  })
})

// stack: true. The example's button appends a success toast, a destructive one with Retry and an
// Undo toast, none of which leaves by itself, at the bottom edge.
test.describe("a stacked toast region", () => {
  test.use({ viewport: { width: 1200, height: 800 } })

  const region = (page) => page.locator("[data-slot=toast-region][data-stack]")
  const toasts = (page) => region(page).locator("> [data-slot=toast]")
  const rects = (page) =>
    toasts(page).evaluateAll((all) => all.map((toast) => toast.getBoundingClientRect().toJSON()))

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/toast")
    await page.getByRole("button", { name: "Show three toasts" }).click()
    await expect(toasts(page)).toHaveCount(3)
    // Nothing is under the pointer or focused: the deck rests collapsed.
    await page.mouse.move(2, 2)
    await page.evaluate(() => document.activeElement?.blur())
    await settled(page)
  })

  test("the older toasts sit behind the newest, each step further from the edge", async ({
    page,
  }) => {
    await expect(region(page)).toHaveAttribute("data-lc-toast-count", "3")
    await expect(region(page)).not.toHaveAttribute("data-lc-toast-open")
    const [oldest, middle, front] = await rects(page)
    expect(front.bottom).toBeGreaterThan(middle.bottom)
    expect(middle.bottom).toBeGreaterThan(oldest.bottom)
    expect(front.bottom - middle.bottom).toBeLessThan(20)
    expect(middle.width).toBeLessThan(front.width)
    await expect(toasts(page).nth(0)).toHaveCSS("opacity", "0")
    await expect(toasts(page).nth(1)).toHaveCSS("opacity", "1")
    await expect(toasts(page).nth(2)).toHaveCSS("opacity", "1")
  })

  test("it fans out on hover and folds back when the pointer leaves", async ({ page }) => {
    await toasts(page).nth(2).hover()
    await expect(region(page)).toHaveAttribute("data-lc-toast-open", "")
    await settled(page)
    const [oldest, middle, front] = await rects(page)
    expect(front.top).toBeGreaterThanOrEqual(middle.bottom)
    expect(middle.top).toBeGreaterThanOrEqual(oldest.bottom)
    await expect(toasts(page).nth(0)).toHaveCSS("opacity", "1")
    await page.mouse.move(2, 2)
    await expect(region(page)).not.toHaveAttribute("data-lc-toast-open")
  })

  test("it fans out while focus is inside", async ({ page }) => {
    await toasts(page).nth(2).getByRole("button", { name: "Undo" }).focus()
    await expect(region(page)).toHaveAttribute("data-lc-toast-open", "")
    await page.evaluate(() => document.activeElement.blur())
    await expect(region(page)).not.toHaveAttribute("data-lc-toast-open")
  })

  test("a toast's clock stops while the deck is open and goes on after", async ({ page }) => {
    await page.clock.install()
    await page.evaluate(() => {
      const region = document.querySelector("[data-slot=toast-region][data-stack]")
      const toast = region.querySelector("[data-slot=toast]").cloneNode(true)
      toast.dataset.lcToastTimeout = "1500"
      region.append(toast)
    })
    await expect(toasts(page)).toHaveCount(4)
    await toasts(page).nth(3).hover()
    await expect(region(page)).toHaveAttribute("data-lc-toast-open", "")
    await page.clock.runFor(4000)
    await expect(toasts(page)).toHaveCount(4)
    await page.mouse.move(2, 2)
    await expect(region(page)).not.toHaveAttribute("data-lc-toast-open")
    await page.clock.runFor(2000)
    await expect(toasts(page)).toHaveCount(3)
  })

  test("closing the front toast brings the next one forward", async ({ page }) => {
    await page.evaluate(() => document.activeElement?.blur())
    await toasts(page).nth(2).hover()
    await toasts(page).nth(2).getByRole("button", { name: "Dismiss" }).click()
    await expect(toasts(page)).toHaveCount(2)
    await page.mouse.move(2, 2)
    await expect(region(page)).toHaveAttribute("data-lc-toast-count", "2")
    await expect(toasts(page).nth(1)).toContainText("Upload failed.")
    // Full size: "1" in the deck, "none" when the pointer left over it after the click fans it out.
    await expect(toasts(page).nth(1)).toHaveCSS("scale", /^(1|none)$/)
  })

  test("the live regions announce each toast as it appears", async ({ page }) => {
    await expect(page.locator("#lc-toast-live-assertive")).toContainText("Upload failed.")
  })

  test.describe("on a touch screen", () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } })

    for (const name of ["Undo", "Dismiss"]) {
      test(`the first tap on a deck button expands before ${name}`, async ({ page }) => {
        const button = toasts(page).nth(2).getByRole("button", { name })
        await region(page).evaluate((el) => {
          el.addEventListener(
            "submit",
            (event) => {
              event.preventDefault()
              el.dataset.submits = String(Number(el.dataset.submits ?? 0) + 1)
            },
            true,
          )
        })
        await button.tap()
        await expect(region(page)).toHaveAttribute("data-lc-toast-open", "")
        await expect(region(page)).not.toHaveAttribute("data-submits")
        await settled(page)
        await expect(toasts(page)).toHaveCount(3)
        await button.tap()
        await expect(toasts(page)).toHaveCount(2)
        if (name === "Undo") await expect(region(page)).toHaveAttribute("data-submits", "1")
      })
    }

    test("a single remaining toast dismisses on the first tap", async ({ page }) => {
      await toasts(page).evaluateAll((all) => {
        for (const toast of all.slice(0, 2)) toast.remove()
      })
      await expect(region(page)).not.toHaveAttribute("data-lc-toast-count")
      await toasts(page).getByRole("button", { name: "Dismiss" }).tap()
      await expect(toasts(page)).toHaveCount(0)
    })

    test("the first tap fans the deck out and a tap elsewhere folds it @LCUI-136-outside", async ({
      page,
    }) => {
      await toasts(page)
        .nth(2)
        .tap({ position: { x: 20, y: 10 } })
      await expect(region(page)).toHaveAttribute("data-lc-toast-open", "")
      await expect(toasts(page)).toHaveCount(3)
      // A tap near the top left can activate the home link on touch browsers.
      await page.locator("main h1").tap()
      await expect(region(page)).not.toHaveAttribute("data-lc-toast-open")
      await expect(toasts(page)).toHaveCount(3)
    })
  })
})

test.describe("the inverted toast region", () => {
  test.use({ viewport: { width: 1200, height: 800 } })

  test("every toast it shows is dark on a light page and light on a dark one, request toasts too", async ({
    page,
  }) => {
    await visit(page, "components/toast")
    const region = page.locator("[data-slot=toast-region]:has(> template[data-lc-request-toasts])")
    await region.evaluate((element) => {
      element.dataset.variant = "inverted"
    })
    await page.getByRole("link", { name: "Load details" }).click()
    const toast = page.locator("[data-lc-request-toast]:not([data-leaving])")
    await expect(toast).toBeVisible({ timeout: 5000 })
    const fill = () => toast.evaluate((element) => getComputedStyle(element).backgroundColor)
    // The computed fill is oklab(L a b / alpha) or color(srgb r g b / alpha): its first number.
    const lightness = async () => Number((await fill()).match(/[\d.]+/)[0])
    await expect.poll(lightness).toBeLessThan(0.4)
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"))
    await expect.poll(lightness).toBeGreaterThan(0.55)
    await expect(toast).toHaveCSS("border-top-left-radius", "14px")
  })
})

// after_refresh: the toast waits in a template until a render starts, or two seconds pass.
test.describe("a toast held for its refresh", () => {
  const toasts = (page) => page.locator("#example-4-toasts [data-slot=toast]")
  const held = (page) => page.locator("#example-4-toasts template[data-lc-toast-hold]")

  test("is released by the next render, and kept through it", async ({ page }) => {
    await visit(page, "components/toast")
    await page.getByRole("button", { name: "Save expense" }).click()
    await expect(held(page)).toHaveCount(1)
    await expect(toasts(page)).toHaveCount(0)
    await page.evaluate(() => document.dispatchEvent(new CustomEvent("turbo:before-render")))
    await expect(held(page)).toHaveCount(0)
    await expect(toasts(page)).toHaveCount(1)
    await expect(toasts(page)).toHaveAttribute("data-turbo-permanent", "true")
  })

  test("shows after two seconds when no refresh comes", async ({ page }) => {
    await visit(page, "components/toast")
    await page.getByRole("button", { name: "Save expense" }).click()
    await expect(toasts(page)).toHaveCount(0)
    await expect(toasts(page)).toHaveCount(1, { timeout: 8000 })
  })
})

// lc:toast on the document: a toast from a script, copied from the region's base for its tone.
test.describe("the lc:toast event", () => {
  const fire = (page, detail) =>
    page.evaluate(
      (detail) => document.dispatchEvent(new CustomEvent("lc:toast", { detail })),
      detail,
    )
  const shown = (page) =>
    page.locator("[data-slot=toast-region] > [data-slot=toast]:not([data-leaving])")

  test("shows its message in the tone's toast, which stays or goes by its timeout", async ({
    page,
  }) => {
    await visit(page, "components/toast")
    await fire(page, { message: "Saved from a script", tone: "success", timeout: 0 })
    const toast = shown(page).filter({ hasText: "Saved from a script" })
    await expect(toast).toHaveCount(1)
    await expect(toast).toHaveClass(/lc-toast--success/)
    await expect(toast).toHaveAttribute("data-lc-toast-timeout", "0")
    await expect(toast.locator("[data-slot=toast-close]")).toHaveCount(1)
    await expect(toast.locator("[data-slot=toast-action]")).toHaveCount(0)

    // Long enough that a loaded runner still sees it before it goes: a 300ms toast could be gone before
    // the count below could run.
    await fire(page, { message: "Gone soon", timeout: 1500 })
    const brief = shown(page).filter({ hasText: "Gone soon" })
    await expect(brief).toHaveCount(1)
    await expect(brief.locator("[data-slot=toast-close]")).toHaveCount(0)
    await expect(brief).toHaveCount(0)
  })

  test("a destructive toast stays until closed, and a message with markup shows as text", async ({
    page,
  }) => {
    await visit(page, "components/toast")
    await fire(page, {
      message: "<img src=x onerror=window.pwned=1><b>bold</b>",
      tone: "destructive",
    })
    const toast = shown(page).filter({ hasText: "<b>bold</b>" })
    await expect(toast).toHaveCount(1)
    await expect(toast).toHaveAttribute("data-lc-toast-timeout", "0")
    await expect(toast.locator("[data-slot=toast-message] > *")).toHaveCount(0)
    expect(await page.evaluate(() => window.pwned)).toBeUndefined()
  })

  test("a target key is ignored, and a message without text or an unknown tone shows nothing", async ({
    page,
  }) => {
    await visit(page, "components/toast")
    const before = await shown(page).count()
    await fire(page, { message: "Not in the body", tone: "success", timeout: 0, target: "body" })
    await expect(shown(page).filter({ hasText: "Not in the body" })).toHaveCount(1)
    await expect(page.locator("body > [data-slot=toast]")).toHaveCount(0)
    await fire(page, { message: "", tone: "success" })
    await fire(page, { message: "Odd tone", tone: "loud" })
    await fire(page, null)
    await expect(shown(page)).toHaveCount(before + 1)
  })

  test("with no region it does nothing and warns", async ({ page }) => {
    await visit(page, "components/toast")
    const warnings = []
    page.on("console", (message) => message.type() === "warning" && warnings.push(message.text()))
    await page.evaluate(() => {
      for (const region of document.querySelectorAll("[data-slot=toast-region]")) region.remove()
    })
    await fire(page, { message: "Nowhere", timeout: 0 })
    await expect.poll(() => warnings.join()).toContain("no lc_toast_region")
    await expect(page.locator("[data-slot=toast]", { hasText: "Nowhere" })).toHaveCount(0)
  })
})
