import { expect, setMotion, test, visit } from "./support.js"

// The members example (#example-0: Aiko, Ben, Chiara, Dmitri, values 1 to 4) and the play queue
// (#example-1: twelve tracks in a 288px scrolling panel).
const members = (page) => page.locator("#example-0 .lc-reorder")
const queue = (page) => page.locator("#example-1 .lc-reorder")
const order = (list) =>
  list.locator("input[type=hidden]").evaluateAll((inputs) => inputs.map((input) => input.value))
const handle = (list, name) => list.getByRole("button", { name: `Move ${name}` })
// The list in the middle of the viewport: near its edge a drag scrolls the page, and a pointer
// outside it goes nowhere in some engines.
const inView = (list) => list.evaluate((root) => root.scrollIntoView({ block: "center" }))
const status = (list) => list.locator("[role=status]")

// Presses the handle, moves the pointer to y in steps and lets go.
async function dragTo(page, from, y, { hold, dropped } = {}) {
  const box = await from.boundingBox()
  const x = box.x + box.width / 2
  await page.mouse.move(x, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(x, y, { steps: 12 })
  await hold?.()
  await page.mouse.up()
  // Let the drop frame start before checking for its end.
  await page.evaluate(() => new Promise(requestAnimationFrame))
  await dropped?.()
  // The dropped row slides into its place; the next press waits for it to rest.
  await expect(page.locator("[data-dropping]")).toHaveCount(0)
}

test.describe("reorder from the keyboard", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/reorder")
  })

  test("the held track stays in the queue viewport through moves, cancel and drop", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 790 })
    await page.emulateMedia({ reducedMotion: "reduce" })
    const list = queue(page)
    const track = handle(list, "So What")
    await inView(page.locator("#example-1 .overflow-y-auto"))
    await track.focus()
    const top = await page.evaluate(() => scrollY)
    const before = await order(list)
    for (const key of ["Space", "End", "ArrowUp", "Escape", "Space", "End", "Space"]) {
      await page.keyboard.press(key)
      await expect(track).toBeFocused()
      await expect(track).toBeInViewport({ ratio: 1 })
      expect(await page.evaluate(() => scrollY)).toBe(top)
      if (key === "Escape") expect(await order(list)).toEqual(before)
    }
    expect(await order(list)).toEqual([...before.slice(1), before[0]])
    await expect(list).not.toHaveAttribute("data-holding")
  })

  test("Space picks a row up, the arrows move it, Space drops it; each step is announced", async ({
    page,
  }) => {
    const list = members(page)
    await handle(list, "Aiko Tanaka").focus()
    await page.keyboard.press("Space")
    await expect(status(list)).toHaveText("Aiko Tanaka picked up. Position 1 of 4.")
    await expect(list.locator("[data-slot=reorder-item]").first()).toHaveAttribute(
      "data-grabbed",
      "",
    )

    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("ArrowDown")
    await expect(status(list)).toHaveText("Aiko Tanaka moved to position 3 of 4.")
    await expect(handle(list, "Aiko Tanaka")).toBeFocused()

    await list.evaluate((root) =>
      root.addEventListener("lc-reorder:change", ({ detail }) => {
        window.changed = { from: detail.from, to: detail.to, order: detail.order }
      }),
    )
    await page.keyboard.press("Space")
    await expect(status(list)).toHaveText("Aiko Tanaka dropped at position 3 of 4.")
    expect(await page.evaluate(() => window.changed)).toEqual({
      from: 0,
      to: 2,
      order: ["2", "3", "1", "4"],
    })
    expect(await order(list)).toEqual(["2", "3", "1", "4"])
    await expect(list.locator("[data-grabbed]")).toHaveCount(0)
  })

  test("a held second row moves to the top with ArrowUp or Home, and to the bottom with ArrowDown", async ({
    page,
  }) => {
    const list = members(page)
    await handle(list, "Ben Ortiz").focus()
    await page.keyboard.press("Space")
    await page.keyboard.press("ArrowUp")
    await page.keyboard.press("Space")
    expect(await order(list)).toEqual(["2", "1", "3", "4"])

    await handle(list, "Chiara Rossi").focus()
    await page.keyboard.press("Space")
    await page.keyboard.press("Home")
    await page.keyboard.press("Space")
    expect(await order(list)).toEqual(["3", "2", "1", "4"])

    await handle(list, "Dmitri Volkov").focus()
    await page.keyboard.press("Space")
    await page.keyboard.press("ArrowUp")
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("Space")
    expect(await order(list)).toEqual(["3", "2", "1", "4"])
  })

  test("End moves a held row to the bottom, and Escape puts it back", async ({ page }) => {
    const list = members(page)
    await handle(list, "Ben Ortiz").focus()
    await page.keyboard.press("Enter")
    await page.keyboard.press("End")
    expect(await order(list)).toEqual(["1", "3", "4", "2"])
    await page.keyboard.press("Escape")
    await expect(status(list)).toHaveText("Move canceled. Ben Ortiz is back at position 2 of 4.")
    expect(await order(list)).toEqual(["1", "2", "3", "4"])
    await expect(handle(list, "Ben Ortiz")).toBeFocused()
  })

  test("with nothing held the arrows move between handles, one Tab stop for all", async ({
    page,
  }) => {
    const list = members(page)
    await handle(list, "Aiko Tanaka").focus()
    await page.keyboard.press("ArrowDown")
    await expect(handle(list, "Ben Ortiz")).toBeFocused()
    await expect(handle(list, "Ben Ortiz")).toHaveAttribute("tabindex", "0")
    await expect(handle(list, "Aiko Tanaka")).toHaveAttribute("tabindex", "-1")
    await page.keyboard.press("ArrowUp")
    await expect(handle(list, "Aiko Tanaka")).toBeFocused()
    expect(await order(list)).toEqual(["1", "2", "3", "4"])
  })

  test("holding Space keeps the row picked up until the next press @LCUI-145-hold", async ({
    page,
  }) => {
    const list = members(page)
    await handle(list, "Aiko Tanaka").focus()
    await page.keyboard.down("Space")
    await page.keyboard.down("Space")
    await page.keyboard.up("Space")
    await expect(list).toHaveAttribute("data-holding")
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("Space")
    await expect(list).not.toHaveAttribute("data-holding")
    expect(await order(list)).toEqual(["2", "1", "3", "4"])
  })

  test("removing the active row leaves one reachable handle @LCUI-145-remove", async ({ page }) => {
    const list = members(page)
    await handle(list, "Aiko Tanaka").focus()
    await page.keyboard.press("ArrowDown")
    await handle(list, "Ben Ortiz").evaluate((button) =>
      button.closest("[data-slot=reorder-item]").remove(),
    )
    await expect(list.locator('[data-slot=reorder-handle][tabindex="0"]')).toHaveCount(1)
    await expect(handle(list, "Aiko Tanaka")).toHaveAttribute("tabindex", "0")
  })

  test("a move submits the form around the list with submit: true", async ({ page }) => {
    const list = members(page)
    await list.evaluate((root) => {
      const form = document.createElement("form")
      root.before(form)
      form.append(root)
      root.dataset.lcReorderSubmit = "true"
      form.addEventListener("submit", (event) => {
        event.preventDefault()
        window.sent = new FormData(form).getAll("member_ids[]")
      })
    })
    await handle(list, "Dmitri Volkov").focus()
    await page.keyboard.press("Space")
    await page.keyboard.press("Home")
    await page.keyboard.press("Space")
    await expect.poll(() => page.evaluate(() => window.sent)).toEqual(["4", "1", "2", "3"])
  })

  test("a morph keeps the handles' Tab stop", async ({ page }) => {
    const list = members(page)
    await handle(list, "Aiko Tanaka").focus()
    await page.keyboard.press("ArrowDown")
    const kept = await handle(list, "Ben Ortiz").evaluate((element) => {
      const event = new CustomEvent("turbo:before-morph-attribute", {
        bubbles: true,
        cancelable: true,
        detail: { attributeName: "tabindex" },
      })
      element.dispatchEvent(event)
      return event.defaultPrevented
    })
    expect(kept).toBe(true)
  })
})

test.describe("reorder with a pointer", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/reorder")
    await inView(members(page))
  })

  // A child's colour fade can bubble a transitionend even when the row never moved.
  const isolateRow = (page) =>
    page.addStyleTag({ content: "[data-slot=reorder-item] * { transition: none !important }" })

  for (const mode of ["system", "device", "reduced", "none"]) {
    test(`drop then cancel a second drag (${mode}) @LCUI-165-drop-${mode}`, async ({ page }) => {
      await setMotion(page, mode)
      await isolateRow(page)
      const list = members(page)
      const from = handle(list, "Aiko Tanaka")
      const rows = list.locator("[data-slot=reorder-item]")
      const target = await rows.nth(2).boundingBox()
      await list.evaluate((node) => {
        const form = document.createElement("form")
        form.id = "members"
        node.before(form)
        for (const input of node.querySelectorAll("input")) input.setAttribute("form", form.id)
      })
      await from.focus()
      await dragTo(page, from, target.y + target.height * 0.75, {
        hold: async () => {
          const properties = await rows
            .nth(1)
            .evaluate((row) => getComputedStyle(row).transitionProperty)
          expect.soft(properties.includes("transform")).toBe(mode === "system")
        },
      })
      await expect(from).toBeFocused()
      await expect(status(list)).toHaveText("Aiko Tanaka dropped at position 3 of 4.")
      await dragTo(page, from, target.y - target.height, {
        hold: () => page.keyboard.press("Escape"),
      })
      await expect(list).not.toHaveAttribute("data-dragging")
      await expect(from).toBeFocused()
      const submitted = await page
        .locator("form#members")
        .evaluate((form) => new FormData(form).getAll("member_ids[]"))
      expect(submitted).toEqual(["2", "3", "1", "4"])
    })
  }

  test("a cancelled drop clears its state @LCUI-165-cancel", async ({ page }) => {
    await isolateRow(page)
    await page.addStyleTag({ content: "[data-dropping] { transition-duration: 10s !important }" })
    const list = members(page)
    const target = await list.locator("[data-slot=reorder-item]").nth(2).boundingBox()
    await dragTo(page, handle(list, "Aiko Tanaka"), target.y + target.height * 0.75, {
      dropped: async () => {
        const dropping = list.locator("[data-dropping]")
        await expect(dropping).toHaveCount(1)
        await dropping.evaluate((row) => {
          for (const animation of row.getAnimations()) animation.cancel()
        })
      },
    })
    expect(await order(list)).toEqual(["2", "3", "1", "4"])
  })

  test("a row dragged by its handle past others lands where it is let go", async ({ page }) => {
    const list = members(page)
    const target = await list.locator("[data-slot=reorder-item]").nth(2).boundingBox()
    await dragTo(page, handle(list, "Aiko Tanaka"), target.y + target.height * 0.75)
    expect(await order(list)).toEqual(["2", "3", "1", "4"])
    await expect(status(list)).toHaveText("Aiko Tanaka dropped at position 3 of 4.")
    await expect(list).not.toHaveAttribute("data-dragging")
  })

  test("the second row dragged to the top lands first, and the next to last lands last", async ({
    page,
  }) => {
    const list = members(page)
    const items = list.locator("[data-slot=reorder-item]")
    const top = await items.first().boundingBox()
    await dragTo(page, handle(list, "Ben Ortiz"), top.y + 3)
    expect(await order(list)).toEqual(["2", "1", "3", "4"])

    const bottom = await items.last().boundingBox()
    await dragTo(page, handle(list, "Ben Ortiz"), bottom.y + bottom.height - 3)
    expect(await order(list)).toEqual(["1", "3", "4", "2"])

    // Past either end of the list is the end.
    await dragTo(page, handle(list, "Dmitri Volkov"), top.y - 60)
    expect(await order(list)).toEqual(["4", "1", "3", "2"])
  })

  test("a lifted row has all four corners round, and the group's corners go to the row that ends first", async ({
    page,
  }) => {
    const list = members(page)
    const items = list.locator("[data-slot=reorder-item]")
    const radius = (item) =>
      item.evaluate((element) => {
        const style = getComputedStyle(element)
        return [
          style.borderTopLeftRadius,
          style.borderTopRightRadius,
          style.borderBottomLeftRadius,
          style.borderBottomRightRadius,
        ]
      })
    const top = await items.first().boundingBox()
    const box = await handle(list, "Aiko Tanaka").boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2, box.y + 30, { steps: 5 })
    await expect(items.first()).toHaveAttribute("data-grabbed", "")
    const group = await list
      .locator("[data-slot=reorder-list]")
      .evaluate((ul) => getComputedStyle(ul).borderTopLeftRadius)
    await expect.poll(() => radius(items.first())).toEqual([group, group, group, group])
    const lifted = await radius(items.first())
    await page.mouse.move(box.x + box.width / 2, top.y + top.height * 1.6, { steps: 8 })
    await page.mouse.up()
    expect(await order(list)).toEqual(["2", "1", "3", "4"])
    await expect.poll(async () => (await radius(items.first()))[0]).toBe(lifted[0])
    expect((await radius(items.first()))[2]).toBe("0px")
    expect((await radius(items.nth(1)))[0]).toBe("0px")
  })

  test("a press without a drag moves nothing", async ({ page }) => {
    const list = members(page)
    await handle(list, "Ben Ortiz").click()
    expect(await order(list)).toEqual(["1", "2", "3", "4"])
  })

  test("Escape during a drag puts the row back", async ({ page }) => {
    const list = members(page)
    const target = await list.locator("[data-slot=reorder-item]").nth(3).boundingBox()
    await dragTo(page, handle(list, "Aiko Tanaka"), target.y + target.height / 2, {
      hold: async () => {
        await expect(list).toHaveAttribute("data-dragging", "")
        await page.keyboard.press("Escape")
        await expect(list).not.toHaveAttribute("data-dragging")
      },
    })
    expect(await order(list)).toEqual(["1", "2", "3", "4"])
  })

  test("the list scrolls while a row is held near the edge of its scroller", async ({ page }) => {
    const list = queue(page)
    const scroller = page.locator("#example-1 .overflow-y-auto")
    await scroller.scrollIntoViewIfNeeded()
    const edge = await scroller.boundingBox()
    await dragTo(page, handle(list, "So What"), edge.y + edge.height - 4, {
      hold: () =>
        expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBeGreaterThan(200),
    })
    const moved = await order(list)
    expect(moved.indexOf("1")).toBeGreaterThan(5)
  })
})

test.describe("reorder by touch", () => {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "touch input through the DevTools protocol",
  )
  test.use({ hasTouch: true })

  // Touches through the DevTools protocol: moves from the point where the finger went down to
  // each y in turn, then lifts.
  async function finger(page, x, y) {
    const client = await page.context().newCDPSession(page)
    const touch = (type, at) =>
      client.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y: Math.round(at) }],
      })
    return {
      down: () => touch("touchStart", y),
      move: async (to, steps = 10) => {
        for (let step = 1; step <= steps; step++)
          await touch("touchMove", y + ((to - y) * step) / steps)
        y = to
      },
      up: () => touch("touchEnd", y),
    }
  }

  test("a finger on the handle drags the row and doesn't scroll the page", async ({ page }) => {
    await visit(page, "components/reorder")
    const list = members(page)
    await inView(list)
    const from = await handle(list, "Aiko Tanaka").boundingBox()
    const target = await list.locator("[data-slot=reorder-item]").nth(1).boundingBox()
    const scrollY = await page.evaluate(() => window.scrollY)
    const touch = await finger(page, from.x + from.width / 2, from.y + from.height / 2)
    await touch.down()
    await touch.move(target.y + target.height * 0.8)
    await touch.up()
    await expect.poll(() => order(list)).toEqual(["2", "1", "3", "4"])
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY)
  })

  test("a finger on the handle moves the second row to the top and the next to last to the bottom", async ({
    page,
  }) => {
    await visit(page, "components/reorder")
    const list = members(page)
    await inView(list)
    const items = list.locator("[data-slot=reorder-item]")
    const [top, bottom] = [await items.first().boundingBox(), await items.last().boundingBox()]
    const grip = await handle(list, "Ben Ortiz").boundingBox()
    const touch = await finger(page, grip.x + grip.width / 2, grip.y + grip.height / 2)
    await touch.down()
    await touch.move(top.y + 3)
    await touch.up()
    await expect.poll(() => order(list)).toEqual(["2", "1", "3", "4"])

    const again = await handle(list, "Ben Ortiz").boundingBox()
    const second = await finger(page, again.x + again.width / 2, again.y + again.height / 2)
    await second.down()
    await second.move(bottom.y + bottom.height - 3)
    await second.up()
    await expect.poll(() => order(list)).toEqual(["1", "3", "4", "2"])
  })
})

// The bookmarks example (#example-4): drag: :row, each row with a link.
test.describe("reorder by the whole row", () => {
  const bookmarks = (page) => page.locator("#example-4 .lc-reorder")
  const row = (list, name) => list.locator("[data-slot=reorder-item]", { hasText: name })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/reorder")
    await inView(bookmarks(page))
  })

  test("a mouse drags a row by its title, and a press on its link is still a click", async ({
    page,
  }) => {
    const list = bookmarks(page)
    const [from, to] = [
      await row(list, "Release notes").locator("[data-slot=list-item-title]").boundingBox(),
      await row(list, "Roadmap").boundingBox(),
    ]
    await page.mouse.move(from.x + 4, from.y + from.height / 2)
    await page.mouse.down()
    await page.mouse.move(from.x + 4, to.y + to.height * 0.75, { steps: 12 })
    await page.mouse.up()
    expect(await order(list)).toEqual(["2", "3", "1"])

    const link = await row(list, "Roadmap").getByRole("link", { name: "Open" }).boundingBox()
    await page.mouse.move(link.x + 3, link.y + link.height / 2)
    await page.mouse.down()
    await page.mouse.move(link.x + 3, link.y - 60, { steps: 8 })
    await page.mouse.up()
    expect(await order(list)).toEqual(["3", "2", "1"])
    await expect(page).toHaveURL(/components\/reorder/)
  })

  test("a click on a link in a row follows it and moves nothing", async ({ page }) => {
    const list = bookmarks(page)
    await row(list, "Release notes").getByRole("link", { name: "Open" }).click()
    await expect(page).toHaveURL(/\/docs/)
  })

  test("a press in a field is the field's own", async ({ page }) => {
    const list = bookmarks(page)
    await list.evaluate((root) => {
      const field = Object.assign(document.createElement("input"), { value: "note" })
      root.querySelector("[data-slot=reorder-item]").append(field)
    })
    const field = await list.locator("input[type=text], input:not([type])").first().boundingBox()
    await page.mouse.move(field.x + 5, field.y + field.height / 2)
    await page.mouse.down()
    await page.mouse.move(field.x + 5, field.y + 90, { steps: 8 })
    await page.mouse.up()
    expect(await order(list)).toEqual(["1", "2", "3"])
  })

  test.describe("by touch", () => {
    test.skip(
      ({ browserName }) => browserName !== "chromium",
      "touch input through the DevTools protocol",
    )
    test.use({ hasTouch: true })

    // A finger on a row's title: down, then each step of the way to y, then up. between runs once
    // the finger is down, before it moves.
    async function press(page, row, { to, between = async () => {} }) {
      const from = await row.locator("[data-slot=list-item-title]").boundingBox()
      const client = await page.context().newCDPSession(page)
      const x = from.x + 6
      const y = from.y + from.height / 2
      const touch = (type, at) =>
        client.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x, y: Math.round(at) }],
        })
      await touch("touchStart", y)
      await between()
      for (let step = 1; step <= 10; step++) await touch("touchMove", y + ((to - y) * step) / 10)
      await touch("touchEnd", to)
    }

    test("a long press lifts the row and moves it, without scrolling the page", async ({
      page,
    }) => {
      const list = bookmarks(page)
      const top = await row(list, "Release notes").boundingBox()
      const scrollY = await page.evaluate(() => window.scrollY)
      await press(page, row(list, "Roadmap"), {
        to: top.y + 3,
        between: () => expect(row(list, "Roadmap")).toHaveAttribute("data-grabbed", ""),
      })
      await expect.poll(() => order(list)).toEqual(["3", "1", "2"])
      expect(await page.evaluate(() => window.scrollY)).toBe(scrollY)
    })

    test("a finger that moves at once is scrolling: the row never lifts", async ({ page }) => {
      const list = bookmarks(page)
      const roadmap = row(list, "Roadmap")
      await page.clock.install()
      const from = await roadmap.boundingBox()
      await press(page, roadmap, { to: from.y - 120 })
      // Past the long press's time, with the finger up.
      await page.clock.runFor(1000)
      await expect(roadmap).not.toHaveAttribute("data-grabbed")
      expect(await order(list)).toEqual(["1", "2", "3"])
    })
  })
})

// The dictionaries example (#example-2): rows of the page's own, each with a Remove form, the
// order sent from the list's own form (url:); Jitendex's and KANJIDIC's rows hold a line of
// language chips that reorder on their own.
test.describe("reorder rows of your own, and chips inside them", () => {
  const dictionaries = (page) => page.locator("#example-2 .lc-reorder").first()
  const languages = (page, slug) => page.locator(`#example-2 [id$="-${slug}-languages"]`)
  // A list's own fields, not those of a list inside it.
  const own = (list) =>
    list.evaluate((root) =>
      [...root.querySelectorAll("[data-slot=reorder-value]")]
        .filter((input) => input.closest(".lc-reorder") === root)
        .map((input) => input.value),
    )
  // What the list's own form sends when a move submits it; the docs page goes nowhere.
  const sent = (page) =>
    page.evaluate(() => {
      window.sent = []
      document.addEventListener(
        "submit",
        (event) => {
          event.preventDefault()
          window.sent.push({ form: event.target.id, data: [...new FormData(event.target)] })
        },
        true,
      )
    })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/reorder")
    await dictionaries(page).scrollIntoViewIfNeeded()
  })

  test("a row moves from the keyboard and its list's own form sends the order, without the chips' fields", async ({
    page,
  }) => {
    const list = dictionaries(page)
    await sent(page)
    await handle(list, "Jitendex").focus()
    await page.keyboard.press("ArrowDown")
    await expect(handle(list, "KANJIDIC")).toBeFocused()
    await page.keyboard.press("ArrowUp")
    await page.keyboard.press("Space")
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("Space")

    await expect(status(list).last()).toHaveText("Jitendex dropped at position 2 of 3.")
    expect(await own(list)).toEqual(["kanjidic", "jitendex", "jmnedict"])
    await expect.poll(() => page.evaluate(() => window.sent.length)).toBe(1)
    const [{ form, data }] = await page.evaluate(() => window.sent)
    expect(form).toMatch(/-dictionaries-form$/)
    const params = new URLSearchParams(data)
    expect(params.getAll("dictionary_ids[]")).toEqual(["kanjidic", "jitendex", "jmnedict"])
    expect(params.get("_method")).toBe("patch")
    expect(params.has("languages[]")).toBe(false)
    // Each row still holds its own form.
    await expect(list.getByRole("button", { name: "Remove" })).toHaveCount(3)
  })

  test("the chips in a row move along their line with the left and right arrows, and only they move", async ({
    page,
  }) => {
    const chips = languages(page, "jitendex")
    await sent(page)
    await handle(chips, "French").focus()
    await page.keyboard.press("ArrowLeft")
    await expect(handle(chips, "English")).toBeFocused()
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("Space")
    await expect(status(chips)).toHaveText("French picked up. Position 2 of 3.")
    await page.keyboard.press("ArrowRight")
    await expect(status(chips)).toHaveText("French moved to position 3 of 3.")
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("Space")

    expect(await own(chips)).toEqual(["english", "german", "french"])
    expect(await own(dictionaries(page))).toEqual(["jitendex", "kanjidic", "jmnedict"])
    await expect(dictionaries(page)).not.toHaveAttribute("data-holding")
    await expect
      .poll(() => page.evaluate(() => window.sent.map(({ form }) => form)))
      .toEqual([expect.stringMatching(/-jitendex-languages-form$/)])
  })

  test("a chip dragged along its line lands where it is let go", async ({ page }) => {
    const chips = languages(page, "jitendex")
    const from = await handle(chips, "English").boundingBox()
    const target = await chips.locator("[data-slot=reorder-item]").nth(2).boundingBox()
    const y = from.y + from.height / 2
    await page.mouse.move(from.x + from.width / 2, y)
    await page.mouse.down()
    await page.mouse.move(target.x + target.width * 0.7, y, { steps: 12 })
    await expect(chips).toHaveAttribute("data-dragging", "")
    await page.mouse.up()

    expect(await own(chips)).toEqual(["french", "german", "english"])
    await expect(status(chips)).toHaveText("English dropped at position 3 of 3.")
    expect(await own(dictionaries(page))).toEqual(["jitendex", "kanjidic", "jmnedict"])
    await expect(dictionaries(page)).not.toHaveAttribute("data-dragging")
  })
})

// The plain example (#example-3): English, French and German, German with draggable: false, drawn
// with no list group, its form given data-turbo-frame.
test.describe("a plain list with an item that doesn't drag", () => {
  const values = (list) =>
    list
      .locator("[data-slot=reorder-value]")
      .evaluateAll((inputs) => inputs.map((input) => input.value))
  const languages = (page) => page.locator("#example-3 .lc-reorder")

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/reorder")
  })

  test("draws no list group, shows the fixed item no handle and gives the form its attributes", async ({
    page,
  }) => {
    const list = languages(page)
    await expect(list.locator(".lc-list-group, [data-slot=list-row]")).toHaveCount(0)
    await expect(list.locator("[data-slot=reorder-handle]:visible")).toHaveCount(2)
    await expect(handle(list, "German")).toBeHidden()
    await expect(list.locator("form[data-slot=reorder-form]")).toHaveAttribute(
      "data-turbo-frame",
      "_top",
    )
    expect(await values(list)).toEqual(["en", "fr", "de"])
  })

  test("the handles still move their rows, from the keyboard and a drag", async ({ page }) => {
    const list = languages(page)
    await handle(list, "English").focus()
    await page.keyboard.press("Space")
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("Space")
    expect(await values(list)).toEqual(["fr", "en", "de"])
    await expect(list.locator("[data-slot=reorder-item][data-grabbed]")).toHaveCount(0)
  })

  test("data-fixed on an item, set or removed by a script, takes its handle away or gives it back", async ({
    page,
  }) => {
    const list = languages(page)
    const item = (name) => list.locator("[data-slot=reorder-item]", { hasText: name })
    // English holds the Tab stop; fixed, it hands it to the next handle that moves.
    await item("English").evaluate((li) => li.setAttribute("data-fixed", ""))
    await expect(handle(list, "English")).toBeHidden()
    await expect(handle(list, "French")).toHaveAttribute("tabindex", "0")

    await item("German").evaluate((li) => li.removeAttribute("data-fixed"))
    await expect(handle(list, "German")).toBeVisible()
    await handle(list, "French").focus()
    await page.keyboard.press("ArrowDown")
    await expect(handle(list, "German")).toBeFocused()
    await page.keyboard.press("Space")
    await page.keyboard.press("ArrowUp")
    await page.keyboard.press("Space")
    expect(await values(list)).toEqual(["en", "de", "fr"])
  })
})
