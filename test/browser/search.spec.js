import { expect, near, settled, test, visit } from "./support.js"

test.describe("search", () => {
  test.describe("the docs search", () => {
    const dialog = (page) => page.locator("dialog[aria-label='Search documentation']")
    const input = (page) => page.getByRole("searchbox", { name: "Search documentation" })
    const results = (page) => page.locator("dialog[open] [data-slot=search-result]:visible")
    // Opens search from its trigger and waits for the rows an empty query lists.
    const open = async (page) => {
      await page.getByRole("button", { name: "Search docs…" }).click()
      await expect(results(page).first()).toBeVisible()
    }
    const isOpen = (page) => dialog(page).evaluate((element) => element.open)
    // mod+k: Command where the page reports an Apple platform, Control elsewhere.
    const pressShortcut = async (page) => {
      const apple = await page.evaluate(() =>
        /mac|iphone|ipad|ipod/i.test(
          navigator.userAgentData?.platform || navigator.platform || navigator.userAgent,
        ),
      )
      await page.keyboard.press(apple ? "Meta+k" : "Control+k")
    }

    test.beforeEach(async ({ page }) => {
      await visit(page, "installation")
    })

    test("A click anywhere on the backdrop closes search, and the trigger is named by its text", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1400, height: 900 })
      await open(page)
      await page.mouse.click(40, 450)
      await expect.poll(() => isOpen(page)).toBe(false)
      await expect(page.locator("[data-slot=search-trigger]").first()).not.toHaveAttribute(
        "aria-label",
      )
    })

    test("Opening search focuses the field", async ({ page }) => {
      await open(page)
      await expect(input(page)).toBeFocused()
    })

    test("A query with no results says so", async ({ page }) => {
      await open(page)
      await input(page).fill("zzzz nothing")
      await expect(dialog(page).locator("[data-slot=search-empty]")).toHaveText("No results")
    })

    // The status says how many results there are, or the empty note when there are none.
    test("The result count is announced", async ({ page }) => {
      await open(page)
      await input(page).fill("switch themes")
      await expect(dialog(page).getByRole("status")).toHaveText(/^\d+ results?$/)
      await input(page).fill("zzzz nothing")
      await expect(dialog(page).getByRole("status")).toHaveText("No results")
    })

    test("Arrow Down moves to the first result", async ({ page }) => {
      await open(page)
      await input(page).fill("switch themes")
      await expect(results(page).first()).toHaveAttribute("href", "/theming#dark-mode")
      await page.keyboard.press("ArrowDown")
      await expect
        .poll(() => page.evaluate(() => document.activeElement.getAttribute("href")))
        .toBe("/theming#dark-mode")
    })

    test("Enter in the field opens the top result", async ({ page }) => {
      await open(page)
      await input(page).fill("switch themes")
      await expect(results(page).first()).toHaveAttribute("href", "/theming#dark-mode")
      await page.keyboard.press("ArrowDown")
      await expect(results(page).first()).toBeFocused()
      await page.keyboard.press("ArrowUp")
      await expect(input(page)).toBeFocused()
      await page.keyboard.press("Enter")
      await expect(page).toHaveURL(/theming#dark-mode$/)
    })

    test("The keyboard shortcut opens search", async ({ page }) => {
      await pressShortcut(page)
      await expect.poll(() => isOpen(page)).toBe(true)
    })

    // The platform the page reports, as helpers/platform reads it before any module runs.
    for (const [platform, apple, keys, hint, aria] of [
      ["MacIntel", true, "Meta+k", "⌘ K", "Meta+K"],
      ["Win32", false, "Control+k", "Ctrl K", "Control+K"],
    ]) {
      test(`On ${platform} the shortcut and its hint follow the kit's platform mark`, async ({
        page,
      }) => {
        await page.addInitScript((platform) => {
          Object.defineProperty(Navigator.prototype, "platform", { get: () => platform })
          Object.defineProperty(Navigator.prototype, "userAgentData", { get: () => undefined })
        }, platform)
        await visit(page, "installation")
        const trigger = page.getByRole("button", { name: "Search docs…" })
        await expect(trigger).toHaveAttribute("aria-keyshortcuts", aria)
        await expect(trigger.locator("[data-slot=search-shortcut]")).toHaveText(hint)
        expect(await page.evaluate(() => document.documentElement.dataset.lcPlatform)).toBe(
          apple ? "apple" : undefined,
        )
        await page.keyboard.press(keys)
        await expect.poll(() => isOpen(page)).toBe(true)
      })
    }

    // The fade is the search's own code (160 ms): a key pressed while it plays opens it again, and
    // the exit that was called off doesn't close the new one when it ends.
    test("The shortcut during the fade opens search again, and it stays open", async ({ page }) => {
      await pressShortcut(page)
      await expect.poll(() => isOpen(page)).toBe(true)
      // Hold the exit until the second shortcut, even if the runner is busy.
      await dialog(page).evaluate((element) => {
        const closing = new MutationObserver(() => {
          closing.disconnect()
          for (const motion of element.getAnimations({ subtree: true })) motion.pause()
        })
        closing.observe(element, { attributeFilter: ["data-closing"] })
      })
      await page.keyboard.press("Escape")
      await expect(dialog(page)).toHaveAttribute("data-closing", "")
      await pressShortcut(page)
      await settled(page)
      expect(await isOpen(page)).toBe(true)
      await expect(dialog(page)).not.toHaveAttribute("data-closing")
      await expect(input(page)).toBeFocused()
    })

    test("Escape closes search", async ({ page }) => {
      await pressShortcut(page)
      await expect.poll(() => isOpen(page)).toBe(true)
      await page.keyboard.press("Escape")
      await expect.poll(() => isOpen(page)).toBe(false)
    })
  })

  // lc_search filtering the rows rendered in its block, on its own docs page.
  test.describe("rows in the block", () => {
    const trigger = (page) =>
      page.locator(
        "[data-slot=search]:has(dialog[aria-label='Search the workspace']) [data-slot=search-trigger]",
      )
    const dialog = (page) => page.getByRole("dialog", { name: "Search the workspace", exact: true })
    const field = (page) => dialog(page).getByRole("searchbox")
    const open = async (page) => {
      await trigger(page).click()
      await expect(dialog(page)).toBeVisible()
    }

    test.beforeEach(async ({ page }) => {
      await visit(page, "components/search")
    })

    test("An empty query shows every row in the block", async ({ page }) => {
      await open(page)
      await expect(dialog(page).locator("[data-slot=search-result]:visible")).toHaveCount(4)
    })

    test("The note and the query event keep the query as typed, full-width folded", async ({
      page,
    }) => {
      await open(page)
      const asked = page.evaluate(
        () =>
          new Promise((resolve) =>
            document.addEventListener("lc-search:query", (event) => resolve(event.detail.query)),
          ),
      )
      await field(page).fill("No-Such ＩＴＥＭ")
      expect(await asked).toBe("No-Such ITEM")
      await expect(dialog(page).locator("[data-slot=search-empty]")).toHaveText(
        "Nothing matches No-Such ITEM",
      )
    })

    test("Keywords match, and groups without a match hide", async ({ page }) => {
      await open(page)
      await field(page).fill("brand")
      await expect(dialog(page).locator("[data-slot=search-group]:visible")).toHaveCount(1)
      const rows = await dialog(page).locator("[data-slot=search-result]:visible").allTextContents()
      expect(rows.join(" ")).toContain("Fieldwork")
    })

    test("Enter opens the only result", async ({ page }) => {
      await open(page)
      await field(page).fill("alex")
      await expect(dialog(page).locator("[data-slot=search-result]:visible")).toHaveCount(1)
      await page.keyboard.press("Enter")
      await expect(page).toHaveURL(/#alex-lee$/)
    })

    test("Clear empties the field", async ({ page }) => {
      await open(page)
      await field(page).fill("alex")
      await dialog(page).getByRole("button", { name: "Clear Search", exact: true }).click()
      await expect(field(page)).toHaveValue("")
    })

    test("Closing returns focus to the trigger", async ({ page }) => {
      await open(page)
      await page.keyboard.press("Escape")
      await expect(dialog(page)).toBeHidden()
      await expect(trigger(page)).toBeFocused()
    })

    // The same search answered by a server: the notes wait for the answer instead of flashing.
    test.describe("answered by a server", () => {
      const note = (page) => dialog(page).locator("[data-slot=search-empty]")
      // Routes /remote-search and holds each request until the test answers its query.
      const server = async (page, { emptyStart = false } = {}) => {
        const held = new Map()
        const asked = new Map()
        await page.route(
          (url) => url.pathname === "/remote-search",
          async (route) => {
            const query = new URL(route.request().url()).searchParams.get("q")
            await new Promise((resolve) => {
              held.set(query, resolve)
              asked.get(query)?.()
            })
            if (query === "broken") return route.fulfill({ status: 500, body: "" })
            await route.fulfill({
              contentType: "text/html",
              body:
                query === "field" || (query === "" && !emptyStart)
                  ? '<a data-slot="search-result" href="#fieldwork">Fieldwork</a>'
                  : "",
            })
          },
        )
        await page.evaluate(() => {
          document.querySelector(
            "[data-slot=search]:has(dialog[aria-label='Search the workspace'])",
          ).dataset.lcSearchSrc = "/remote-search"
        })
        const arrived = async (query) => {
          if (!held.has(query)) await new Promise((resolve) => asked.set(query, resolve))
        }
        return {
          arrived,
          async answer(query) {
            await arrived(query)
            const release = held.get(query)
            held.delete(query)
            release()
          },
        }
      }
      const busy = (page) => page.locator("dialog[open] [data-slot=search-panel][aria-busy=true]")

      test("ArrowDown and Enter wait for the current query instead of opening the last result @LCUI-139-keys", async ({
        page,
      }) => {
        const remote = await server(page)
        await open(page)
        await field(page).fill("field")
        await remote.answer("field")
        await expect(busy(page)).toHaveCount(0)
        await expect(dialog(page).locator("a[href='#fieldwork']")).toBeVisible()

        await field(page).fill("nothing-here")
        await remote.arrived("nothing-here")
        await page.keyboard.press("ArrowDown")
        await page.keyboard.press("Enter")
        await remote.answer("nothing-here")
        await expect(page).not.toHaveURL(/#fieldwork$/)
        await expect(note(page)).toBeVisible()
        await expect(field(page)).toBeFocused()
      })

      test("a pointer cannot open a previous answer during the next search @LCUI-139-pointer", async ({
        page,
      }) => {
        const remote = await server(page)
        await open(page)
        await field(page).fill("field")
        await remote.answer("field")
        await expect(busy(page)).toHaveCount(0)
        const old = dialog(page).locator("a[href='#fieldwork']")
        await expect(old).toBeVisible()
        const box = await old.boundingBox()
        await field(page).fill("nothing-here")
        await remote.arrived("nothing-here")
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
        await remote.answer("nothing-here")
        await expect(page).not.toHaveURL(/#fieldwork$/)
      })

      test("repeated Enter for the same pending search activates one result", async ({ page }) => {
        const remote = await server(page)
        await open(page)
        await dialog(page).evaluate((el) => {
          el.addEventListener("click", (event) => {
            if (event.target.closest("[data-slot=search-result]"))
              el.dataset.activations = String(Number(el.dataset.activations ?? 0) + 1)
          })
        })
        await field(page).fill("field")
        await field(page).press("Enter")
        await field(page).press("Enter")
        await remote.answer("field")
        await expect(page).toHaveURL(/#fieldwork$/)
        await expect(page.locator("dialog[data-activations]")).toHaveAttribute(
          "data-activations",
          "1",
        )
      })

      test("restoring the same query after an edit does not revive Enter @LCUI-93-search-intent", async ({
        page,
      }) => {
        const remote = await server(page)
        await open(page)
        await field(page).fill("field")
        await field(page).press("Enter")
        await remote.arrived("field")
        await field(page).fill("fiel")
        await remote.answer("field")
        await field(page).fill("field")
        await remote.answer("field")
        await expect(busy(page)).toHaveCount(0)
        await expect(page).not.toHaveURL(/#fieldwork$/)
        await expect(dialog(page).locator("a[href='#fieldwork']")).toBeVisible()
        await field(page).press("Enter")
        await expect(page).toHaveURL(/#fieldwork$/)
      })

      for (const delay of [0, 160]) {
        test(`editing cancels a pending Enter before the answer at ${delay}ms`, async ({
          page,
        }) => {
          const remote = await server(page)
          await open(page)
          await page.clock.install()
          await page.clock.pauseAt(new Date(Date.now() + 1000))
          await field(page).fill("fiel")
          await field(page).press("Enter")
          await remote.arrived("fiel")
          await field(page).press("d")
          await page.clock.runFor(delay)
          if (delay) await remote.arrived("field")
          await remote.answer("fiel")
          // The pending state belongs to the edit, including the pause before its request.
          await expect(busy(page)).toHaveCount(1)
          await page.clock.runFor(170)
          await remote.answer("field")
          await page.clock.resume()
          await expect(dialog(page).locator("a[href='#fieldwork']")).toBeVisible()
          await expect(field(page)).toHaveValue("field")
          await expect(page).not.toHaveURL(/#fieldwork$/)
          await field(page).press("Enter")
          await expect(page).toHaveURL(/#fieldwork$/)
        })
      }

      test("While the server answers, the empty note waits", async ({ page }) => {
        const remote = await server(page)
        await open(page)
        await field(page).fill("nothing-here")
        await remote.arrived("nothing-here")
        await expect(busy(page)).toHaveCount(1)
        await expect(note(page)).toBeHidden()
      })

      test("A failed answer clears the old results and says search is unavailable", async ({
        page,
      }) => {
        const remote = await server(page)
        await open(page)
        await field(page).fill("field")
        await remote.answer("field")
        await expect(dialog(page).locator("[data-slot=search-result]:visible")).toHaveCount(1)
        await field(page).fill("broken")
        // A 500 is asked for once more before the panel gives up.
        await page.evaluate(() => {
          window.failures = []
          document.addEventListener("lc-request:failed", ({ detail }) =>
            window.failures.push([detail.kind, detail.status]),
          )
        })
        await remote.answer("broken")
        await remote.answer("broken")
        await expect(note(page)).toHaveText("Search is unavailable. Try again.")
        expect(await page.evaluate(() => window.failures)).toEqual([["server", 500]])
        await expect(dialog(page).locator("[data-slot=search-result]")).toHaveCount(0)
        await expect(dialog(page).locator("[role=status]")).toHaveText(
          "Search is unavailable. Try again.",
        )
      })

      // Search opens with the panel hidden, as nothing has arrived for the empty query yet; the
      // answer still shows. The docs search, filled once its index loads, met this 1 run in 40.
      test("What the empty query finds shows when it arrives after search opens", async ({
        page,
      }) => {
        const remote = await server(page)
        await page
          .locator("dialog[aria-label='Search the workspace'] [data-slot=search-results]")
          .evaluate((results) => results.replaceChildren())
        await open(page)
        await remote.arrived("")
        await expect(dialog(page).locator("[data-slot=search-panel]")).toBeHidden()
        await remote.answer("")
        await expect(dialog(page).locator("a[href='#fieldwork']")).toBeVisible()
      })

      test("An empty answer shows the empty note", async ({ page }) => {
        const remote = await server(page)
        await open(page)
        await field(page).fill("Nothing-Here")
        await remote.answer("Nothing-Here")
        await expect(dialog(page).locator("[data-slot=search-empty]")).toHaveText(
          "Nothing matches Nothing-Here",
        )
      })

      // A reader who arrowed into the rows before the answer came keeps a place in the list: the
      // answer's first row, as the row they were on is gone (sagyocafe's search_dropdown_controller).
      test("An answer that replaces the row in focus moves focus to its first row", async ({
        page,
      }) => {
        const remote = await server(page)
        await open(page)
        // The block's initial rows are usable while the empty query is in flight.
        await remote.arrived("")
        await page.keyboard.press("ArrowDown")
        await expect(dialog(page).locator("[data-slot=search-result]").first()).toBeFocused()
        await remote.answer("")
        await expect(dialog(page).locator("a[href='#fieldwork']")).toHaveCount(1)
        await expect(dialog(page).locator("[data-slot=search-result]")).toHaveCount(1)
        await expect(dialog(page).locator("a[href='#fieldwork']")).toBeFocused()
      })

      test("ArrowDown during the debounce reaches the first new result", async ({ page }) => {
        const remote = await server(page)
        await open(page)
        await field(page).fill("field")
        await page.keyboard.press("ArrowDown")
        await expect(field(page)).toBeFocused()
        await remote.answer("field")
        await expect(dialog(page).locator("a[href='#fieldwork']")).toBeFocused()
      })

      test("An answer with no rows puts focus back in the field", async ({ page }) => {
        const remote = await server(page, { emptyStart: true })
        await open(page)
        await remote.arrived("")
        await page.keyboard.press("ArrowDown")
        await expect(dialog(page).locator("[data-slot=search-result]").first()).toBeFocused()
        await remote.answer("")
        await expect(busy(page)).toHaveCount(0)
        await expect(field(page)).toBeFocused()
      })

      test("Results from the server replace the note", async ({ page }) => {
        const remote = await server(page)
        await open(page)
        await field(page).fill("nothing-here")
        await remote.answer("nothing-here")
        await expect(note(page)).toBeVisible()
        await field(page).fill("field")
        await remote.answer("field")
        await expect(dialog(page).locator("a[href='#fieldwork']")).toBeVisible()
        await expect(note(page)).toBeHidden()
      })
    })
  })

  // lc_search anchored: on its docs page, a dropdown from the box marked data-lc-search-anchor.
  test.describe("a dropdown from its box", () => {
    const anchor = (page) => page.locator("#example-2 [data-lc-search-anchor]")
    const dialog = (page) => page.getByRole("dialog", { name: "Search cafes", exact: true })
    const box = (locator) => locator.evaluate((element) => element.getBoundingClientRect().toJSON())
    const open = async (page) => {
      await page.getByRole("button", { name: "Station, area or cafe…" }).click()
      await expect(dialog(page).getByRole("searchbox")).toBeFocused()
      await settled(page)
    }

    test("The field lands on the box, the results hang under it, and the page stays clear", async ({
      page,
    }) => {
      await visit(page, "components/search")
      await open(page)
      const from = await box(anchor(page))
      const bar = await box(dialog(page).locator(".lc-search-bar"))
      const panel = await box(dialog(page).locator("[data-slot=search-panel]"))
      expect(Math.abs(bar.top - from.top), JSON.stringify({ bar, from })).toBeLessThan(1)
      expect(Math.abs(bar.left - from.left), JSON.stringify({ bar, from })).toBeLessThan(1)
      expect(Math.abs(bar.width - from.width), JSON.stringify({ bar, from })).toBeLessThan(1)
      expect(Math.abs(bar.height - from.height), JSON.stringify({ bar, from })).toBeLessThan(1)
      expect(panel.top).toBeGreaterThanOrEqual(bar.bottom)
      expect(Math.abs(panel.left - bar.left)).toBeLessThan(1)
      expect(
        await dialog(page).evaluate(
          (element) => getComputedStyle(element, "::backdrop").backdropFilter,
        ),
      ).toBe("none")
    })

    test("data-lc-search-open on another control opens it from the box, and focus returns to that control", async ({
      page,
    }) => {
      await visit(page, "components/search")
      const opener = page.locator("[data-lc-search-open]").first()
      await opener.scrollIntoViewIfNeeded()
      const id = await opener.getAttribute("data-lc-search-open")
      await opener.click()
      const stationSearch = page.locator(`dialog#${id}`)
      await expect(stationSearch.getByRole("searchbox")).toBeFocused()
      await settled(page)
      const from = await box(page.locator(`[data-slot=search-trigger][aria-controls=${id}]`))
      const bar = await box(stationSearch.locator(".lc-search-bar"))
      expect(Math.abs(bar.top - from.top)).toBeLessThan(40)
      await page.keyboard.press("Escape")
      await expect(stationSearch).toBeHidden()
      await expect(opener).toBeFocused()
    })

    test("A click on the page beside it closes it", async ({ page }) => {
      await visit(page, "components/search")
      await open(page)
      const panel = await box(dialog(page).locator("[data-slot=search-panel]"))
      await page.mouse.click(panel.right + 20, panel.bottom - 10)
      await expect(dialog(page)).toBeHidden()
    })

    test("In right-to-left text it lands on the box too", async ({ page }) => {
      await page.addInitScript(() => {
        document.addEventListener("DOMContentLoaded", () => {
          document.documentElement.dir = "rtl"
        })
      })
      await visit(page, "components/search")
      await open(page)
      const from = await box(anchor(page))
      const bar = await box(dialog(page).locator(".lc-search-bar"))
      expect(Math.abs(bar.right - from.right), JSON.stringify({ bar, from })).toBeLessThan(1)
      expect(Math.abs(bar.width - from.width), JSON.stringify({ bar, from })).toBeLessThan(1)
    })

    test.describe("on a phone", () => {
      test.use({ viewport: { width: 390, height: 844 } })

      test("it spans the screen at the box's top", async ({ page }) => {
        await visit(page, "components/search")
        await open(page)
        const from = await box(anchor(page))
        const form = await box(dialog(page).locator("[data-slot=search-form]"))
        expect(Math.abs(form.top - from.top)).toBeLessThan(1)
        expect(form.left).toBeGreaterThan(8)
        expect(form.left).toBeLessThan(32)
        // Keep both margins equal within the page, excluding any scrollbar gutter.
        const viewport = await box(page.locator("html"))
        expect(Math.abs(viewport.right - form.right - (form.left - viewport.left))).toBeLessThan(1)
      })
    })
  })

  // The trigger is a filled pill from sm up and a plain icon button on phones.
  test.describe("the trigger", () => {
    const look = async (page) => {
      await visit(page, "components/search")
      return page
        .locator(
          "[data-slot=search]:has(dialog[aria-label='Search the workspace']) [data-slot=search-trigger]",
        )
        .evaluate((trigger) => {
          const rect = trigger.getBoundingClientRect()
          return {
            fill: getComputedStyle(trigger).backgroundColor,
            width: rect.width,
            height: rect.height,
          }
        })
    }

    test("the search trigger is a filled pill from sm up", async ({ page }) => {
      const pill = await look(page)
      expect(pill.fill, JSON.stringify(pill)).not.toBe("rgba(0, 0, 0, 0)")
      expect(pill.width, JSON.stringify(pill)).toBeGreaterThan(200)
    })

    test.describe("on a phone", () => {
      test.use({ viewport: { width: 390, height: 844 } })

      test("the search trigger is a plain icon button on phones", async ({ page }) => {
        const icon = await look(page)
        expect(icon.fill, JSON.stringify(icon)).toBe("rgba(0, 0, 0, 0)")
        expect(near(icon.width, icon.height), JSON.stringify(icon)).toBe(true)
        expect(icon.width, JSON.stringify(icon)).toBeLessThan(60)
      })
    })
  })

  // A long label stays one line with an ellipsis (LCUI-42): not-sr-only resets white-space and
  // overflow, which the truncation sets.
  test.describe("a long trigger label", () => {
    const long =
      "スターバックス コーヒー 渋谷スクランブルスクエア店 with a very long place name besides"
    const oneLine = (page, selector) =>
      page.locator(selector).evaluate((span, text) => {
        span.textContent = text
        const style = getComputedStyle(span)
        const line = Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize) * 1.5
        return {
          whiteSpace: style.whiteSpace,
          overflow: style.overflow,
          ellipsis: style.textOverflow,
          clipped: span.scrollWidth > span.clientWidth,
          lines: Math.round(span.getBoundingClientRect().height / line),
        }
      }, long)

    test.describe("on a phone", () => {
      test.use({ viewport: { width: 320, height: 640 } })

      test("the plain trigger keeps to one line with an ellipsis", async ({ page }) => {
        await visit(page, "components/search")
        const result = await oneLine(page, ".lc-search-trigger--plain > span")
        expect(result, JSON.stringify(result)).toMatchObject({
          whiteSpace: "nowrap",
          overflow: "hidden",
          ellipsis: "ellipsis",
          clipped: true,
          lines: 1,
        })
      })
    })

    test("the default pill keeps to one line with an ellipsis from sm up", async ({ page }) => {
      await visit(page, "components/search")
      const result = await oneLine(
        page,
        "[data-slot=search]:has(dialog[aria-label='Search the workspace']) [data-slot=search-trigger] > span",
      )
      expect(result, JSON.stringify(result)).toMatchObject({
        whiteSpace: "nowrap",
        overflow: "hidden",
        ellipsis: "ellipsis",
        clipped: true,
        lines: 1,
      })
    })
  })
})
