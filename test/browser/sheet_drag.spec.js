import { expect, settled, test, visit } from "./support.js"

// How a phone sheet follows a finger, measured on real touch input (the DevTools protocol's
// touch events, which Chromium turns into the touches a phone sends). The research behind the
// numbers: a sheet's edge stays under the finger from the first frame the drag begins, with a
// slop no bigger than 10px, moves by transform, and lands where the release's speed projects it.
test.describe("a sheet by touch", () => {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "touch input through the DevTools protocol",
  )
  test.use({
    viewport: { width: 390, height: 760 },
    hasTouch: true,
    isMobile: true,
  })

  const SLOP = 10

  // Everything a spec asks of a drag: the finger and the edge, once a frame after the sheet has
  // had its turn, from the press to the lift.
  const watch = (page, edge) =>
    page.evaluate((edge) => {
      const trace = (window.trace = { frames: [], down: null, edge0: null, finger: 0 })
      const element = document.querySelector(edge)
      const top = () => element.getBoundingClientRect().top
      document.addEventListener(
        "pointerdown",
        (event) => {
          trace.down = trace.finger = event.clientY
          trace.touch = 0
          trace.edge0 = top()
        },
        true,
      )
      document.addEventListener("pointermove", (event) => (trace.finger = event.clientY), true)
      document.addEventListener(
        "touchmove",
        (event) => {
          trace.touch = event.touches[0].clientY - trace.down
        },
        { capture: true, passive: true },
      )
      document.addEventListener("pointerup", () => (trace.up = true), true)
      document.addEventListener("pointercancel", () => (trace.cancelled = true), true)
      // The sample is a task after the frame, once the sheet's own animation frame has run.
      const channel = new MessageChannel()
      let finger = 0
      let touch = 0
      channel.port1.onmessage = () => {
        if (trace.down === null || trace.up) return
        trace.frames.push({
          finger,
          touch,
          edge: top() - trace.edge0,
          size: element.style.blockSize,
          transition: element.style.transition,
        })
      }
      const frame = () => {
        finger = trace.finger - trace.down
        touch = trace.touch
        channel.port2.postMessage(0)
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    }, edge)

  const trace = (page) => page.evaluate(() => window.trace)

  // Time as a finger has it: a move a frame, and a rest of so many milliseconds.
  const frames = (page, count = 1) =>
    page.evaluate(
      (count) =>
        new Promise((resolve) => {
          const next = () => (--count > 0 ? requestAnimationFrame(next) : resolve())
          requestAnimationFrame(next)
        }),
      count,
    )
  const still = async (page, ms) => {
    const since = await page.evaluate(() => performance.now())
    await page.waitForFunction(([since, ms]) => performance.now() - since >= ms, [since, ms])
  }

  // One finger: down at (x, y), a move a frame to y + by in `steps`, then on by `back` in as many,
  // still for `hold` ms. `held` runs with the finger still down, after the hold, and `turned`
  // between the two legs.
  const swipe = async (
    page,
    {
      x = 195,
      y,
      by,
      back = 0,
      steps = 20,
      hold = 0,
      wait = 2,
      flick = false,
      held,
      turned,
      pauseAt,
    },
  ) => {
    const client = await page.context().newCDPSession(page)
    // A flick has a specific velocity. Supply its event times so the time
    // spent waiting for a busy test worker cannot turn it into a slow drag.
    const start = Date.now() / 1000
    let frame = 0
    const touch = (type, at) =>
      client.send("Input.dispatchTouchEvent", {
        type,
        timestamp: flick ? start + frame++ / 60 : undefined,
        touchPoints: type === "touchEnd" ? [] : [{ x, y: Math.round(at), id: 1 }],
      })
    await touch("touchStart", y)
    if (wait) await frames(page, wait)
    for (let step = 1; step <= steps; step++) {
      await touch("touchMove", y + (by * step) / steps)
      if (!flick) await frames(page, step === pauseAt ? 5 : 1)
    }
    await turned?.()
    for (let step = 1; back && step <= steps; step++) {
      await touch("touchMove", y + by + (back * step) / steps)
      if (!flick) await frames(page)
    }
    if (hold) await still(page, hold)
    await held?.()
    await touch("touchEnd")
  }

  // The colours the screen shows down a column of pixels, from y to the bottom edge: what is
  // painted, whatever element paints it.
  const column = async (page, x, y) => {
    const { height } = page.viewportSize()
    const shot = await page.screenshot({ clip: { x, y, width: 1, height: height - y } })
    return page.evaluate(
      async (data) => {
        const bitmap = await createImageBitmap(await (await fetch(data)).blob())
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
        const context = canvas.getContext("2d")
        context.drawImage(bitmap, 0, 0)
        const { data: pixels } = context.getImageData(0, 0, 1, bitmap.height)
        const colours = new Set()
        for (let at = 0; at < pixels.length; at += 4)
          colours.add(pixels.slice(at, at + 3).join(","))
        return [...colours]
      },
      `data:image/png;base64,${shot.toString("base64")}`,
    )
  }

  // A sheet's surface is one colour down both of its sides, from under its round corners to the
  // bottom of the screen: no line down an edge, and no page under it.
  const expectOneSurface = async (page, locator) => {
    const { edge, width } = await locator.evaluate((element) => ({
      edge:
        element.getBoundingClientRect().top +
        Number.parseFloat(getComputedStyle(element).borderTopLeftRadius),
      width: innerWidth,
    }))
    const from = Math.ceil(edge) + 2
    const columns = [
      await column(page, 6, from),
      await column(page, 0, from),
      await column(page, width - 1, from),
    ]
    // Within a step of one colour: Chromium dithers a gradient's first column by 1 in 255.
    const [surface] = columns[0].map((colour) => colour.split(",").map(Number))
    for (const colours of columns)
      for (const colour of colours)
        for (const [channel, value] of colour.split(",").entries())
          expect(
            Math.abs(value - surface[channel]),
            `${colour} in a surface of ${surface}`,
          ).toBeLessThanOrEqual(1)
  }

  // The frames after the finger has travelled further than the slop: the sheet has begun.
  const afterSlop = (frames) => {
    const begun = frames.findIndex((frame) => Math.abs(frame.finger) > SLOP)
    return begun < 0 ? [] : frames.slice(begun)
  }

  // Where the sheet's edge is, from the top of the screen.
  const top = (locator) => locator.evaluate((element) => element.getBoundingClientRect().top)

  test.describe("a snap sheet", () => {
    const sheet = (page) => page.locator("#drag-sheet")

    test.beforeEach(async ({ page }) => {
      await visit(page, "components/snap_sheet")
      await page.evaluate(async () => {
        const element = document.createElement("div")
        element.id = "drag-sheet"
        element.className = "lc-snap-sheet lc-snap-sheet--until-lg"
        element.dataset.controller = "lc-snap-sheet"
        element.dataset.snap = "peek"
        element.innerHTML = `<button type="button" data-slot="snap-sheet-handle" aria-label="Resize"></button>
          <div class="lc-snap-sheet-body" data-slot="snap-sheet-body">${Array.from({ length: 40 }, (_, index) => `<p style="padding:12px">Cafe ${index}</p>`).join("")}</div>`
        document.body.append(element)
        await new Promise((resolve) => {
          const connected = () =>
            window.Stimulus.getControllerForElementAndIdentifier(element, "lc-snap-sheet")
              ? resolve()
              : requestAnimationFrame(connected)
          connected()
        })
      })
      await settled(page)
      await watch(page, "#drag-sheet")
    })

    // On the body below full the sheet owns the touch: touch-action is none, so the first pixel of
    // the finger's path arrives, and the sheet catches up to it and stays on it.
    test("starts within the slop and keeps its edge on the finger", async ({ page }) => {
      await swipe(page, { y: 760 - 96 + 50, by: -120, steps: 40, hold: 200 })
      const { frames, cancelled } = await trace(page)
      expect(cancelled).toBeUndefined()
      const moving = frames.find((frame) => Math.abs(frame.edge) > 0.5)
      expect(Math.abs(moving.finger)).toBeLessThanOrEqual(SLOP)
      for (const frame of afterSlop(frames))
        expect(Math.abs(frame.edge - frame.finger)).toBeLessThanOrEqual(2)
      // Nothing between frames moves the layout or eases: only the transform changes.
      expect(new Set(afterSlop(frames).map((frame) => frame.size)).size).toBe(1)
      expect(new Set(afterSlop(frames).map((frame) => frame.transition))).toEqual(new Set(["none"]))
    })

    test("pulled up from full it stretches 56px at most and shows only sheet under it", async ({
      page,
    }) => {
      // A full rest with room over it to pull into.
      await sheet(page).evaluate((element) => {
        element.style.setProperty("--lc-snap-sheet-full", "400px")
        element.dataset.snap = "full"
      })
      await settled(page)
      const rest = await top(sheet(page))
      await expectOneSurface(page, sheet(page))
      await watch(page, "#drag-sheet")
      // By the handle, which is the sheet's at every rest.
      await swipe(page, {
        y: rest + 12,
        by: -300,
        steps: 40,
        hold: 200,
        held: () => expectOneSurface(page, sheet(page)),
      })
      const edges = (await trace(page)).frames.map((frame) => frame.edge)
      expect(Math.min(...edges)).toBeLessThan(-30)
      expect(Math.min(...edges)).toBeGreaterThanOrEqual(-56)
      await expect(sheet(page)).toHaveAttribute("data-snap", "full")
    })

    test("a slow lift in place lands on the nearest rest, and a fling on the projected one", async ({
      page,
    }) => {
      await swipe(page, { y: 760 - 96 + 50, by: -60, hold: 200 })
      await expect(sheet(page)).toHaveAttribute("data-snap", "peek")
      await swipe(page, { y: 760 - 96 + 50, by: -120, steps: 6 })
      await expect(sheet(page)).toHaveAttribute("data-snap", "half")
      await settled(page)
      expect(Math.round(760 - (await top(sheet(page))))).toBe(380)
    })

    // A flick is a release faster than 0.4px a millisecond: it goes to the next rest the way it was
    // flung even when its speed projects it back onto the rest it began at, and a slower lift of
    // the same length does not. (The protocol's events are too coarse to time a 30px flick, so the
    // choice is asked directly; the medium sheet below flicks by touch.)
    test("a short flick moves one rest, a slow lift of the same length does not", async ({
      page,
    }) => {
      const lands = (from, shown, velocity) =>
        page.evaluate(
          async ([from, shown, velocity]) => {
            const { landing } = await import("lostcoords/ui/helpers/drag")
            const rests = [96, 380, 738].map((height) => ({ height }))
            return rests.indexOf(landing(rests, rests[from], shown, velocity))
          },
          [from, shown, velocity],
        )
      expect(await lands(0, 126, -0.5)).toBe(1)
      expect(await lands(1, 350, 0.5)).toBe(0)
      expect(await lands(0, 126, -0.3)).toBe(0)
      expect(await lands(0, 126, 0.5)).toBe(0)
      expect(await lands(2, 700, -0.5)).toBe(2)
    })

    test("a drag on the body at full scrolls it, and pulls the sheet down only from its top", async ({
      page,
    }) => {
      await sheet(page).evaluate((element) => {
        element.dataset.snap = "full"
        element.querySelector(".lc-snap-sheet-body").scrollTop = 0
      })
      await settled(page)
      const edge = await top(sheet(page))
      const body = sheet(page).locator(".lc-snap-sheet-body")
      // Up: the body scrolls.
      await swipe(page, { y: 600, by: -200, hold: 200 })
      await expect.poll(() => body.evaluate((element) => element.scrollTop)).toBeGreaterThan(50)
      expect(await top(sheet(page))).toBe(edge)
      // Down with the body scrolled: the body scrolls back, the sheet stays.
      const scrolled = await body.evaluate((element) => element.scrollTop)
      await swipe(page, { y: 400, by: 100, hold: 200 })
      expect(await top(sheet(page))).toBe(edge)
      expect(await body.evaluate((element) => element.scrollTop)).toBeLessThan(scrolled)
      // Down at the top of the body: the sheet moves, and keeps its edge on the finger.
      await body.evaluate((element) => (element.scrollTop = 0))
      // A scrollable body follows touchmove. Chromium can report pointermove at 15px
      // while still withholding touchmove. Pause there to exercise that gap, then
      // check every frame, including the first move the sheet actually receives.
      await watch(page, "#drag-sheet")
      await swipe(page, { y: 400, by: 150, steps: 30, pauseAt: 3, hold: 200 })
      const { frames } = await trace(page)
      expect(Math.max(...frames.map((frame) => frame.edge))).toBeGreaterThan(100)
      for (const frame of frames) expect(Math.abs(frame.edge - frame.touch)).toBeLessThanOrEqual(2)
    })
  })

  // A touch the content's scroll took is the sheet's once the content is at its top and the finger
  // pulls on, and a sheet pushed up to its highest rest hands the rest of the push to its content.
  // Checked by hand too, in the iOS Simulator (18.2 and 26.5), where the browser's own bounce at
  // the top would move the content twice: the sheet turns it off for such a pull.
  test.describe("between the content's scroll and the sheet's drag, in one touch", () => {
    const scrollTop = (locator) => locator.evaluate((element) => element.scrollTop)
    const overscroll = (locator) => locator.evaluate((element) => element.style.overscrollBehaviorY)

    const open = async (page, id) => {
      await visit(page, "fixtures/sheets")
      const dialog = page.locator(`#${id}`)
      await dialog.evaluate((element) => element.showModal())
      await settled(page)
      await still(page, 100)
      return dialog
    }

    test("a dialog sheet's content pulled down to its top takes the sheet with it, and pushed back up scrolls again", async ({
      page,
    }) => {
      const dialog = await open(page, "long-form")
      const form = dialog.locator("form")
      const rest = await top(dialog)
      await form.evaluate((element) => (element.scrollTop = 80))
      let pulled
      await swipe(page, {
        y: 300,
        by: 260,
        back: -260,
        steps: 30,
        hold: 200,
        turned: async () => {
          await frames(page, 3)
          pulled = { top: await top(dialog), scrolled: await scrollTop(form) }
          // The scroller's own bounce is off while the touch pulls down.
          expect(await overscroll(form)).toBe("none")
        },
        held: async () => {
          // Back where the finger began: the sheet at its rest, never above it, and the content
          // scrolling under the same finger.
          expect(await top(dialog)).toBeCloseTo(rest, 0)
          expect(await scrollTop(form)).toBeGreaterThan(30)
        },
      })
      expect(pulled.scrolled).toBe(0)
      // 260px of finger: 80 of them the content's, less what the browser holds back as slop.
      expect(pulled.top - rest).toBeGreaterThan(120)
      expect(pulled.top - rest).toBeLessThanOrEqual(180)
      expect(await overscroll(form)).toBe("")
      expect(await dialog.evaluate((element) => element.open)).toBe(true)
    })

    test("a pull that only scrolls leaves the sheet where it is", async ({ page }) => {
      const dialog = await open(page, "long-form")
      const form = dialog.locator("form")
      const rest = await top(dialog)
      const end = await form.evaluate((element) => (element.scrollTop = element.scrollHeight))
      await swipe(page, { y: 300, by: 60, hold: 300 })
      expect(await top(dialog)).toBe(rest)
      const scrolled = await scrollTop(form)
      expect(scrolled).toBeLessThan(end)
      expect(scrolled).toBeGreaterThan(0)
    })

    test("a dialog sheet pushed up from medium grows to large, then scrolls its content, and glides on", async ({
      page,
    }) => {
      const dialog = await open(page, "list")
      const medium = await top(dialog)
      const large = await dialog.evaluate(
        (element) => innerHeight - Number.parseFloat(getComputedStyle(element).maxBlockSize),
      )
      await watch(page, "#list")
      const push = medium - large + 120
      // Lifted on the move: the content carries on from where the finger left it.
      await swipe(page, { y: medium + 40, by: -push, steps: 30 })
      await expect.poll(() => scrollTop(dialog)).toBeGreaterThan(140)
      await settled(page)
      // At its large detent and no higher: the push went on into the content.
      expect(await top(dialog)).toBeCloseTo(large, 0)
      const { frames: seen } = await trace(page)
      expect(Math.min(...seen.map((frame) => frame.edge))).toBeGreaterThanOrEqual(
        large - medium - 0.5,
      )
    })

    test("a dialog sheet held past large has scrolled by the rest of the push, and stays there", async ({
      page,
    }) => {
      const dialog = await open(page, "list")
      const medium = await top(dialog)
      const large = await dialog.evaluate(
        (element) => innerHeight - Number.parseFloat(getComputedStyle(element).maxBlockSize),
      )
      await swipe(page, { y: medium + 40, by: -(medium - large) - 120, steps: 30, hold: 300 })
      await settled(page)
      expect(await top(dialog)).toBeCloseTo(large, 0)
      const scrolled = await scrollTop(dialog)
      expect(scrolled).toBeGreaterThan(90)
      expect(scrolled).toBeLessThanOrEqual(120)
    })

    test("a snap sheet's body pulled down to its top takes the sheet with it", async ({ page }) => {
      await visit(page, "fixtures/sheets")
      await page.getByRole("button", { name: "Three heights" }).click()
      const sheet = page.locator("#results")
      const body = sheet.locator(".lc-snap-sheet-body")
      await sheet.evaluate((element) => (element.dataset.snap = "full"))
      await settled(page)
      await still(page, 100)
      const full = await top(sheet)
      await body.evaluate((element) => (element.scrollTop = 60))
      await swipe(page, {
        y: 400,
        by: 240,
        steps: 30,
        hold: 200,
        held: async () => {
          expect(await scrollTop(body)).toBe(0)
          expect((await top(sheet)) - full).toBeGreaterThan(120)
          expect(await overscroll(body)).toBe("none")
        },
      })
      expect(await overscroll(body)).toBe("")
    })

    test("a snap sheet pushed up from half opens fully, then scrolls its body", async ({
      page,
    }) => {
      await visit(page, "fixtures/sheets")
      await page.getByRole("button", { name: "Three heights" }).click()
      const sheet = page.locator("#results")
      const body = sheet.locator(".lc-snap-sheet-body")
      await settled(page)
      const half = await top(sheet)
      const full = await sheet.evaluate(
        (element) => innerHeight - element.getBoundingClientRect().height,
      )
      await swipe(page, {
        y: half + 200,
        by: -(half - full) - 100,
        steps: 30,
        hold: 200,
        held: async () => {
          expect(await top(sheet)).toBeCloseTo(full, 0)
          expect(await scrollTop(body)).toBeGreaterThan(70)
        },
      })
      await expect(sheet).toHaveAttribute("data-snap", "full")
    })
  })

  test.describe("a dialog sheet", () => {
    const open = async (page, selector) => {
      await visit(page, "components/dialog")
      const dialog = page.locator(selector).first()
      await dialog.evaluate((element) => element.showModal())
      await settled(page)
      await still(page, 100)
      return dialog
    }

    // What David's iPhone showed: a short sheet pulled up left the page showing under it, and a
    // second shape where it had been.
    test("a short sheet pulled up stretches 56px at most, never steps back, shows only sheet under it, and returns", async ({
      page,
    }) => {
      await visit(page, "fixtures/sheets")
      const dialog = page.locator("#plain")
      await dialog.evaluate((element) => element.showModal())
      await settled(page)
      await still(page, 100)
      const rest = await top(dialog)
      const height = await dialog.evaluate((element) => element.offsetHeight)
      await expectOneSurface(page, dialog)
      await watch(page, "#plain")
      // A pull twice the sheet's own height.
      await swipe(page, {
        y: rest + 40,
        by: -2 * height,
        steps: 40,
        hold: 200,
        held: () => expectOneSurface(page, dialog),
      })
      const { frames, cancelled } = await trace(page)
      expect(cancelled).toBeUndefined()
      const edges = frames.map((frame) => frame.edge)
      for (const [index, edge] of edges.entries())
        if (index > 0) expect(edge).toBeLessThanOrEqual(edges[index - 1] + 0.5)
      expect(Math.min(...edges)).toBeLessThan(-30)
      expect(Math.min(...edges)).toBeGreaterThanOrEqual(-56)
      await expect.poll(() => top(dialog)).toBeCloseTo(rest, 0)
      // A second drag starts where the sheet is, with no step.
      await watch(page, "#plain")
      await swipe(page, { y: rest + 40, by: -150, steps: 40, hold: 200 })
      const again = (await trace(page)).frames.map((frame) => frame.edge)
      for (const [index, edge] of again.entries())
        if (index > 0) expect(edge).toBeLessThanOrEqual(again[index - 1] + 0.5)
    })

    test("a sheet moves by its transform: no height and no transition while the finger is down", async ({
      page,
    }) => {
      const dialog = await open(page, '[data-lc-sheet-detents="medium large"]')
      const id = await dialog.getAttribute("id")
      const rest = await top(dialog)
      await watch(page, `#${id}`)
      await swipe(page, { y: rest + 40, by: -200, steps: 40, hold: 200 })
      const { frames } = await trace(page)
      expect(new Set(afterSlop(frames).map((frame) => frame.size)).size).toBe(1)
      expect(new Set(afterSlop(frames).map((frame) => frame.transition))).toEqual(new Set(["none"]))
      for (const frame of afterSlop(frames))
        expect(Math.abs(frame.edge - frame.finger)).toBeLessThanOrEqual(2)
    })

    test("a medium sheet's release goes to the detent its speed projects", async ({ page }) => {
      const dialog = await open(page, '[data-lc-sheet-detents="medium large"]')
      const medium = await top(dialog)
      // A slow lift of 60px stays at medium; a fling of 150px reaches large.
      await swipe(page, { y: medium + 40, by: -60, hold: 200 })
      await settled(page)
      expect(Math.abs((await top(dialog)) - medium)).toBeLessThan(1)
      // Timestamp both flings at 1px/ms. A faster downward fling would dismiss the sheet.
      await swipe(page, { y: medium + 40, by: -150, steps: 9, wait: 0, flick: true })
      await expect.poll(() => top(dialog)).toBeLessThan(medium - 100)
      await settled(page)
      const large = await top(dialog)
      // A fling down comes back to medium; a slow pull down by a little returns to large.
      await swipe(page, { y: large + 40, by: 40, hold: 200 })
      await settled(page)
      expect(Math.abs((await top(dialog)) - large)).toBeLessThan(1)
      await swipe(page, { y: large + 40, by: 200, steps: 12, wait: 0, flick: true })
      // At the first landing the height takes over from the drag transform.
      // Don't let a second transition slide the sheet back in from below.
      await expect.poll(() => top(dialog)).toBeCloseTo(medium, -1)
      await frames(page, 4)
      expect(await top(dialog)).toBeCloseTo(medium, -1)
      await settled(page)
      expect(await top(dialog)).toBeCloseTo(medium, 0)
    })

    test("a short flick up from medium goes to large", async ({ page }) => {
      const dialog = await open(page, '[data-lc-sheet-detents="medium large"]')
      const medium = await top(dialog)
      await swipe(page, { y: medium + 40, by: -30, steps: 2, wait: 0, flick: true })
      await expect.poll(() => top(dialog)).toBeLessThan(medium - 100)
    })

    test("a fling down closes it", async ({ page }) => {
      const dialog = await open(page, "#example-0-dialog")
      const rest = await top(dialog)
      await swipe(page, { y: rest + 40, by: 150, steps: 6 })
      await expect.poll(() => dialog.evaluate((element) => element.open)).toBe(false)
    })
  })
})
