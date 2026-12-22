import { expect, settled, tab, test, visit } from "./support.js"

const sheet = (page) => page.locator("#example-0-sheet")
// The example's frame, which holds the sheet: scrolling the sheet into view would scroll the frame.
const frame = (page) => page.locator("#example-0 [data-example-preview] .transform-gpu")
const handle = (page) => sheet(page).getByRole("button", { name: "Resize the sheet" })
const body = (page) => sheet(page).locator("[data-slot=snap-sheet-body]")
// How much of the sheet shows above the bottom of its frame, in pixels.
const shown = (page) =>
  sheet(page).evaluate((element) => {
    const frame = element.parentElement.getBoundingClientRect()
    return Math.round(frame.bottom - element.getBoundingClientRect().top)
  })
// The example's rests: 6rem, 13rem and 22rem.
const REST = { peek: 96, half: 208, full: 352 }

// Each lc-snap-sheet:snap the sheet dispatches, in window.snaps.
const recordSnaps = (page) =>
  page.evaluate(() => {
    window.snaps = []
    document.addEventListener("lc-snap-sheet:snap", (event) => window.snaps.push(event.detail.snap))
  })

// A sheet of the app's own, added to the page: until: :lg, at the screen's bottom edge.
const addSheet = (page, { until = "lg", snap = "half" } = {}) =>
  page.evaluate(
    ({ until, snap }) => {
      const element = document.createElement("div")
      element.id = "added-sheet"
      element.className = `lc-snap-sheet lc-snap-sheet--until-${until}`
      element.dataset.controller = "lc-snap-sheet"
      element.dataset.snap = snap
      element.style.cssText = "--lc-snap-sheet-peek: 5rem; --lc-snap-sheet-half: 12rem"
      element.innerHTML = `<button type="button" data-slot="snap-sheet-handle" aria-label="Resize"></button>
        <div class="lc-snap-sheet-body" data-slot="snap-sheet-body"><p>Results</p></div>`
      document.body.append(element)
      return new Promise((resolve) => {
        const connected = () =>
          window.Stimulus.getControllerForElementAndIdentifier(element, "lc-snap-sheet")
            ? resolve()
            : requestAnimationFrame(connected)
        connected()
      })
    },
    { until, snap },
  )

test.describe("a snap sheet", () => {
  test.use({ reducedMotion: "reduce" })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/snap_sheet")
    await frame(page).scrollIntoViewIfNeeded()
  })

  test("rests at the height its data-snap names", async ({ page }) => {
    await expect(sheet(page)).toHaveAttribute("data-snap", "peek")
    expect(await shown(page)).toBe(REST.peek)
  })

  // lc-snap-sheet:settle is the page's way in: settleSheet dispatches it, from a script.
  test("lc-snap-sheet:settle moves it to the rest named, only from the rests allowed", async ({
    page,
  }) => {
    await page.evaluate(async () => {
      const { settleSheet } = await import("lostcoords/ui/helpers/snap_sheet")
      const sheet = document.querySelector("#example-0-sheet")
      window.settled = [
        settleSheet(sheet, "full", { from: "half" }),
        settleSheet(sheet, "half", { from: ["peek", "full"] }),
      ]
    })
    expect(await page.evaluate(() => window.settled)).toEqual([false, true])
    await expect(sheet(page)).toHaveAttribute("data-snap", "half")
  })

  test("its handle steps up through the rests and back to the lowest", async ({ page }) => {
    await recordSnaps(page)
    for (const snap of ["half", "full", "peek"]) {
      await handle(page).click()
      await expect(sheet(page)).toHaveAttribute("data-snap", snap)
      expect(await shown(page)).toBe(REST[snap])
    }
    expect(await page.evaluate(() => window.snaps)).toEqual(["half", "full", "peek"])
  })

  test("Enter or Space on its handle steps too", async ({ page }) => {
    await handle(page).focus()
    await page.keyboard.press("Enter")
    await expect(sheet(page)).toHaveAttribute("data-snap", "half")
    await page.keyboard.press("Space")
    await expect(sheet(page)).toHaveAttribute("data-snap", "full")
  })

  test("the arrow keys, Home and End on its handle move between the rests", async ({ page }) => {
    await handle(page).focus()
    for (const [key, snap] of [
      ["ArrowUp", "half"],
      ["ArrowUp", "full"],
      ["ArrowUp", "full"],
      ["ArrowDown", "half"],
      ["End", "full"],
      ["Home", "peek"],
    ]) {
      await page.keyboard.press(key)
      await expect(sheet(page)).toHaveAttribute("data-snap", snap)
    }
  })

  test("its handle is collapsed at the lowest rest and expanded above it, and a rest the visitor chose is announced", async ({
    page,
  }) => {
    await expect(handle(page)).toHaveAttribute("aria-expanded", "false")
    await handle(page).click()
    await expect(handle(page)).toHaveAttribute("aria-expanded", "true")
    await expect(page.locator("#lc-toast-live-polite")).toHaveText("Sheet at half height")
    await handle(page).focus()
    await page.keyboard.press("End")
    await expect(page.locator("#lc-toast-live-polite")).toHaveText("Sheet at full height")
    await page.keyboard.press("Home")
    await expect(handle(page)).toHaveAttribute("aria-expanded", "false")
    // The announcement lands a beat after the rest: clearing before it did would find it written
    // over the empty region below.
    await expect(page.locator("#lc-toast-live-polite")).toHaveText("Sheet at peek height")
    // A script's settle is the page's own doing: nothing is said.
    await page.evaluate(() => {
      document.querySelector("#lc-toast-live-polite").textContent = ""
    })
    await sheet(page).getByRole("button", { name: "Show all" }).click()
    await expect(sheet(page)).toHaveAttribute("data-snap", "full")
    await expect(page.locator("#lc-toast-live-polite")).toHaveText("")
  })

  test("a mouse drag by the handle lands on the nearest rest", async ({ page }) => {
    const box = await handle(page).boundingBox()
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y - 100, { steps: 8 })
    await expect.poll(() => shown(page)).toBeGreaterThan(REST.peek + 80)
    // Held still before the lift, so no fling carries it past half.
    const still = await page.evaluate(() => performance.now())
    await page.waitForFunction((since) => performance.now() - since > 100, still)
    await page.mouse.up()
    await expect(sheet(page)).toHaveAttribute("data-snap", "half")
    await settled(page)
    expect(await shown(page)).toBe(REST.half)
  })

  test("a settle action takes its rest from a param", async ({ page }) => {
    await sheet(page).getByRole("button", { name: "Show all" }).click()
    await expect(sheet(page)).toHaveAttribute("data-snap", "full")
    expect(await shown(page)).toBe(REST.full)
  })

  test("a settle action with a from param moves the sheet only from those rests", async ({
    page,
  }) => {
    await sheet(page).evaluate((element) => {
      const button = document.createElement("button")
      button.type = "button"
      button.textContent = "Lower"
      button.dataset.action = "lc-snap-sheet#settle"
      button.dataset.lcSnapSheetSnapParam = "peek"
      button.dataset.lcSnapSheetFromParam = "half"
      element.prepend(button)
    })
    const lower = sheet(page).getByRole("button", { name: "Lower" })
    await sheet(page).evaluate((element) => {
      element.dataset.snap = "full"
    })
    await lower.click()
    await expect(sheet(page)).toHaveAttribute("data-snap", "full")
    await sheet(page).evaluate((element) => {
      element.dataset.snap = "half"
    })
    await lower.click()
    await expect(sheet(page)).toHaveAttribute("data-snap", "peek")
  })

  test("a Tab into its body opens it fully", async ({ page }) => {
    await sheet(page).getByRole("button", { name: "Show all" }).focus()
    await tab(page)
    await expect(body(page).locator(":focus")).toHaveCount(1)
    await expect(sheet(page)).toHaveAttribute("data-snap", "full")
  })

  // Browsers mark a script's focus :focus-visible after any key, as on a new page's heading.
  test("a script's focus on an element a Tab can't reach leaves it where it is", async ({
    page,
  }) => {
    await sheet(page).getByRole("button", { name: "Show all" }).focus()
    await tab(page, { shift: true })
    await expect(handle(page)).toBeFocused()
    await body(page).evaluate((element) => {
      const heading = element.querySelector("a")
      heading.tabIndex = -1
      heading.focus()
    })
    expect(
      await body(page).evaluate((element) => element.querySelector(":focus-visible")),
    ).not.toBe(null)
    await expect(sheet(page)).toHaveAttribute("data-snap", "peek")
  })

  test("its body scrolls only at full", async ({ page }) => {
    expect(await body(page).evaluate((element) => getComputedStyle(element).overflowY)).toBe(
      "hidden",
    )
    await sheet(page).getByRole("button", { name: "Show all" }).click()
    expect(await body(page).evaluate((element) => getComputedStyle(element).overflowY)).toBe("auto")
  })

  test("a Turbo refresh keeps the rest the visitor chose", async ({ page }) => {
    await handle(page).click()
    const kept = await sheet(page).evaluate((element) => {
      const event = new CustomEvent("turbo:before-morph-attribute", {
        bubbles: true,
        cancelable: true,
        detail: { attributeName: "data-snap", mutationType: "updated" },
      })
      element.dispatchEvent(event)
      return event.defaultPrevented
    })
    expect(kept).toBe(true)
  })

  test("a visit's new sheet starts at this one's rest", async ({ page }) => {
    await handle(page).click()
    await expect(sheet(page)).toHaveAttribute("data-snap", "half")
    const from = await sheet(page).evaluate((element) => {
      const newBody = document.createElement("body")
      const next = element.cloneNode(false)
      next.dataset.snap = "peek"
      next.removeAttribute("style")
      newBody.append(next)
      document.dispatchEvent(new CustomEvent("turbo:before-render", { detail: { newBody } }))
      return next.style.getPropertyValue("--_lc-snap-sheet-from")
    })
    expect(from).toBe("var(--_lc-snap-sheet-half)")
  })

  test("a morph's render leaves the new sheet alone", async ({ page }) => {
    const from = await sheet(page).evaluate((element) => {
      const newBody = document.createElement("body")
      const next = element.cloneNode(false)
      newBody.append(next)
      document.dispatchEvent(
        new CustomEvent("turbo:before-render", { detail: { newBody, renderMethod: "morph" } }),
      )
      return next.style.getPropertyValue("--_lc-snap-sheet-from")
    })
    expect(from).toBe("")
  })

  test("settleSheet moves the sheet to a rest, only from the rests in from", async ({ page }) => {
    const settle = (rest, from) =>
      sheet(page).evaluate(
        async (element, [rest, from]) => {
          const { settleSheet } = await import("lostcoords/ui/helpers/snap_sheet")
          return settleSheet(element, rest, { from })
        },
        [rest, from],
      )
    await recordSnaps(page)
    expect(await settle("half", "full")).toBe(false)
    await expect(sheet(page)).toHaveAttribute("data-snap", "peek")
    expect(await settle("half", ["peek", "full"])).toBe(true)
    await expect(sheet(page)).toHaveAttribute("data-snap", "half")
    expect(await shown(page)).toBe(REST.half)
    expect(await settle("full")).toBe(true)
    expect(await settle("nowhere")).toBe(false)
    expect(await page.evaluate(() => window.snaps)).toEqual(["half", "full"])
  })

  test("the published helpers read its layout and its rest", async ({ page }) => {
    const read = await sheet(page).evaluate(async (element) => {
      const { isDrawnAsSheet, restingHeight } = await import("lostcoords/ui/helpers/snap_sheet")
      const drag = await import("lostcoords/ui/helpers/drag")
      return {
        drawn: isDrawnAsSheet(element),
        rest: Math.round(restingHeight(element)),
        drag: ["trackDrag", "rubberBand", "nearest", "project", "pace", "sheetDuration"].every(
          (name) => typeof drag[name] === "function",
        ),
      }
    })
    expect(read).toEqual({ drawn: true, rest: REST.peek, drag: true })
  })
})

// A maps-style sheet is not modal: the page behind it, the map, takes taps and drags at every rest,
// and nothing dims or goes inert, full included.
test.describe("a snap sheet over a page", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 390, height: 760 } })

  for (const snap of ["peek", "half", "full"]) {
    test(`leaves the page behind interactive at ${snap}`, async ({ page }) => {
      await visit(page, "components/snap_sheet")
      await addSheet(page, { snap })
      await page.evaluate(() => {
        const map = document.createElement("button")
        map.id = "map-behind"
        map.style.cssText =
          "position: fixed; inset: 100px auto auto 0; inline-size: 12px; block-size: 150px; z-index: 0"
        map.onclick = () => {
          window.mapTapped = true
        }
        document.body.append(map)
      })
      // At full the sheet covers the screen: nothing of the page is left to tap.
      if (snap !== "full") {
        await page.locator("#map-behind").click({ position: { x: 6, y: 50 } })
        expect(await page.evaluate(() => window.mapTapped)).toBe(true)
      }
      expect(await page.locator("#map-behind").evaluate((map) => map.closest("[inert]"))).toBe(null)
      expect(await page.locator("dialog[open]").count()).toBe(0)
    })
  }
})

test.describe("a snap sheet with until: :lg", () => {
  test.use({ reducedMotion: "reduce" })

  test("editing in a popover leaves the sheet at its chosen rest @LCUI-190-popover", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await visit(page, "components/snap_sheet")
    await addSheet(page)
    const added = page.locator("#added-sheet")
    await added.locator("[data-slot=snap-sheet-body]").evaluate((body) => {
      body.innerHTML = `<input aria-label="Search">
        <button popovertarget="save">Save</button>
        <div popover id="save"><input aria-label="List name"></div>`
    })
    const trigger = added.getByRole("button", { name: "Save" })
    const field = added.getByLabel("List name")
    await trigger.click()
    await field.fill("Weekend")
    await expect(field).toBeFocused()
    await expect(added).toHaveAttribute("data-snap", "half")
    await trigger.click()
    await expect(field).toBeHidden()
    await expect(added).toHaveAttribute("data-snap", "half")

    // A field in the sheet itself still needs the extra room. Passing focus
    // straight into the popover should release that room.
    await added.getByLabel("Search").focus()
    await expect(added).toHaveAttribute("data-snap", "full")
    await field.evaluate((input) => input.parentElement.showPopover())
    await field.focus()
    await expect(added).toHaveAttribute("data-snap", "half")
    await expect(field).toHaveValue("Weekend")
  })

  test("is a sheet on the bottom edge below lg", async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 700 })
    await visit(page, "components/snap_sheet")
    await addSheet(page)
    const added = page.locator("#added-sheet")
    const layout = await added.evaluate(async (element) => {
      const { isDrawnAsSheet } = await import("lostcoords/ui/helpers/snap_sheet")
      const rect = element.getBoundingClientRect()
      return {
        position: getComputedStyle(element).position,
        shown: Math.round(innerHeight - rect.top),
        drawn: isDrawnAsSheet(element),
      }
    })
    expect(layout).toEqual({ position: "fixed", shown: 192, drawn: true })
    await expect(added.getByRole("button", { name: "Resize" })).toBeVisible()
  })

  test("is a plain element from lg up, whose handle and drag are gone", async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 700 })
    await visit(page, "components/snap_sheet")
    await addSheet(page)
    const added = page.locator("#added-sheet")
    const layout = await added.evaluate(async (element) => {
      const { isDrawnAsSheet } = await import("lostcoords/ui/helpers/snap_sheet")
      return { position: getComputedStyle(element).position, drawn: isDrawnAsSheet(element) }
    })
    expect(layout).toEqual({ position: "static", drawn: false })
    await expect(added.getByRole("button", { name: "Resize" })).toBeHidden()
    // A settle action does nothing where it isn't a sheet.
    await added.evaluate((element) => {
      const button = document.createElement("button")
      button.dataset.action = "lc-snap-sheet#settle"
      button.dataset.lcSnapSheetSnapParam = "full"
      button.textContent = "Open"
      element.append(button)
      button.click()
    })
    await expect(added).toHaveAttribute("data-snap", "half")
  })
})

test.describe("a snap sheet by touch", () => {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "touch input through the DevTools protocol",
  )
  test.use({ hasTouch: true, reducedMotion: "reduce" })

  const swipe = async (page, from, by) => {
    const client = await page.context().newCDPSession(page)
    const touch = (type, y) =>
      client.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x: Math.round(from.x), y: Math.round(y) }],
      })
    await touch("touchStart", from.y)
    for (let step = 1; step <= 10; step++) await touch("touchMove", from.y + (by * step) / 10)
    await touch("touchEnd")
  }

  test("a swipe up on its body below full moves the sheet, not the body", async ({ page }) => {
    await visit(page, "components/snap_sheet")
    await frame(page).scrollIntoViewIfNeeded()
    await handle(page).click()
    await expect(sheet(page)).toHaveAttribute("data-snap", "half")
    const box = await body(page).boundingBox()
    // Short of full: a push that goes on past it scrolls the body from there (sheet_drag.spec.js).
    await swipe(page, { x: box.x + box.width / 2, y: box.y + 30 }, -90)
    await expect(sheet(page)).toHaveAttribute("data-snap", "full")
    expect(await body(page).evaluate((element) => element.scrollTop)).toBe(0)
  })

  test("at full a swipe up on its body scrolls the body and leaves the sheet", async ({ page }) => {
    await visit(page, "components/snap_sheet")
    await frame(page).scrollIntoViewIfNeeded()
    await sheet(page).getByRole("button", { name: "Show all" }).click()
    await expect(sheet(page)).toHaveAttribute("data-snap", "full")
    const box = await body(page).boundingBox()
    await swipe(page, { x: box.x + box.width / 2, y: box.y + box.height - 20 }, -150)
    await expect.poll(() => body(page).evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
    await expect(sheet(page)).toHaveAttribute("data-snap", "full")
  })
})
