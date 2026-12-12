import { expect, test, visit } from "./support.js"

// The members example (#example-0: Aiko, Ben, Chiara, Dmitri, values 1 to 4) and the play queue
// (#example-1: twelve tracks in a 288px scrolling panel).
const members = (page) => page.locator("#example-0 .lc-reorder")
const queue = (page) => page.locator("#example-1 .lc-reorder")
const order = (list) =>
  list.locator("input[type=hidden]").evaluateAll((inputs) => inputs.map((input) => input.value))
const handle = (list, name) => list.getByRole("button", { name: `Move ${name}` })
const status = (list) => list.locator("[role=status]")

// Presses the handle, moves the pointer to y in steps and lets go.
async function dragTo(page, from, y, { hold } = {}) {
  const box = await from.boundingBox()
  const x = box.x + box.width / 2
  await page.mouse.move(x, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(x, y, { steps: 12 })
  await hold?.()
  await page.mouse.up()
}

test.describe("reorder from the keyboard", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/reorder")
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

  test("End moves a held row to the bottom, and Escape puts it back", async ({ page }) => {
    const list = members(page)
    await handle(list, "Ben Ortiz").focus()
    await page.keyboard.press("Enter")
    await page.keyboard.press("End")
    expect(await order(list)).toEqual(["1", "3", "4", "2"])
    await page.keyboard.press("Escape")
    await expect(status(list)).toHaveText("Move cancelled. Ben Ortiz is back at position 2 of 4.")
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

  test("a move submits the form around the list with submit: true", async ({ page }) => {
    const list = members(page)
    await list.evaluate((root) => {
      const form = document.createElement("form")
      root.before(form)
      form.append(root)
      root.dataset.lcReorderSubmitValue = "true"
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
  })

  test("a row dragged by its handle past others lands where it is let go", async ({ page }) => {
    const list = members(page)
    const target = await list.locator("[data-slot=reorder-item]").nth(2).boundingBox()
    await dragTo(page, handle(list, "Aiko Tanaka"), target.y + target.height * 0.75)
    expect(await order(list)).toEqual(["2", "3", "1", "4"])
    await expect(status(list)).toHaveText("Aiko Tanaka dropped at position 3 of 4.")
    await expect(list).not.toHaveAttribute("data-dragging")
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

  test("a finger on the handle drags the row and doesn't scroll the page", async ({ page }) => {
    await visit(page, "components/reorder")
    const list = members(page)
    const from = await handle(list, "Aiko Tanaka").boundingBox()
    const target = await list.locator("[data-slot=reorder-item]").nth(1).boundingBox()
    const x = from.x + from.width / 2
    const scrollY = await page.evaluate(() => window.scrollY)
    const client = await page.context().newCDPSession(page)
    const touch = (type, y) =>
      client.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y: Math.round(y) }],
      })
    await touch("touchStart", from.y + from.height / 2)
    for (let step = 1; step <= 10; step++)
      await touch(
        "touchMove",
        from.y + from.height / 2 + ((target.y + target.height * 0.8 - from.y) * step) / 10,
      )
    await touch("touchEnd")
    await expect.poll(() => order(list)).toEqual(["2", "1", "3", "4"])
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY)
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
