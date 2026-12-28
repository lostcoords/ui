import { readFileSync } from "node:fs"
import { composition } from "./ime.js"
import { expect, ready, settled, test, visit } from "./support.js"

// Phone inputs from fixtures/sheets, reduced by sheet_trace.js. Keep regressions
// alongside the signed-off Brave B5 forward and Safari B3 submit and B9 Kana
// runs. Simulator B5 covers the full return trip through all eight fields.
// Brave B3 uses the repeat run through blur and the original dismissal,
// since the repeat recording stopped 3px before the viewport finished growing.
const recordings = JSON.parse(
  readFileSync(new URL("./sheet_keyboard_traces.json", import.meta.url)),
)

// Brave and Android with resizes-content shrink the fixed containing block.
// Give the frame the recorded layout height so fixed boxes really resize.
// Safari only pans the visible part. Reproduce its DOM rects relative to the
// visible area so the controller and the assertions see the same coordinates.
async function openPhone(page, id, height, width = 440) {
  await page.route("**/phone.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<iframe name="phone" src="/fixtures/sheets.html" width="${width}" height="${height}" style="border:0"></iframe>`,
    }),
  )
  await page.goto("/phone.html")
  const phone = page.frame({ name: "phone" })
  await ready(phone)
  await phone.locator(id === "results" ? "#snap-open" : `[data-lc-dialog-open="${id}"]`).click()
  const sheet = phone.locator(`#${id}`)
  await expect(sheet).toBeVisible()
  await settled(phone)
  return sheet
}

// Dispatch before the frame that consumes a resize and measure after it. A slow
// worker can miss a whole transition or two focus changes in one wall-clock frame.
// Step the sheet's real Web Animations on the trace clock. Native scrolling still
// needs real time, but even a late paint must stop at the next recorded event.
async function replay(sheet, { browser, steps }) {
  const viewport = window.visualViewport
  if (browser === "Safari") {
    const rect = Element.prototype.getBoundingClientRect
    Element.prototype.getBoundingClientRect = function () {
      const { x, y, width, height } = rect.call(this)
      return new DOMRect(x, y - window.scrollY, width, height)
    }
  }
  const frames = []
  const note = sheet.querySelector("#notes-body")
  let composing = false
  let submitted = false
  sheet.addEventListener("submit", () => {
    submitted = true
  })

  function apply([, action, value, extra = 0, scrollY = extra]) {
    if (typeof action === "number") {
      const pan = viewport.offsetTop !== extra
      const resized = viewport.height !== action
      const layout = window.innerHeight !== value
      const scrolled = window.scrollY !== scrollY
      if (browser === "Safari")
        Object.defineProperty(window, "scrollY", { configurable: true, value: scrollY })
      if (layout && browser !== "Safari") window.frameElement.height = value
      Object.defineProperty(window, "innerHeight", { configurable: true, value })
      for (const [key, n] of Object.entries({ height: action, offsetTop: extra, pageTop: extra })) {
        Object.defineProperty(viewport, key, { configurable: true, value: n })
      }
      if (resized) viewport.dispatchEvent(new Event("resize"))
      if (scrolled) window.dispatchEvent(new Event("scroll"))
      if (pan) {
        viewport.dispatchEvent(new Event("scroll"))
        // Chrome can pan every frame without scrolling the page. Sample before
        // the next animation callback too, as the phone recorder does.
        if (browser === "Android") sample(ms)
      }
      if (layout && browser !== "Safari") window.dispatchEvent(new Event("resize"))
    } else if (action === "tap") {
      const target = document.getElementById(value)
      const finger = { identifier: 1, target, clientY: extra, clientX: 150 }
      for (const type of ["touchstart", "touchend"]) {
        const touches = type === "touchstart" ? [finger] : []
        const event = new Event(type, { bubbles: true, cancelable: true })
        target.dispatchEvent(
          Object.assign(event, { touches, targetTouches: touches, changedTouches: [finger] }),
        )
      }
      // Synthetic touch events do not produce the browser's native click.
      if (document.activeElement !== target) {
        target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, clientY: extra }))
        target.focus({ preventScroll: true })
      }
    } else if (action === "focus") {
      document.getElementById(value).focus({ preventScroll: true })
    } else if (action === "submit") {
      sheet.querySelector('[type="submit"]').click()
    } else if (action === "blur") {
      document.activeElement.blur()
    } else {
      composing = action === "compositionstart"
      if (!composing)
        document.activeElement.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true }),
        )
      document.activeElement.dispatchEvent(new CompositionEvent(action, { bubbles: true }))
    }
  }

  function sample(ms) {
    const { top, bottom, width } = sheet.getBoundingClientRect()
    const field = sheet.querySelector("input:focus, textarea:focus")
    const y = browser === "Safari" ? 0 : viewport.offsetTop
    if (sheet.dataset.snap) {
      frames.push({
        ms,
        top: top - y,
        bottom: bottom - y,
        width,
        field: field?.id,
        keyboard: viewport.height,
        snap: sheet.dataset.snap,
        fieldBottom: field?.getBoundingClientRect().bottom - y,
      })
      return
    }
    const toolbar = sheet.querySelector('[data-slot="sheet-header"]')
    const header = toolbar.getBoundingClientRect()
    const button = toolbar.querySelector('[type="submit"]')
    const action = button.getBoundingClientRect()
    frames.push({
      ms,
      top: top - y,
      bottom: bottom - y,
      width,
      scroll: sheet.querySelector("form").scrollTop,
      keyboard: viewport.height,
      field: field?.id,
      label: field?.labels[0].getBoundingClientRect().top - y,
      fieldTop: field?.getBoundingClientRect().top - y,
      noteTop: note?.getBoundingClientRect().top - y,
      fieldBottom: field?.getBoundingClientRect().bottom - y,
      header: header.bottom - y,
      action: action.top - y,
      actionInset: button.offsetTop,
      actionBottom: action.bottom - y,
      open: sheet.open,
      composing,
      submitted,
    })
  }
  const tick = 1000 / 60
  const end = steps.at(-1)[0] + 300
  let previous = await new Promise(requestAnimationFrame)
  sample(0)
  let ms = 0
  let index = 0
  do {
    while (index < steps.length && steps[index][0] <= ms) apply(steps[index++])
    const now = await new Promise(requestAnimationFrame)
    const next = steps[index]?.[0] ?? end
    let elapsed = Math.min(now - previous, next - ms)
    previous = now
    for (const motion of sheet.getAnimations()) {
      if (motion.playState === "finished") continue
      elapsed = Math.min(tick, next - ms)
      if (motion.playState === "running") {
        motion.pause()
        motion.currentTime = 0
      }
      const time = motion.currentTime + elapsed
      if (time >= motion.effect.getComputedTiming().endTime) motion.finish()
      else motion.currentTime = time
    }
    ms += elapsed
    sample(ms)
  } while (ms < end)
  return frames
}

function oneWay(values) {
  const reversal = values.findIndex((value, i) => i > 0 && value < values[i - 1] - 0.1)
  expect(reversal, `Direction changed at frame ${reversal} in ${values.join(", ")}`).toBe(-1)
}

const checks = {
  snap: "Search expands once and returns to the chosen height",
  W2: "tap keeps a split amount clear through both viewport pans",
  B1: "a high field needs no scrolling",
  B2: "a covered field clears the keyboard in one scroll with Save pinned",
  B3: "Title expands the sheet once before Note",
  B4: "a short form rides up and back without overshooting",
  B5: "the keyboard arrows keep every field and label in view",
  B6: "the tapped line of a tall Note just clears the keyboard",
  B9: "Japanese composition and confirmation keep the form still and open",
}

for (const [browser, scenarios] of Object.entries(recordings)) {
  test.describe(`phone sheets, ${browser} (B7 dismissal and B8 width throughout)`, () => {
    for (const [scenario, steps] of Object.entries(scenarios)) {
      const [check] = scenario.split(" ")
      const title =
        scenario === "B3 submit" ? "Save slides out with the keyboard up" : checks[check]
      const issue =
        check === "W2" || scenario === "B2 accessory" ? 157 : browser === "Android" ? 107 : 94
      const tag = `@LCUI-${issue}-${browser}-${scenario.replaceAll(" ", "-")}`
      test(`${scenario} ${title} ${tag}`, async ({ page }) => {
        const id =
          {
            W2: "expense-split",
            snap: "results",
            B3: "notes",
            B4: "short-form",
            B6: "notes",
          }[check] ?? "long-form"
        const sheet = await openPhone(page, id, steps[0][2], browser === "Android" ? 448 : 440)
        if (check === "W2") {
          await sheet.locator("summary").click()
          await settled(page.frame({ name: "phone" }))
        }
        if (check === "B6") {
          await sheet.locator('[data-slot="sheet-grabber"]').click()
          await settled(page.frame({ name: "phone" }))
        }
        // Only the Android accessory recording used grouped field motion.
        // Keep the older runs exercising forms without a content wrapper.
        if (scenario !== "B2 accessory")
          await sheet.locator("[data-lc-sheet-content]").evaluateAll((groups) => {
            for (const group of groups) group.removeAttribute("data-lc-sheet-content")
          })
        // The original phone B5 runs began on Reading with the form scrolled.
        if (scenario === "B5" && browser !== "Simulator")
          await sheet.locator("form").evaluate((element) => {
            element.scrollTop = element.scrollHeight
          })
        const rows = await sheet.evaluate(replay, { browser, steps })
        const pathLog = rows.map((r) => [Math.round(r.ms), Math.round(r.top)]).join(" ")
        const start = rows[0]
        const end = rows.at(-1)
        const high = rows.filter((r) => r.field && r.keyboard < start.keyboard)
        const up = high.at(-1)
        expect(up).toBeDefined()
        // B8 applies to every visible frame, including snap and submit animations.
        expect(rows.find((r) => r.width > 0 && r.width !== start.width)).toBeUndefined()
        if (check === "snap") {
          expect(start.snap).toBe("half")
          expect(up.snap).toBe("full")
          expect(up.top).toBeCloseTo(22, 0)
          expect(up.bottom).toBeCloseTo(up.keyboard, 0)
          expect(up.fieldBottom).toBeLessThan(up.keyboard)
          const rise = rows.slice(0, rows.indexOf(up) + 1)
          const fall = rows.slice(rows.indexOf(up))
          oneWay(rise.map((r) => -r.top))
          oneWay(fall.map((r) => r.top))
          for (const path of [rise, fall])
            expect(
              path.some((r) => r.top > up.top + 80 && r.top < start.top - 80),
              pathLog,
            ).toBeTruthy()
          expect(end.snap).toBe(start.snap)
          expect(end.top).toBeCloseTo(start.top, 0)
          return
        }
        if (scenario === "B3 submit") {
          // Save with the keyboard still up. Chromium may close immediately
          // while keeping the exit on screen. Measure the painted box.
          const exit = rows.filter((r) => r.submitted && r.width > 0)
          const halfway = (up.top + start.keyboard) / 2
          expect(exit.some((r) => r.top > up.top + 1 && r.top < halfway)).toBeTruthy()
          expect(exit.some((r) => r.top > halfway && r.top < start.keyboard)).toBeTruthy()
          oneWay(exit.map((r) => r.top))
          expect(end.open).toBeFalsy()
          return
        }
        expect(rows.find((r) => !r.open || r.submitted || r.width !== start.width)).toBeUndefined()
        // Stop each IME switch before the workaround the user needed on
        // the broken build (a second tap on the same field). The keyboard
        // is still open. The very first tap must have survived conversion.
        const switching = scenario.startsWith("B9 retap")
        if (!switching) expect(end.keyboard).toBe(steps[0][1])
        // WebKit can advance the compositor between two rect reads. Check
        // the inset within the sticky header in its own coordinate system.
        expect(
          rows.find(
            (r) =>
              r.actionInset !== start.actionInset || r.action < r.top || r.actionBottom > r.header,
          ),
        ).toBeUndefined()
        expect(up.actionBottom).toBeLessThan(up.keyboard)
        expect(up.header - up.top).toBeCloseTo(start.header - start.top, 0)
        if (check === "W2") {
          // Android pans the viewport twice with no page scroll. Compare
          // the header and the field relative to that moving viewport.
          expect(up.field).toBe("expense-split-amounts-aki")
          expect(up.fieldTop).toBeGreaterThan(up.header)
          expect(up.fieldBottom).toBeLessThan(up.keyboard)
          expect(high.every((row) => Math.abs(row.header - start.header) < 1)).toBe(true)
          oneWay(high.map((row) => row.scroll))
          return
        }
        if (check === "B4") {
          // Safari changes keyboard layout after a second (447px to 474px).
          const highest = Math.min(...high.map((r) => r.keyboard))
          const peak = high.findLast((r) => r.keyboard === highest)
          expect(Math.abs(peak.bottom - highest)).toBeLessThanOrEqual(2)
          // A single browser resize can account for half the travel. Both
          // directions must visit the middle of the path instead of jumping it.
          const middle = (r) => {
            const progress = (r.bottom - highest) / (start.bottom - highest)
            return progress > 0.2 && progress < 0.45
          }
          // Safari itself animates the pan. The trace reports it in one frame.
          if (scenario !== "B4 panned") {
            expect(rows.slice(0, rows.indexOf(peak)).some(middle)).toBeTruthy()
            expect(rows.slice(rows.indexOf(peak)).some(middle), pathLog).toBeTruthy()
          } else {
            const change = high.filter((r) => r.keyboard > highest)
            expect(
              change.some((r) => r.bottom > highest + 2 && r.bottom < r.keyboard - 2),
            ).toBeTruthy()
          }
          // Frames are sampled before dispatching the next recorded event.
          // Include the final focused frame even if its clock just crossed blur.
          const blur = steps.find((step) => step[1] === "blur")[0]
          const beforeBlur = rows.find((r) => r.ms >= blur)
          expect(beforeBlur.field).toBe("short-form-name")
          expect(Math.abs(beforeBlur.bottom - beforeBlur.keyboard)).toBeLessThanOrEqual(2)
          // Safari can wait 461ms after Done to restore the visual viewport.
          // The sheet should already be home before that last resize.
          if (browser === "Safari" && scenario === "B4") {
            const returning = rows.find((r) => r.ms >= blur + 360)
            expect(returning.bottom).toBeCloseTo(start.bottom, 0)
          }
          oneWay(rows.slice(0, rows.indexOf(peak) + 1).map((r) => -r.top))
          oneWay(rows.slice(rows.indexOf(peak)).map((r) => r.top))
          expect(end.top).toBeCloseTo(start.top, 0)
          return
        }
        expect(rows.slice(rows.indexOf(up)).find((r) => r.scroll !== up.scroll)).toBeUndefined()
        if (check === "B3") {
          expect(start.top).toBeGreaterThan(300)
          oneWay(rows.map((r) => -r.top))
          // Starting the keyboard left 85ms between paints on the phone. A
          // front-loaded curve spent two thirds of the expansion in that gap.
          const halfway = (start.top + up.top) / 2
          expect(rows.find((r) => r.top < halfway).ms).toBeGreaterThan(100)
          // The Note box must travel with the header until a scroll brings it closer.
          const gap = start.noteTop - start.header
          expect(
            rows.find((r) => r.bottom < r.keyboard - 1 || r.noteTop - r.header > gap + 1),
          ).toBeUndefined()
          const title = high.findLast((r) => r.field === "notes-subject")
          expect(title.label).toBeGreaterThanOrEqual(title.header)
          expect(title.fieldBottom).toBeLessThanOrEqual(title.keyboard - 12)
          expect(up.top).toBeCloseTo(22, 0)
          expect(up.field).toBe("notes-body")
          // Chrome centres a partly covered editor that would fit on screen.
          // Give it no reason to pan on either switch, even before scrolling.
          if (browser === "Android") {
            const switches = high.filter(
              (r, i) => r.field === "notes-body" && high[i - 1]?.field === "notes-subject",
            )
            expect(switches).toHaveLength(2)
            for (const row of switches) {
              expect(row.fieldTop).toBeGreaterThanOrEqual(row.header)
              expect(row.fieldBottom).toBeLessThanOrEqual(row.keyboard)
            }
          }
          return
        }
        expect(rows.find((r) => Math.abs(r.top - start.top) > 1)).toBeUndefined()
        if (check === "B1") {
          expect(rows.find((r) => r.scroll !== start.scroll)).toBeUndefined()
          // WebKit may move a bottom-anchored layer even while the DOM reports
          // a constant top. Vary the height to verify which edge is anchored.
          const top = await sheet.evaluate((element) => {
            element.style.blockSize = `${element.offsetHeight - 32}px`
            return element.getBoundingClientRect().top
          })
          expect(top).toBe(start.top)
        }
        if (check === "B2") {
          oneWay(rows.map((r) => r.scroll))
          expect(up.scroll).toBeGreaterThan(start.scroll)
          if (scenario === "B2 accessory") {
            // City was tapped in the B1 fixture. It is a covered field (B2).
            // Chrome removes another 64px while the form is already moving.
            const second = high.findIndex((row) => row.keyboard < high[0].keyboard)
            expect(second).toBeGreaterThan(0)
            expect(high[second - 1].scroll).toBeGreaterThan(start.scroll)
            expect(high[second - 1].scroll).toBeLessThan(up.scroll)
            // The real scroll lands immediately. The group moves continuously
            // over it, including when the keyboard accessories arrive late.
            const path = high.map((r) => r.fieldBottom)
            expect(high[second - 1].fieldBottom).toBeGreaterThan(up.fieldBottom + 10)
            oneWay(path.map((y) => -y))
            expect(up.field).toBe("long-form-city")
            expect(Math.abs(up.keyboard - up.fieldBottom - 36)).toBeLessThan(1)
          } else expect(up.fieldBottom).toBeLessThanOrEqual(up.keyboard - 36)
        }
        if (check === "B5") {
          const fields = high.filter((r, i) => r.field !== high[i + 1]?.field)
          expect(fields.map((r) => r.field)).toEqual(
            steps.filter((s) => ["focus", "tap"].includes(s[1])).map((s) => s[2]),
          )
          if (browser === "Simulator" || scenario === "B5 forward") {
            const all = ["name", "reading", "email", "team", "role", "phone", "city", "notes"]
            expect(fields.map((r) => r.field)).toEqual(
              (browser === "Simulator" ? [...all, ...all.slice(0, -1).reverse()] : all).map(
                (name) => `long-form-${name}`,
              ),
            )
          }
          expect(
            fields.find((r) => r.label < r.header || r.fieldBottom > r.keyboard - 12),
          ).toBeUndefined()
        }
        if (check === "B6") {
          // The Brave tap was low, before the keyboard, Safari's was after Title.
          // Keep a 48px line with 36px clear below it and don't scroll beyond that.
          const tap = steps.find((s) => s[2] === "notes-body")[3]
          const line = tap - (up.scroll - start.scroll)
          expect(up.field).toBe("notes-body")
          expect(line).toBeGreaterThanOrEqual(up.header + 24)
          expect(line).toBeCloseTo(Math.min(tap, up.keyboard - 60), 0)
        }
        if (switching) {
          const tapped = steps.findLast((step) => step[1] === "tap")[2]
          const commit = steps.findLast((step) => step[1] === "compositionend")[0]
          expect(end.keyboard).toBeLessThan(start.keyboard)
          expect(end.field).toBe(tapped)
          expect(end.fieldTop).toBeGreaterThan(end.header)
          expect(end.fieldBottom).toBeLessThan(end.keyboard)
          expect(rows.find((r) => r.scroll !== start.scroll)).toBeUndefined()
          expect(rows.find((r) => r.ms > commit + 100 && r.field !== tapped)).toBeUndefined()
          return
        }
        if (scenario === "B9 focus") {
          // The IME focuses Team for 51ms, returns to Email, then commits.
          // Only the later, deliberate switch to Team should move the content.
          const commit = steps.find((step) => step[1] === "compositionend")[0]
          const next = steps.find((step) => step[0] > commit && step[1] === "focus")[0]
          expect(rows.find((r) => r.ms < next && r.scroll !== start.scroll)).toBeUndefined()
          expect(up.scroll).toBeGreaterThan(start.scroll)
          oneWay(rows.map((r) => r.scroll))
          return
        }
        if (check === "B9") {
          expect(rows.some((r) => r.composing)).toBeTruthy()
          expect(
            rows.find(
              (r, i) =>
                r.composing &&
                (r.scroll !== rows[i - 1].scroll ||
                  r.field !== rows[i - 1].field ||
                  r.fieldTop !== rows[i - 1].fieldTop),
            ),
          ).toBeUndefined()
        }
      })
    }
  })
}

test("resuming a short form interrupts the return before a viewport resize @LCUI-232-refocus", async ({
  page,
}) => {
  const sheet = await openPhone(page, "short-form", 796, 440)
  const rows = await sheet.evaluate(replay, {
    browser: "Safari",
    steps: [
      [0, 796, 796],
      [0, "focus", "short-form-name"],
      [100, 474, 796],
      [500, "blur"],
      [650, "focus", "short-form-name"],
      [1050, 474, 796],
    ],
  })
  expect(rows.find((row) => row.ms >= 640).bottom).toBeGreaterThan(475)
  expect(rows.at(-1).field).toBe("short-form-name")
  expect(rows.at(-1).bottom).toBeCloseTo(474, 0)
})

// Stress the hand-off independently of the recorded phone. The browser starts
// resizing late, backs up one frame, then stops partway through the keyboard rise.
test("a delayed or partial layout resize never pulls the form down again @LCUI-94-resize", async ({
  page,
}) => {
  const sheet = await openPhone(page, "short-form", 720, 360)
  const rows = await sheet.evaluate(replay, {
    browser: "Brave",
    steps: [
      [0, 720, 720],
      [0, "focus", "short-form-name"],
      [100, 395, 720],
      [245, 395, 698],
      [270, 395, 630],
      [305, 395, 489],
      [340, 395, 510],
      [400, 395, 460],
    ],
  })
  oneWay(rows.map((row) => -row.bottom))
  expect(rows.at(-1).bottom).toBeCloseTo(395, 0)
})

test.describe("a sheet over the on-screen keyboard", () => {
  test.use({ viewport: { width: 390, height: 760 } })

  const SCREEN = 760
  const KEYBOARD = 340
  // What the sheet keeps clear at the top of the screen: 12px and 10px with no safe area.
  const TOP = 22

  // The keyboard rises to cover `keyboard` pixels, and the browser pans the visible part down by
  // `panned` of them to show the field (Android and a field high on iOS: 0; iOS otherwise: all).
  const raise = (page, { keyboard = KEYBOARD, panned = 0 } = {}) =>
    page.evaluate(
      ({ keyboard, panned }) => {
        const viewport = window.visualViewport
        const height = window.innerHeight - keyboard
        Object.defineProperty(viewport, "height", { get: () => height, configurable: true })
        Object.defineProperty(viewport, "offsetTop", { get: () => panned, configurable: true })
        viewport.dispatchEvent(new Event("resize"))
        viewport.dispatchEvent(new Event("scroll"))
      },
      { keyboard, panned },
    )
  const lower = (page) => raise(page, { keyboard: 0 })

  const box = (locator) =>
    locator.evaluate((element) => {
      const { top, bottom, height } = element.getBoundingClientRect()
      return { top: Math.round(top), bottom: Math.round(bottom), height: Math.round(height) }
    })

  const open = async (page, id) => {
    const dialog = page.locator(`#${id}`)
    await page.locator(`[data-lc-dialog-open="${id}"]`).click()
    await expect(dialog).toHaveJSProperty("open", true)
    await settled(page)
    return dialog
  }

  test.beforeEach(async ({ page }) => {
    await visit(page, "fixtures/sheets")
  })

  test("returning to half height after typing stops at half height on the first pass @LCUI-94-return", async ({
    page,
  }) => {
    const sheet = await open(page, "notes")
    const half = await box(sheet)
    await sheet.getByLabel("Title").focus()
    await raise(page)
    await expect(sheet).toHaveAttribute("data-keyboard", "cover")
    await settled(page)
    await sheet.getByLabel("Title").blur()
    await lower(page)
    await expect(sheet).not.toHaveAttribute("data-keyboard")
    const full = await box(sheet)
    expect(full.top).toBe(TOP)

    // The phone reached half, jumped down by the full drag offset, then opened
    // again. Sampling just the final position would miss the second slide.
    const frames = await sheet.evaluate(async (dialog) => {
      const tops = []
      dialog.querySelector('[data-slot="sheet-grabber"]').click()
      let quiet = 0
      while (quiet < 3) {
        await new Promise(requestAnimationFrame)
        tops.push(dialog.getBoundingClientRect().top)
        quiet = dialog.getAnimations().some((a) => a.playState === "running") ? 0 : quiet + 1
      }
      return tops
    })
    expect(frames.some((y) => y > full.top + 1 && y < half.top - 1)).toBeTruthy()
    expect(Math.max(...frames)).toBeLessThanOrEqual(half.top + 1)
    oneWay(frames)
    expect(await box(sheet)).toEqual(half)
  })

  test("a second grabber tap reverses the slide from the current position @LCUI-94-reverse", async ({
    page,
  }) => {
    const sheet = await open(page, "notes")
    const half = await box(sheet)
    const turn = await sheet.evaluate(async (dialog) => {
      const grabber = dialog.querySelector('[data-slot="sheet-grabber"]')
      const top = () => dialog.getBoundingClientRect().top
      grabber.click()
      // Pause mid-slide so WebKit cannot advance between the two reads.
      const opening = dialog.getAnimations().find((a) => a.effect.target === dialog)
      opening.pause()
      opening.currentTime = opening.effect.getTiming().duration / 3
      await new Promise(requestAnimationFrame)
      const before = top()
      grabber.click()
      return { before, after: top() }
    })
    expect(turn.before).toBeGreaterThan(TOP + 1)
    expect(turn.before).toBeLessThan(half.top - 1)
    expect(Math.abs(turn.after - turn.before)).toBeLessThanOrEqual(1)
    await settled(page)
    expect(await box(sheet)).toEqual(half)
    await expect(sheet.locator('[data-slot="sheet-grabber"]')).toHaveAttribute(
      "aria-expanded",
      "false",
    )
  })

  test("a nested form above the keyboard keeps its usable height and sticky action @LCUI-156", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    const dialog = await open(page, "long-form")
    // A grid holds the header above a scrolling form. The sheet's keyboard spacer
    // already shrinks the grid, so the keyboard never overlaps this scrollport.
    await dialog.evaluate((sheet) => {
      const header = sheet.querySelector("header")
      const form = sheet.querySelector("form")
      const pane = document.createElement("div")
      pane.style.cssText =
        "display:grid; grid-template-rows:auto minmax(0,1fr); min-height:0; flex:1"
      sheet.style.cssText += ";display:flex; flex-direction:column; overflow:clip"
      form.style.cssText = "overflow:auto; min-height:0"
      form.append(document.querySelector('#plain [data-slot="sheet-footer"]').cloneNode(true))
      pane.append(header, form)
      sheet.append(pane)
    })
    const form = dialog.locator("form")
    const footer = form.locator("footer")
    const first = dialog.getByLabel("Name", { exact: true })
    await first.focus()
    await raise(page)
    await expect(dialog).toHaveAttribute("data-keyboard", "cover")
    await settled(page)
    const before = await box(form)
    expect(before.bottom).toBe(SCREEN - KEYBOARD)
    expect.soft(await form.evaluate((node) => node.scrollTop)).toBe(0)
    const last = dialog.getByLabel("Notes", { exact: true })
    await last.focus()
    await settled(page)
    expect(await box(form)).toEqual(before)
    expect((await box(last)).bottom).toBeLessThanOrEqual((await box(footer)).top)
    expect((await box(last)).top).toBeGreaterThanOrEqual(before.top)
  })

  test("the keyboard covers a full sheet's footer and leaves its header usable @LCUI-94-footer", async ({
    page,
  }) => {
    const dialog = await open(page, "long-form")
    await dialog.locator("form").evaluate((form) => {
      form.append(document.querySelector('#plain [data-slot="sheet-footer"]').cloneNode(true))
    })
    const footer = dialog.locator("footer")
    const before = await box(footer)
    await dialog.getByLabel("Name", { exact: true }).focus()
    await raise(page)
    await expect(dialog).toHaveAttribute("data-keyboard", "cover")
    await settled(page)
    expect(await box(footer)).toEqual(before)
    expect(before.top).toBeGreaterThan(SCREEN - KEYBOARD)
    await dialog.getByRole("button", { name: "Cancel" }).click()
    await expect(dialog).toHaveJSProperty("open", false)
  })

  test.describe("W2 split amounts", () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })
    const keyboardTop = 438
    const rise = Array.from({ length: 16 }, (_, i) =>
      Math.round(844 - (844 - keyboardTop) * Math.sin(((i + 1) * Math.PI) / 32)),
    )

    async function split(page) {
      const sheet = await open(page, "expense-split")
      await sheet.locator("summary").tap()
      await settled(page)
      await sheet.getByRole("tab", { name: "Equal" }).tap()
      await sheet.getByRole("tab", { name: "Amounts" }).tap()
      await settled(page)
      return sheet.getByRole("tabpanel", { name: "Amounts" })
    }

    // A real tap, without Playwright scrolling the target into view first.
    // The first tap starts above the closed keyboard's edge. In the switch
    // case only the field's top half needs to be visible above the open one.
    async function tapAmount(field, heights) {
      const page = field.page()
      const before = await field.evaluate((input) => {
        const rect = input.getBoundingClientRect()
        return {
          x: rect.left + rect.width / 2,
          top: rect.top,
          bottom: rect.bottom,
          scroll: input.form.scrollTop,
          header: input.closest("dialog").querySelector("header").getBoundingClientRect().top,
          viewport: visualViewport.height,
        }
      })
      expect(before.top).toBeLessThan(before.viewport)
      if (!heights.length) expect(before.viewport).toBe(keyboardTop)
      if (heights.length) {
        expect(before.viewport).toBe(844)
        expect(before.scroll).toBe(0)
        expect(before.top).toBeGreaterThan(keyboardTop)
        expect(before.bottom).toBeLessThan(before.viewport)
      }
      await page.touchscreen.tap(
        before.x,
        (before.top + Math.min(before.viewport, before.bottom)) / 2,
      )
      const frames = await field.evaluate(async (input, heights) => {
        const sheet = input.closest("dialog")
        const header = sheet.querySelector("header")
        const frames = []
        const start = performance.now()
        const sample = (phase) => {
          const rect = input.getBoundingClientRect()
          frames.push({
            phase,
            ms: Math.round(performance.now() - start),
            focus: document.activeElement.id,
            scroll: input.form.scrollTop,
            page: window.scrollY,
            pan: visualViewport.offsetTop,
            viewport: visualViewport.height,
            header: header.getBoundingClientRect().top,
            top: rect.top,
            bottom: rect.bottom,
          })
        }
        sample("tap")
        for (const height of heights) {
          await new Promise(requestAnimationFrame)
          Object.defineProperty(visualViewport, "height", { value: height, configurable: true })
          visualViewport.dispatchEvent(new Event("resize"))
          sample("resize")
        }
        const end = performance.now() + 800
        do {
          await new Promise(requestAnimationFrame)
          sample("settle")
        } while (performance.now() < end)
        return frames
      }, heights)
      const id = await field.getAttribute("id")
      await test
        .info()
        .attach(id, { body: JSON.stringify({ before, frames }), contentType: "application/json" })
      const last = frames.at(-1)
      expect(last.focus).toBe(id)
      expect(last.viewport).toBe(keyboardTop)
      expect(last.top).toBeGreaterThan((await box(page.locator("#expense-split header"))).bottom)
      expect(last.bottom).toBeLessThanOrEqual(keyboardTop)
      expect(
        frames.every((row) => row.header === before.header && row.page === 0 && row.pan === 0),
      ).toBe(true)
      oneWay([before.scroll, ...frames.map((row) => row.scroll)])
      const movement = frames.filter((r) => r.phase !== "tap" && r.bottom > 0)
      expect(
        movement.some((r) => r.bottom > last.bottom + 2 && r.bottom < before.bottom - 2),
      ).toBeTruthy()
      expect(movement.every((r, i) => !i || r.bottom <= movement[i - 1].bottom + 1)).toBeTruthy()
      // Same minimal reveal for one resize or many. A monotonic scroll can
      // still overshoot if a smooth scroll accumulates relative deltas.
      expect(Math.abs(last.bottom - (keyboardTop - 36))).toBeLessThanOrEqual(1)
    }

    for (const [name, heights] of [
      ["single", [keyboardTop]],
      ["stepped", [790, 700, 590, 480, keyboardTop]],
      ["eased", rise],
    ]) {
      test(`a closed keyboard rises under the first tapped amount, ${name} @LCUI-157-W2-${name}`, async ({
        page,
      }) => {
        const amounts = await split(page)
        await tapAmount(amounts.getByLabel("Kai"), heights)
      })
    }

    test("a second amount takes focus with the keyboard still up @LCUI-157-W2-switch", async ({
      page,
    }) => {
      const amounts = await split(page)
      await tapAmount(amounts.getByLabel("Aki"), [keyboardTop])
      await page.keyboard.type("20")
      const next = amounts.getByLabel("Mina")
      await next.evaluate((input) => {
        input.form.scrollTop += input.getBoundingClientRect().top - visualViewport.height + 24
      })
      await tapAmount(next, [])
    })
  })

  test.describe("real taps", () => {
    test.use({ hasTouch: true })
    test("a Title conversion ends during the tap into Note @LCUI-107-ime", async ({
      page,
      browserName,
    }) => {
      const dialog = await open(page, "notes")
      const title = dialog.locator("#notes-subject")
      const note = dialog.locator("#notes-body")
      await title.tap()
      await raise(page)
      await settled(page)
      const before = await box(note)
      // Android Chrome ended composition 0.9 ms before focusin, in the
      // same tap. The keyboard then lost its 64px candidate row.
      if (browserName === "chromium") {
        const ime = await composition(page)
        await ime.compose("じょ")
      } else {
        await title.fill("じょ")
        await title.dispatchEvent("compositionstart")
        await note.evaluate((field) => {
          const title = document.activeElement
          const commit = () =>
            title.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }))
          field.addEventListener("mousedown", commit, { once: true })
        })
      }
      await note.tap({ position: { x: 50, y: 60 } })
      await raise(page, { keyboard: KEYBOARD - 64 })
      await settled(page)
      await expect(note).toBeFocused()
      await expect(title).toHaveValue("じょ")
      expect((await box(dialog)).top).toBe(TOP)
      const after = await box(note)
      expect(after.top).toBe(before.top)
      expect(after.bottom).toBeLessThanOrEqual(SCREEN - KEYBOARD + 64)
      await lower(page)
      await expect.poll(() => box(note)).toEqual(before)
    })

    test("a commit returns focus to the tapped field only if the IME took it back @LCUI-94-ime", async ({
      page,
    }) => {
      const dialog = await open(page, "long-form")
      const first = dialog.getByLabel("Name", { exact: true })
      const second = dialog.getByLabel("Reading")
      await first.tap()
      await raise(page)
      await settled(page)
      for (const cancel of [false, true]) {
        await first.focus()
        await first.dispatchEvent("compositionstart")
        await second.tap()
        await expect(second).toBeFocused()
        // WebKit briefly refocuses the composition owner to commit its text.
        await first.evaluate((input, cancel) => {
          input.focus({ preventScroll: true })
          input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }))
          if (cancel) input.blur()
        }, cancel)
        await page.evaluate(() => new Promise(requestAnimationFrame))
        if (cancel) await expect(second).not.toBeFocused()
        else await expect(second).toBeFocused({ timeout: 500 })
        expect((await box(dialog)).top).toBe(TOP)
      }
    })

    test("composition in a scrolled form does not pull the body back to the top @LCUI-94-composition", async ({
      page,
    }) => {
      const dialog = await open(page, "long-form")
      const form = dialog.locator("form")
      const role = dialog.getByLabel("Role")
      const phone = dialog.getByLabel("Phone")
      await role.tap()
      await raise(page)
      // Wait for the first smooth scroll before setting the recorded position.
      await expect.poll(async () => (await box(role)).bottom).toBe(SCREEN - KEYBOARD - 36)
      // The Safari recording starts this switch 257px into the form. WebKit
      // brings the old caret into view as it commits the Japanese text.
      await form.evaluate((sheet) => {
        sheet.scrollTop = 257
      })
      expect(await form.evaluate((sheet) => sheet.scrollTop)).toBe(257)
      await role.dispatchEvent("compositionstart")
      await phone.tap()
      const atCommit = await role.evaluate((input) => {
        input.focus({ preventScroll: true })
        input.scrollIntoView({ block: "nearest", behavior: "instant" })
        input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }))
        return input.form.scrollTop
      })
      expect(atCommit).toBe(257)
      await expect(phone).toBeFocused()
      await settled(page)
      expect(await form.evaluate((sheet) => sheet.scrollTop)).toBe(257)
    })

    test("tapping a short form leaves no target for a Safari pan @LCUI-232-pan", async ({
      page,
    }) => {
      const dialog = await open(page, "short-form")
      const field = dialog.getByLabel("Project name")
      const bottom = await field.evaluate((input) => {
        window.addEventListener(
          "focusin",
          () => {
            input.dataset.opacity = input.style.opacity
          },
          { once: true },
        )
        return input.getBoundingClientRect().bottom
      })
      await field.tap()
      await expect(field).toBeFocused()
      await expect(field).toHaveAttribute("data-opacity", "0")
      await expect(field).toHaveCSS("opacity", "1")
      await expect.poll(async () => (await box(field)).bottom).toBeCloseTo(bottom, 0)
    })

    test("a tap that reopens the keyboard leaves Safari no page pan target", async ({ page }) => {
      const sheet = await open(page, "long-form")
      for (const name of ["Role", "Phone", "City"]) {
        const field = sheet.getByLabel(name, { exact: true })
        // Desktop viewport replay cannot observe a native compositor pan.
        // Inspect the geometry WebKit gets at focus and after the click.
        await field.evaluate((input) => {
          input.style.translate = "0 1px"
          input.value = "An existing value"
          input.setSelectionRange(input.value.length, input.value.length)
          window.addEventListener(
            "focusin",
            () => {
              input.dataset.bottom = input.getBoundingClientRect().bottom
            },
            { once: true },
          )
        })
        await field.tap({ position: { x: 20, y: 20 } })
        await expect(field).toBeFocused()
        expect(await field.evaluate((input) => input.selectionStart)).toBeLessThan(5)
        expect(Number(await field.getAttribute("data-bottom"))).toBeLessThan(0)
        await expect.poll(() => field.evaluate((input) => input.style.translate)).toBe("0px 1px")
        await raise(page)
        await expect
          .poll(async () => (await box(field)).bottom)
          .toBeLessThanOrEqual(SCREEN - KEYBOARD - 12)
        await field.blur()
        await lower(page)
        await expect(sheet).not.toHaveAttribute("data-keyboard")
        await settled(page)
        expect((await box(sheet)).top).toBe(TOP)
      }
    })
  })

  test("Return adds a line in Note and submits from Title", async ({ page }) => {
    const dialog = await open(page, "notes")
    const note = dialog.getByLabel("Note", { exact: true })
    await note.focus()
    await raise(page)
    await settled(page)
    await note.press("Enter")
    await expect(note).toHaveValue("\n")
    const title = dialog.getByLabel("Title")
    await title.fill("日本")
    await title.press("Enter")
    await expect(dialog).toHaveJSProperty("open", false)
  })

  test("Done finishes a field without submitting or swallowing IME confirmation @LCUI-157-done", async ({
    page,
  }) => {
    const dialog = await open(page, "long-form")
    const notes = dialog.getByLabel("Notes", { exact: true })
    await notes.fill("日本")
    await raise(page)
    await expect(dialog).toHaveAttribute("data-keyboard", "cover")
    for (const ime of [{ isComposing: true }, { keyCode: 229 }]) {
      await notes.dispatchEvent("keydown", { key: "Enter", ...ime })
      await expect(notes).toBeFocused()
    }
    await notes.press("Enter")
    await expect(notes).not.toBeFocused()
    await expect(notes).toHaveValue("日本")
    await expect(dialog).toHaveJSProperty("open", true)
    await dialog.getByRole("button", { name: "Save" }).press("Enter")
    await expect(dialog).toHaveJSProperty("open", false)
  })

  test("Save submits the form from the header with the keyboard up @LCUI-94-submit", async ({
    page,
  }) => {
    const dialog = await open(page, "long-form")
    await dialog.getByLabel("Phone").fill("123")
    await raise(page)
    await expect(dialog).toHaveAttribute("data-keyboard", "cover")
    await settled(page)
    await dialog.getByRole("button", { name: "Save" }).click()
    await expect(dialog).toHaveJSProperty("open", false)
  })

  test("a few pixels missing from the visible part are no keyboard", async ({ page }) => {
    const dialog = await open(page, "short-form")
    await dialog.getByLabel("Project name").focus()
    await raise(page, { keyboard: 24 })
    await settled(page)
    await expect(dialog).not.toHaveAttribute("data-keyboard")
    expect((await box(dialog)).bottom).toBe(SCREEN)
  })

  test.describe("the snap sheet", () => {
    test.beforeEach(async ({ page }) => {
      await page.getByRole("button", { name: "Three heights" }).click()
    })
    const sheet = (page) => page.locator("#results")
    const top = async (page) => (await box(sheet(page))).top

    test("stands on the keyboard while a field in it has it, no taller than the room, and goes back", async ({
      page,
    }) => {
      await sheet(page).getByLabel("Search cafés").focus()
      await raise(page)
      await expect.poll(() => top(page)).toBe(TOP)
      await settled(page)
      const at = await box(sheet(page))
      expect(at.top).toBeGreaterThanOrEqual(TOP)
      expect(at.height).toBe(SCREEN - KEYBOARD - TOP)

      await lower(page)
      await expect.poll(() => top(page)).toBe(SCREEN / 2)
    })

    test("a field in its body opens it fully and is scrolled clear of the keyboard @LCUI-94-snap-field", async ({
      page,
    }) => {
      const field = sheet(page).getByLabel("Suggest a café")
      await field.focus()
      await expect(sheet(page)).toHaveAttribute("data-snap", "full")
      await raise(page)
      await expect.poll(() => top(page)).toBe(TOP)
      await settled(page)
      await expect
        .poll(async () => (await box(field)).bottom)
        .toBeLessThanOrEqual(SCREEN - KEYBOARD)
    })

    test("a keyboard for a field elsewhere leaves it where it is, and so does focus leaving it", async ({
      page,
    }) => {
      // Keep a real field outside the sheet. The phone recorder hides its
      // launcher buttons during a run, so focusing one can silently do nothing.
      await page.evaluate(() => {
        const input = document.createElement("input")
        input.id = "outside"
        document.body.append(input)
        input.focus()
      })
      await raise(page)
      await settled(page)
      expect(await top(page)).toBe(SCREEN / 2)

      await sheet(page).getByLabel("Search cafés").focus()
      await expect.poll(() => top(page)).toBe(TOP)
      await page.locator("#outside").focus()
      await expect(page.locator("#outside")).toBeFocused()
      await expect.poll(() => top(page)).toBe(SCREEN / 2)
    })
  })
})
