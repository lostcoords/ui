import { expect, test, visit } from "./support.js"

// lc_search with history: true, history_limit: 3 (the Search page's "Recent searches" example).
test.describe("recent searches", () => {
  const KEY = "lc-search:example-1-search"
  const dialog = (page) => page.getByRole("dialog", { name: "Search the team", exact: true })
  const field = (page) => dialog(page).getByRole("searchbox")
  const history = (page) => dialog(page).getByRole("group", { name: "Recent searches" })
  const recent = (page) => dialog(page).locator("[data-slot=search-recent]")
  const stored = (page) => page.evaluate((key) => localStorage.getItem(key), KEY)
  const open = async (page) => {
    await page.getByRole("button", { name: "Search people…" }).click()
    await expect(field(page)).toBeFocused()
  }
  // Starts with queries already kept on the device, newest first.
  const keep = (page, queries) =>
    page.addInitScript(({ key, queries }) => localStorage.setItem(key, JSON.stringify(queries)), {
      key: KEY,
      queries,
    })

  test("remove a query without recalling it, then clear the last one", async ({ page }) => {
    await keep(page, ["Sam", "Ada"])
    await visit(page, "components/search")
    await open(page)
    await history(page).getByRole("button", { name: "Remove Ada" }).click()
    expect(JSON.parse(await stored(page))).toEqual(["Sam"])
    await expect(field(page)).toHaveValue("")
    const last = history(page).getByRole("button", { name: "Remove Sam" })
    await expect(last).toBeFocused()
    await last.press("Enter")
    await expect(field(page)).toBeFocused()
    await expect(history(page)).toBeHidden()
    expect(await stored(page)).toBeNull()
  })

  test("With nothing kept there is no recent group", async ({ page }) => {
    await visit(page, "components/search")
    await open(page)
    await expect(history(page)).toBeHidden()
    await expect(dialog(page).locator("[data-slot=search-result]:visible")).toHaveCount(3)
  })

  test("Opening a result keeps its query, offered once the field is empty", async ({ page }) => {
    await visit(page, "components/search")
    await open(page)
    await field(page).fill("sam")
    await page.keyboard.press("Enter")
    await expect(dialog(page)).toBeHidden()
    expect(JSON.parse(await stored(page))).toEqual(["sam"])

    await open(page)
    await expect(history(page)).toBeHidden()
    await field(page).fill("")
    await expect(history(page)).toBeVisible()
    await expect(recent(page)).toHaveText(["sam"])
    await field(page).fill("a")
    await expect(history(page)).toBeHidden()
  })

  test("It keeps the newest queries, each once, up to the limit", async ({ page }) => {
    await keep(page, ["sam", "rin", "alex"])
    await visit(page, "components/search")
    await open(page)
    await field(page).fill("RIN ")
    await page.keyboard.press("Enter")
    await expect(dialog(page)).toBeHidden()
    await open(page)
    await field(page).fill("design")
    await page.keyboard.press("Enter")
    await expect(dialog(page)).toBeHidden()
    expect(JSON.parse(await stored(page))).toEqual(["design", "RIN", "sam"])
  })

  test("The arrows reach the recent queries ahead of the results, and Enter searches one again", async ({
    page,
  }) => {
    await keep(page, ["rin", "sam"])
    await visit(page, "components/search")
    await open(page)
    await expect(recent(page)).toHaveText(["rin", "sam"])
    await page.keyboard.press("ArrowDown")
    await expect(recent(page).first()).toBeFocused()
    await page.keyboard.press("ArrowDown")
    await expect(recent(page).nth(1)).toBeFocused()
    await page.keyboard.press("ArrowDown")
    await expect(dialog(page).locator("[data-slot=search-result]").first()).toBeFocused()
    await page.keyboard.press("ArrowUp")
    await page.keyboard.press("Enter")
    await expect(field(page)).toBeFocused()
    await expect(field(page)).toHaveValue("sam")
    await expect(history(page)).toBeHidden()
    await expect(dialog(page).locator("[data-slot=search-result]:visible")).toHaveText(/Sam Kim/)
    await expect(dialog(page).getByRole("status")).toHaveText("1 result")
  })

  test("Clear forgets them and hands focus to the field", async ({ page }) => {
    await keep(page, ["rin", "sam"])
    await visit(page, "components/search")
    await open(page)
    await history(page).getByRole("button", { name: "Clear", exact: true }).click()
    await expect(history(page)).toBeHidden()
    await expect(field(page)).toBeFocused()
    expect(await stored(page)).toBeNull()
    await page.keyboard.press("ArrowDown")
    await expect(dialog(page).locator("[data-slot=search-result]").first()).toBeFocused()
  })

  test("A browser that refuses storage still searches, and keeps nothing", async ({ page }) => {
    // Only for the search's key: the docs site keeps settings of its own.
    await page.addInitScript((key) => {
      for (const method of ["getItem", "setItem", "removeItem"]) {
        const original = Storage.prototype[method]
        Storage.prototype[method] = function (name, ...rest) {
          if (name === key) throw new DOMException("Denied", "SecurityError")
          return original.call(this, name, ...rest)
        }
      }
    }, KEY)
    const errors = []
    page.on("pageerror", (error) => errors.push(error.message))
    await visit(page, "components/search")
    await open(page)
    await expect(history(page)).toBeHidden()
    await field(page).fill("sam")
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/#sam-kim$/)
    expect(errors).toEqual([])
  })
})

// lc_search history_items: :results on the Search page's dropdown example: the results opened, kept.
test.describe("recently opened results", () => {
  const KEY = "lc-search:example-2-search"
  const dialog = (page) => page.getByRole("dialog", { name: "Search cafes", exact: true })
  const history = (page) => dialog(page).getByRole("group", { name: "Recently opened" })
  const recent = (page) => dialog(page).locator("[data-slot=search-recent]")
  const stored = (page) =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), KEY)
  const open = async (page) => {
    await page.getByRole("button", { name: "Station, area or cafe…" }).click()
    await expect(dialog(page).getByRole("searchbox")).toBeFocused()
  }
  const keep = (page, entries) =>
    page.addInitScript(({ key, entries }) => localStorage.setItem(key, JSON.stringify(entries)), {
      key: KEY,
      entries,
    })

  test("remove by URL without opening it or losing a newer choice from another tab", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    const first = { url: "#one", title: "A $& B", detail: "One" }
    const second = { url: "#two", title: "Two", detail: "" }
    const added = { url: "#three", title: "Three", detail: "" }
    await keep(page, [first, second])
    await visit(page, "components/search")
    await open(page)
    const url = page.url()
    await page.evaluate(({ key, entries }) => localStorage.setItem(key, JSON.stringify(entries)), {
      key: KEY,
      entries: [added, first, second],
    })
    await history(page).getByRole("button", { name: "Remove A $& B" }).press("Enter")
    await expect(page).toHaveURL(url)
    await expect(history(page).getByRole("button", { name: "Remove Two" })).toBeFocused()
    expect(await stored(page)).toEqual([added, second])
    await expect(recent(page)).toHaveCount(2)
  })

  test("Opening a result keeps it, and it comes back with its title and detail", async ({
    page,
  }) => {
    await visit(page, "components/search")
    await open(page)
    await expect(history(page)).toBeHidden()
    await dialog(page)
      .getByRole("link", { name: /Komorebi Coffee/ })
      .click()
    await expect(dialog(page)).toBeHidden()
    expect(await stored(page)).toEqual([
      { url: "#komorebi-coffee", title: "Komorebi Coffee", detail: "Ebisu · 9 min" },
    ])
    await open(page)
    await expect(history(page)).toBeVisible()
    await expect(recent(page)).toHaveCount(1)
    await expect(recent(page)).toHaveAttribute("href", "#komorebi-coffee")
    await expect(recent(page).locator("[data-slot=search-result-title]")).toHaveText(
      "Komorebi Coffee",
    )
    await expect(recent(page).locator("[data-slot=search-result-detail]")).toHaveText(
      "Ebisu · 9 min",
    )
    await dialog(page).getByRole("searchbox").fill("s")
    await expect(history(page)).toBeHidden()
  })

  test("The arrows reach a recent result, and Enter opens it and puts it first", async ({
    page,
  }) => {
    await keep(page, [
      { url: "#sagyo-cafe", title: "Sagyo Cafe", detail: "Shibuya · 4 min" },
      { url: "#library-lounge", title: "Library Lounge", detail: "" },
    ])
    await visit(page, "components/search")
    await open(page)
    await expect(recent(page)).toHaveCount(2)
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("ArrowDown")
    await expect(recent(page).nth(1)).toBeFocused()
    await page.keyboard.press("Enter")
    await expect(dialog(page)).toBeHidden()
    await expect(page).toHaveURL(/#library-lounge$/)
    expect((await stored(page)).map((entry) => entry.url)).toEqual([
      "#library-lounge",
      "#sagyo-cafe",
    ])
  })

  test("A kept link to another site never shows", async ({ page }) => {
    await keep(page, [
      { url: "https://example.com/", title: "Elsewhere", detail: "" },
      { url: "#sagyo-cafe", title: "Sagyo Cafe", detail: "" },
    ])
    await visit(page, "components/search")
    await open(page)
    await expect(recent(page)).toHaveCount(1)
    await expect(recent(page)).toHaveAttribute("href", "#sagyo-cafe")
  })
})
