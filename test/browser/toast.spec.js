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
      template.content.firstElementChild.dataset.lcToastTimeoutValue = "0"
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
    expect(await region(page).evaluate((region) => region.childElementCount)).toBe(1)
  })

  // The dialog's close event comes a task later, so for a moment it is closed and still on the
  // dismiss stack. The region must not move into it: it would come out and go in again without end.
  test("a toast shown in the task a dialog closes in stays on the page", async ({ page }) => {
    await page.evaluate(async () => {
      const { openDialog } = await import("lostcoords/ui/helpers/dialog")
      const template = document.getElementById("example-1-toast")
      template.content.firstElementChild.dataset.lcToastTimeoutValue = "0"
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

  test("the toast region sits in the bottom corner", async ({ page }) => {
    await toastOverModal(page)
    const corner = await region(page)
      .locator('[data-slot="toast"]')
      .evaluate((toast) => {
        const box = toast.getBoundingClientRect()
        return {
          fromRight: window.innerWidth - box.right,
          fromBottom: window.innerHeight - box.bottom,
        }
      })
    expect(corner.fromRight, JSON.stringify(corner)).toBeLessThan(80)
    expect(corner.fromBottom, JSON.stringify(corner)).toBeLessThan(120)
  })

  // OVERLAYS-14: the visible region is no live region; two hidden nodes that are always on the
  // page announce.
  test("a toast is announced through the polite live node", async ({ page }) => {
    await page.getByRole("button", { name: "Save project" }).click()
    await expect(page.locator("#lc-toast-live-polite")).toHaveText("Project saved.")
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
      document.getElementById(
        "example-1-toast",
      ).content.firstElementChild.dataset.lcToastTimeoutValue = "0"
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
