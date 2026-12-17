import { expect, settled, test, visit } from "./support.js"

test.describe("sheets", () => {
  test("a large sheet has its final frame before its remote form arrives @LCUI-173-large-frame", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 700 })
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "fixtures/sheets")

    const sheet = page.locator("#long-form")
    const opening = await sheet.evaluate((dialog) => {
      const position = () => {
        const { top, height } = dialog.getBoundingClientRect()
        return { top, height }
      }
      const form = dialog.querySelector("form")
      const pending = document.createElement("p")
      pending.textContent = "Loading…"
      form.before(pending)
      form.remove()
      dialog.showModal()
      const shell = position()
      pending.replaceWith(form)
      return { shell, filled: position() }
    })

    await expect(sheet).toHaveAttribute("data-sheet-full", "")
    const { y, height } = await sheet.boundingBox()
    expect(opening.shell).toEqual({ top: y, height })
    expect(opening.filled).toEqual(opening.shell)
  })

  // Presses the mouse at the sheet's top edge, moves to toY in 40px steps and lets go there.
  const dragFromTop = async (page, box, toY) => {
    const x = box.x + box.width / 2
    const fromY = box.y + 10
    const step = toY < fromY ? -40 : 40
    await page.mouse.move(x, fromY)
    await page.mouse.down()
    for (let y = fromY; step < 0 ? y > toY : y < toY; y += step) await page.mouse.move(x, y)
    await page.mouse.move(x, toY)
    await page.mouse.up()
  }

  test("phone sheets share a frame and grip, with a button only for multiple heights @LCUI-132-gutter", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    let reference
    for (const id of ["notes", "long-form", "short-form", "plain", "list", "results"]) {
      await visit(page, "fixtures/sheets")
      await page.locator(id === "results" ? "#snap-open" : `[data-lc-dialog-open="${id}"]`).click()
      const sheet = page.locator(`#${id}`)
      await expect(sheet).toBeVisible()
      await settled(page)
      const { target, style, alignment } = await sheet.evaluate((element) => {
        const frame = getComputedStyle(element)
        // A persistent scrollbar reserves space outside the page, even under a modal.
        const viewport = document.documentElement.getBoundingClientRect()
        const header = element.querySelector("header")
        const handle = element.querySelector(
          '[data-slot="sheet-grabber"], [data-slot="snap-sheet-handle"]',
        )
        const grip = getComputedStyle(handle ?? header, "::before")
        const field = element.querySelector("input")?.getBoundingClientRect()
        const action = header.querySelector(".lc-button:last-child")?.getBoundingClientRect()
        const cancel = header.querySelector(".lc-button--ghost")
        const title = header.querySelector(".lc-heading").getBoundingClientRect()
        const label = document.createRange()
        if (cancel) label.selectNodeContents(cancel)
        const alignment = field && {
          end: action.right - field.right,
          start: cancel ? label.getBoundingClientRect().left - field.left : 0,
          centre: (title.left + title.right - viewport.left - viewport.right) / 2,
        }
        return {
          alignment,
          target: handle?.offsetHeight ?? 0,
          style: {
            fill: frame.backgroundColor,
            corners: frame.borderRadius,
            edge: frame.boxShadow,
            title: header.offsetHeight,
            grip: [grip.width, grip.height, grip.backgroundColor],
            offset: handle ? getComputedStyle(handle).paddingTop : grip.top,
          },
        }
      })
      expect(target, id).toBe(["notes", "list", "results"].includes(id) ? 44 : 0)
      expect(style.grip.slice(0, 2)).toEqual(["36px", "5px"])
      if (alignment) {
        // Firefox can round the two right edges a fraction of a CSS pixel apart.
        expect(alignment.end, id).toBeCloseTo(0, 1)
        expect(alignment.start, id).toBeCloseTo(0, 0)
        expect(alignment.centre, id).toBeCloseTo(0, 0)
      }
      reference ??= style
      expect(style, id).toEqual(reference)
    }
  })

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 } })

    test.beforeEach(async ({ page }) => {
      await visit(page, "components/dialog")
    })

    // Every phone sheet spans the screen and sits on its bottom edge; the page stays put behind it.
    test.describe("a dialog with a medium and a large detent", () => {
      const openSheet = async (page) => {
        const sheet = page.locator('dialog[data-lc-sheet-detents="medium large"]')
        const trigger = page.locator(`[data-lc-dialog-open="${await sheet.getAttribute("id")}"]`)
        await trigger.evaluate((element) => element.scrollIntoView())
        await trigger.click()
        await expect.poll(() => sheet.evaluate((dialog) => dialog.open)).toBe(true)
        await settled(page)
        return sheet
      }
      // Where the sheet sits on the screen, and whether the page behind it has been moved.
      const placement = (sheet) =>
        sheet.evaluate((dialog) => {
          const rect = dialog.getBoundingClientRect()
          return {
            page: getComputedStyle(document.body).transform,
            top: rect.top,
            left: rect.left,
            right: innerWidth - rect.right,
            bottom: innerHeight - rect.bottom,
            height: rect.height,
          }
        })
      const dragToTop = async (page) => {
        const sheet = await openSheet(page)
        const box = await sheet.boundingBox()
        await dragFromTop(page, box, 20)
        await settled(page)
        return { sheet, box }
      }

      test("a sheet leaves the page in place", async ({ page }) => {
        const sheet = await openSheet(page)
        expect((await placement(sheet)).page).toBe("none")
      })

      test("a half sheet spans the phone's width and sits on its bottom edge", async ({ page }) => {
        const sheet = await openSheet(page)
        const { left, right, bottom } = await placement(sheet)
        expect([left, right]).toEqual([0, 0])
        expect(Math.abs(bottom)).toBeLessThan(1)
      })

      test("a medium sheet takes half the screen", async ({ page }) => {
        const sheet = await openSheet(page)
        expect((await placement(sheet)).height).toBeLessThan(844 * 0.6)
      })

      test("a mouse drag that ends above the sheet keeps it open", async ({ page }) => {
        const { sheet } = await dragToTop(page)
        expect(await sheet.evaluate((dialog) => dialog.open)).toBe(true)
      })

      test("Escape during a drag cancels it before the pointer lifts", async ({ page }) => {
        const errors = []
        page.on("pageerror", (error) => errors.push(error.message))
        const sheet = await openSheet(page)
        const { x, y, width } = await sheet.boundingBox()
        await page.mouse.move(x + width / 2, y + 10)
        await page.mouse.down()
        await page.mouse.move(x + width / 2, y - 90, { steps: 5 })
        await page.keyboard.press("Escape")
        await page.mouse.up()
        await expect(sheet).toBeHidden()
        await dragToTop(page)
        expect((await placement(sheet)).top).toBeLessThan(40)
        expect(errors).toEqual([])
      })

      test("dragging the sheet up reaches the large detent", async ({ page }) => {
        const { sheet, box } = await dragToTop(page)
        const { top } = await placement(sheet)
        expect(top).toBeLessThan(box.y)
        expect(top).toBeLessThan(40)
      })

      test("a large sheet spans the phone's width", async ({ page }) => {
        const { sheet } = await dragToTop(page)
        const { left, right } = await placement(sheet)
        expect([left, right]).toEqual([0, 0])
      })

      test("the page stays in place behind a large sheet", async ({ page }) => {
        const { sheet } = await dragToTop(page)
        expect((await placement(sheet)).page).toBe("none")
      })

      test("closing the sheet releases the scroll lock", async ({ page }) => {
        const sheet = await openSheet(page)
        const lock = () =>
          page.evaluate(() => document.documentElement.hasAttribute("data-lc-scroll-lock"))
        expect(await lock(), "the open sheet locks the page").toBe(true)
        await page.keyboard.press("Escape")
        await expect.poll(() => sheet.evaluate((dialog) => dialog.open)).toBe(false)
        await expect.poll(lock).toBe(false)
      })
    })

    // A dialog that arrives from a server (a Turbo frame, a stream) is inserted and opened in one
    // task, with no closed frame to start from. It still slides up from the bottom edge. Each pose
    // is read in the task that causes it, and the middle of the exit by seeking its transition, so
    // a frame that stalls past the slide can't hide it.
    test.describe("a dialog sheet inserted and opened in one task", () => {
      const arrive = (page) =>
        page.evaluate(async () => {
          const slide = (sheet) =>
            sheet.getAnimations().find((animation) => animation.transitionProperty === "transform")
          const finished = (sheet) =>
            Promise.allSettled(sheet.getAnimations().map((animation) => animation.finished))
          const sheet = document.createElement("dialog")
          sheet.className = "lc-sheet lc-dialog"
          sheet.dataset.controller = "lc-sheet"
          const body = document.createElement("p")
          body.style.blockSize = "20rem"
          body.textContent = "Arrived"
          sheet.append(body)
          // lc-sheet pins the floor as it connects, which is after this task.
          const connected = new Promise((resolve) =>
            new MutationObserver(resolve).observe(sheet, {
              attributes: true,
              attributeFilter: ["style"],
            }),
          )
          document.body.append(sheet)
          sheet.showModal()
          const entering = sheet.getBoundingClientRect().top
          await connected
          const stillSliding = Boolean(slide(sheet))
          await finished(sheet)
          const rect = sheet.getBoundingClientRect()

          sheet.close()
          const exit = slide(sheet)
          const shown = getComputedStyle(sheet).display !== "none"
          let leaving = null
          if (exit) {
            exit.currentTime = exit.effect.getComputedTiming().duration / 2
            leaving = sheet.getBoundingClientRect().top
          }
          await finished(sheet)
          if (sheet.open)
            await new Promise((resolve) => sheet.addEventListener("close", resolve, { once: true }))
          const gone = getComputedStyle(sheet).display
          sheet.remove()
          return {
            entering,
            stillSliding,
            top: rect.top,
            bottomGap: innerHeight - rect.bottom,
            shown,
            leaving,
            gone,
          }
        })

      test("a dialog sheet inserted and opened in one task slides up from the bottom edge", async ({
        page,
      }) => {
        const arriving = await arrive(page)
        const data = JSON.stringify(arriving)
        expect(arriving.entering, data).toBeGreaterThan(arriving.top + 160)
        expect(arriving.stillSliding, data).toBe(true)
        expect(Math.abs(arriving.bottomGap), data).toBeLessThan(1)
      })

      test("a dialog sheet slides back down as it closes", async ({ page }) => {
        const arriving = await arrive(page)
        const data = JSON.stringify(arriving)
        expect(arriving.shown, data).toBe(true)
        expect(arriving.leaving, data).toBeGreaterThan(arriving.top)
        expect(arriving.gone, data).toBe("none")
      })
    })
  })
})
