import { expect, ready, settled, test, visit } from "./support.js"

test.describe("sheets", () => {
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

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 } })

    test.beforeEach(async ({ page }) => {
      await visit(page, "components/dialog")
    })

    // Every phone sheet spans the screen and sits on its bottom edge; the page stays put behind it.
    test.describe("a dialog with a medium and a large detent", () => {
      const openSheet = async (page) => {
        const sheet = page.locator('dialog[data-lc-sheet-detents-value="medium large"]')
        const host = page.locator("[data-controller~='lc-dialog']").filter({ has: sheet })
        await host.evaluate((element) => element.scrollIntoView())
        await host.locator("> button").first().click()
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

      test("a sheet draws no grabber", async ({ page }) => {
        const sheet = await openSheet(page)
        expect(await sheet.evaluate((dialog) => getComputedStyle(dialog, "::before").content)).toBe(
          "none",
        )
      })

      test("a mouse drag that ends above the sheet keeps it open", async ({ page }) => {
        const { sheet } = await dragToTop(page)
        expect(await sheet.evaluate((dialog) => dialog.open)).toBe(true)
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

    // A native [popover] with lc_sheet_class is the same phone sheet, and a swipe down hides it.
    test.describe("a popover sheet", () => {
      const openPopover = async (page) => {
        const sheet = page.locator('[popover].lc-sheet[id$="-filters"]').first()
        const id = await sheet.getAttribute("id")
        await page.locator(`button[popovertarget="${id}"]:not([popovertargetaction])`).click()
        await expect.poll(() => isOpen(sheet)).toBe(true)
        await settled(page)
        return sheet
      }
      const isOpen = (sheet) => sheet.evaluate((element) => element.matches(":popover-open"))
      const opened = async (page) =>
        (await openPopover(page)).evaluate((sheet) => {
          const style = getComputedStyle(sheet)
          const rect = sheet.getBoundingClientRect()
          return {
            position: style.position,
            transform: style.transform,
            display: style.display,
            bottomGap: innerHeight - rect.bottom,
            width: rect.width,
            backdrop: getComputedStyle(sheet, "::backdrop").opacity,
            grabber: getComputedStyle(sheet, "::before").content,
            floor: sheet.style.getPropertyValue("--lc-sheet-floor"),
          }
        })

      test("a popover sheet opens as a flex column", async ({ page }) => {
        expect((await opened(page)).display).toBe("flex")
      })

      test("a popover sheet rests in place", async ({ page }) => {
        const { position, transform } = await opened(page)
        expect([position, transform]).toEqual(["fixed", "none"])
      })

      test("a popover sheet sits on the bottom edge", async ({ page }) => {
        expect(Math.abs((await opened(page)).bottomGap)).toBeLessThan(1)
      })

      test("a popover sheet spans the phone's width", async ({ page }) => {
        expect((await opened(page)).width).toBe(390)
      })

      test("a popover sheet dims the page behind it", async ({ page }) => {
        expect((await opened(page)).backdrop).toBe("1")
      })

      test("a popover sheet draws no grabber", async ({ page }) => {
        expect((await opened(page)).grabber).toBe("none")
      })

      test("lc-sheet pins a popover sheet's floor as it opens", async ({ page }) => {
        expect((await opened(page)).floor).toMatch(/px$/)
      })

      test("swiping a popover sheet down hides it", async ({ page }) => {
        const sheet = await openPopover(page)
        await dragFromTop(page, await sheet.boundingBox(), 830)
        await expect.poll(() => isOpen(sheet)).toBe(false)
      })
    })

    // A div the caller shows with [data-open] is a sheet too, and the caller owns its dismissal.
    test.describe("a panel sheet", () => {
      const panel = (page) => page.locator("body > .lc-sheet")
      const display = (page) => panel(page).evaluate((sheet) => getComputedStyle(sheet).display)
      const addPanel = async (page) => {
        await page.evaluate(() => {
          const sheet = document.createElement("div")
          sheet.className = "lc-sheet"
          sheet.dataset.controller = "lc-sheet"
          const body = document.createElement("p")
          body.style.blockSize = "12rem"
          body.textContent = "Panel"
          sheet.append(body)
          document.body.append(sheet)
        })
        await ready(page)
      }
      const openPanel = async (page) => {
        await addPanel(page)
        await panel(page).evaluate((sheet) => sheet.setAttribute("data-open", ""))
        await settled(page, "body > .lc-sheet")
        return panel(page).evaluate((sheet) => {
          const rect = sheet.getBoundingClientRect()
          return {
            display: getComputedStyle(sheet).display,
            transform: getComputedStyle(sheet).transform,
            bottomGap: innerHeight - rect.bottom,
            floor: sheet.style.getPropertyValue("--lc-sheet-floor"),
          }
        })
      }

      test("a panel sheet stays out of the layout until [data-open]", async ({ page }) => {
        await addPanel(page)
        expect(await display(page)).toBe("none")
      })

      test("a panel sheet slides in on [data-open]", async ({ page }) => {
        const { display, transform } = await openPanel(page)
        expect([display, transform]).toEqual(["flex", "none"])
      })

      test("a panel sheet sits on the bottom edge", async ({ page }) => {
        expect(Math.abs((await openPanel(page)).bottomGap)).toBeLessThan(1)
      })

      test("lc-sheet pins a panel sheet's floor as it opens", async ({ page }) => {
        expect((await openPanel(page)).floor).toMatch(/px$/)
      })

      test("swiping a panel sheet down asks its owner to dismiss it", async ({ page }) => {
        await openPanel(page)
        await panel(page).evaluate((sheet) =>
          sheet.addEventListener("lc-sheet:dismiss", () => {
            window.panelDismissed = true
          }),
        )
        await dragFromTop(page, await panel(page).boundingBox(), 830)
        await expect.poll(() => page.evaluate(() => window.panelDismissed ?? false)).toBe(true)
      })

      test("a panel sheet leaves the layout once [data-open] goes", async ({ page }) => {
        await openPanel(page)
        await panel(page).evaluate((sheet) => sheet.removeAttribute("data-open"))
        await expect.poll(() => display(page)).toBe("none")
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
          sheet.className = "lc-dialog"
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

  // From sm up an anchored sheet is a popover under its trigger.
  test.describe("an anchored sheet on desktop", () => {
    const sheet = (page) => page.locator("#anchored-host > .lc-sheet")
    const addSheet = async (page) => {
      await visit(page, "components/dialog")
      await page.evaluate(() => {
        const host = document.createElement("div")
        host.id = "anchored-host"
        host.style.cssText = "position: relative; inline-size: 30rem; margin: 2rem"
        const trigger = document.createElement("button")
        trigger.type = "button"
        trigger.textContent = "Currency"
        const sheet = document.createElement("div")
        sheet.className = "lc-sheet lc-sheet-anchored"
        sheet.dataset.controller = "lc-sheet"
        const options = document.createElement("p")
        options.textContent = "Options"
        sheet.append(options)
        host.append(trigger, sheet)
        document.body.prepend(host)
      })
      await ready(page)
    }
    const openSheet = async (page) => {
      await addSheet(page)
      await sheet(page).evaluate((element) => element.setAttribute("data-open", ""))
      await settled(page, "#anchored-host")
      return sheet(page).evaluate((element) => {
        const host = element.parentElement
        const style = getComputedStyle(element)
        const rect = element.getBoundingClientRect()
        return {
          display: style.display,
          position: style.position,
          opacity: style.opacity,
          below: rect.top >= host.querySelector("button").getBoundingClientRect().bottom,
          endAligned: Math.abs(rect.right - host.getBoundingClientRect().right) < 1,
        }
      })
    }

    test("an anchored sheet stays hidden on desktop until [data-open]", async ({ page }) => {
      await addSheet(page)
      await expect(sheet(page)).toHaveCSS("display", "none")
    })

    test("an anchored sheet opens as a popover on desktop", async ({ page }) => {
      const { display, position, opacity } = await openSheet(page)
      expect([display, position, opacity]).toEqual(["flex", "absolute", "1"])
    })

    test("an anchored sheet hangs under its trigger, end-aligned", async ({ page }) => {
      const { below, endAligned } = await openSheet(page)
      expect([below, endAligned]).toEqual([true, true])
    })
  })
})
