import { expect, settled, test, visit } from "./support.js"

// Every overlay animates out, in WebKit and Firefox too, which can't transition `overlay`: a closed
// dialog, sheet, menu or tooltip used to vanish there in the frame it closed. Each overlay is read
// in the same task that closes it, so a slow runner's stalled frame can't hide the exit.
test.describe("exits", () => {
  // Closes an overlay in the page and reads it in the same task: it must still be on screen, with
  // its exit transition running. A sampled frame can't prove this on a slow renderer, where a
  // blurred backdrop can stall the first frame past the end of a 200ms fade.
  const exitsInPlace = (page, selector, close) =>
    page.evaluate(
      ({ selector, close }) => {
        const element = document.querySelector(selector)
        if (close === "dialog") element.close()
        else {
          const host = element.closest(`[data-controller~="${close}"]`)
          window.Stimulus.getControllerForElementAndIdentifier(host, close).close()
        }
        const style = getComputedStyle(element)
        return {
          shown: style.display !== "none" && style.visibility !== "hidden",
          exiting: element
            .getAnimations()
            .some((animation) => ["opacity", "transform"].includes(animation.transitionProperty)),
        }
      },
      { selector, close },
    )
  const sheet = "#example-2-sheet"
  const isOpen = (page) => page.evaluate((selector) => document.querySelector(selector).open, sheet)
  const openSheet = async (page) => {
    await page.evaluate((selector) => document.querySelector(selector).showModal(), sheet)
    await settled(page, sheet)
    return page.locator(sheet).boundingBox()
  }

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 } })

    test.beforeEach(async ({ page }) => {
      await visit(page, "components/dialog")
    })

    test.describe("a sheet let go mid-drag", () => {
      // Drags the open sheet down by a fraction of its height and holds the mouse still there, past
      // the 80ms after which lc-sheet reads a lift as having no fling in it. The hold is the
      // gesture under test, so it is measured against the last move's own clock, not slept.
      const dragAndHold = async (page, fraction) => {
        const box = await openSheet(page)
        const x = box.x + box.width / 2
        await page.evaluate(() => {
          window.addEventListener("pointermove", (event) => {
            window.lastMove = event.timeStamp
          })
        })
        await page.mouse.move(x, box.y + 10)
        await page.mouse.down()
        for (let i = 1; i <= 12; i++)
          await page.mouse.move(x, box.y + 10 + (box.height * fraction * i) / 12)
        await page.waitForFunction(() => performance.now() - window.lastMove > 200)
      }
      // The sheet is read in the pointerup's own task, after the sheet's handler, which registered
      // first: still on screen where it was let go, with its slide running. A sampled frame can't
      // prove this when WebKit stalls a frame past the whole slide.
      const releaseHalfway = async (page) => {
        await dragAndHold(page, 0.5)
        await page.evaluate((selector) => {
          const element = document.querySelector(selector)
          const releasedAt = element.getBoundingClientRect().top
          window.addEventListener(
            "pointerup",
            () => {
              const style = getComputedStyle(element)
              window.releasedSheet = {
                shown: style.display !== "none" && style.visibility !== "hidden",
                inPlace: Math.abs(element.getBoundingClientRect().top - releasedAt) < 4,
                sliding: element
                  .getAnimations()
                  .some((animation) => animation.transitionProperty === "transform"),
              }
            },
            { once: true },
          )
        }, sheet)
        await page.mouse.up()
        const released = await page.waitForFunction(() => window.releasedSheet)
        return released.jsonValue()
      }

      test("a sheet dragged a quarter down and held before lifting settles back", async ({
        page,
      }) => {
        await dragAndHold(page, 0.25)
        await page.mouse.up()
        const state = () =>
          page.evaluate((selector) => {
            const element = document.querySelector(selector)
            return { open: element.open, transform: getComputedStyle(element).transform }
          }, sheet)
        await expect.poll(state).toEqual({ open: true, transform: "none" })
      })

      test("a sheet released halfway down slides on from there instead of vanishing", async ({
        page,
      }) => {
        const released = await releaseHalfway(page)
        expect(released, JSON.stringify(released)).toEqual({
          shown: true,
          inPlace: true,
          sliding: true,
        })
      })

      test("the released sheet then closes", async ({ page }) => {
        await releaseHalfway(page)
        await expect.poll(() => isOpen(page)).toBe(false)
      })
    })

    // close(), as a ✕ or Escape calls it, slides the sheet down.
    test("a phone sheet slides down when closed", async ({ page }) => {
      await openSheet(page)
      expect(await exitsInPlace(page, sheet, "dialog")).toEqual({ shown: true, exiting: true })
    })

    // The confirm sheet answers as its exit starts, not after it: when the answer arrives the
    // sheet is still on screen with its slide running.
    test.describe("the confirm sheet", () => {
      const answer = async (page) => {
        await page.evaluate(async () => {
          const { ask } = await import("lostcoords/ui/helpers/confirm")
          window.answer = ask("Delete?")
        })
        await expect
          .poll(() => page.evaluate(() => document.getElementById("lc-confirm").open))
          .toBe(true)
        await settled(page, "#lc-confirm")
        return page.evaluate(async () => {
          const dialog = document.getElementById("lc-confirm")
          const accept = [...dialog.querySelectorAll("[data-slot=confirm-dialog-accept]")].find(
            (button) => !button.hidden,
          )
          accept.click()
          const confirmed = await window.answer
          const style = getComputedStyle(dialog)
          return {
            confirmed,
            shown: style.display !== "none" && style.visibility !== "hidden",
            exiting: dialog
              .getAnimations()
              .some((animation) => animation.transitionProperty === "transform"),
          }
        })
      }

      test("the confirm sheet's accept button answers yes", async ({ page }) => {
        expect((await answer(page)).confirmed).toBe(true)
      })

      test("the confirm sheet answers as its exit starts", async ({ page }) => {
        const { shown, exiting } = await answer(page)
        expect({ shown, exiting }).toEqual({ shown: true, exiting: true })
      })
    })

    // closeDialog settles once the dialog has left, not when close() returns.
    test("closeDialog settles once the dialog is closed and its exit is over", async ({ page }) => {
      await openSheet(page)
      const left = await page.evaluate(async (selector) => {
        const { closeDialog } = await import("lostcoords/ui/helpers/dialog")
        const dialog = document.querySelector(selector)
        await closeDialog(dialog)
        return { open: dialog.open, running: dialog.getAnimations().length }
      }, sheet)
      expect(left).toEqual({ open: false, running: 0 })
    })
  })

  // Desktop: the dialog, a menu and a tooltip fade out.
  test.describe("on desktop", () => {
    test.use({ viewport: { width: 1280, height: 844 } })

    test("a desktop dialog fades out when closed", async ({ page }) => {
      await visit(page, "components/dialog")
      await openSheet(page)
      expect(await exitsInPlace(page, sheet, "dialog")).toEqual({ shown: true, exiting: true })
    })

    test("a menu fades out when it closes", async ({ page }) => {
      await visit(page, "components/menu")
      await page.locator('[data-controller~="lc-menu"] button').first().click()
      const open = '[data-controller~="lc-menu"] :popover-open'
      await expect(page.locator(open).first()).toBeVisible()
      await settled(page)
      expect(await exitsInPlace(page, open, "lc-menu")).toEqual({ shown: true, exiting: true })
    })

    // The pointer enters and leaves through synthetic events, and the tooltip is read in the task
    // right after the one its close delay ends in.
    test("a tooltip fades out when it closes", async ({ page }) => {
      await visit(page, "components/tooltip")
      await page.mouse.move(2, 2)
      const content = ".lc-tooltip > [data-slot=tooltip-content]"
      await page.evaluate(() => {
        const trigger = document.querySelector(".lc-tooltip > *")
        trigger.dispatchEvent(
          new MouseEvent("mouseover", { bubbles: true, relatedTarget: document.body }),
        )
      })
      await expect(page.locator(content).first()).toBeVisible()
      await settled(page)
      const exit = await page.evaluate(
        (content) =>
          new Promise((resolve) => {
            const element = document.querySelector(content)
            const trigger = element.parentElement.firstElementChild
            trigger.dispatchEvent(
              new MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body }),
            )
            setTimeout(() => {
              const style = getComputedStyle(element)
              resolve({
                shown: style.display !== "none" && style.visibility !== "hidden",
                exiting: element
                  .getAnimations()
                  .some((animation) =>
                    ["opacity", "transform"].includes(animation.transitionProperty),
                  ),
              })
            }, 100)
          }),
        content,
      )
      expect(exit).toEqual({ shown: true, exiting: true })
    })

    // An overlay opened again as it leaves calls its exit off and stays, past the time the exit
    // would have ended, then closes again through a whole exit of its own.
    test.describe("an overlay opened again as it leaves", () => {
      const pastExit = (page) =>
        page.waitForFunction(() => performance.now() - window.reopenedAt > 600)
      const state = (page, selector) =>
        page.evaluate((selector) => {
          const element = document.querySelector(selector)
          return {
            open: element.matches("[open], :popover-open"),
            closing: element.hasAttribute("data-closing"),
            opacity: getComputedStyle(element).opacity,
          }
        }, selector)
      // Closes, opens again two frames into the exit, and notes when. how: the dialog's
      // showModal(), openDialog, or the menu's controller.
      const reopen = (page, selector, how) =>
        page.evaluate(
          ({ selector, how }) =>
            new Promise((resolve) => {
              const element = document.querySelector(selector)
              const menu =
                how === "menu" &&
                window.Stimulus.getControllerForElementAndIdentifier(
                  element.closest('[data-controller~="lc-menu"]'),
                  "lc-menu",
                )
              menu ? menu.close() : element.close()
              requestAnimationFrame(() =>
                requestAnimationFrame(async () => {
                  if (menu) menu.open()
                  else if (how === "showModal()") element.showModal()
                  else (await import("lostcoords/ui/helpers/dialog")).openDialog(element)
                  window.reopenedAt = performance.now()
                  resolve()
                }),
              )
            }),
          { selector, how },
        )

      for (const how of ["showModal()", "openDialog"]) {
        test(`a dialog shown again with ${how} stays open`, async ({ page }) => {
          await visit(page, "components/dialog")
          await openSheet(page)
          await reopen(page, sheet, how)
          await pastExit(page)
          await settled(page, sheet)
          expect(await state(page, sheet)).toEqual({ open: true, closing: false, opacity: "1" })
          await page.keyboard.press("Escape")
          await expect.poll(() => isOpen(page)).toBe(false)
        })
      }

      test("a menu opened again stays open", async ({ page }) => {
        await visit(page, "components/menu")
        const trigger = page.locator('[data-controller~="lc-menu"] button').first()
        await trigger.click()
        const panel = '[data-controller~="lc-menu"] [popover]'
        await expect(page.locator(panel).first()).toBeVisible()
        await settled(page)
        await reopen(page, panel, "menu")
        await pastExit(page)
        await settled(page)
        expect(await state(page, panel)).toEqual({ open: true, closing: false, opacity: "1" })
        await page.keyboard.press("Escape")
        await expect(page.locator(panel).first()).toBeHidden()
      })
    })
  })
})
