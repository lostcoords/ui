import { expect, settled, test, visit } from "./support.js"

test.describe("sort links", () => {
  const headers = (page) => page.locator("#example-1 [data-example-preview] thead th")

  // The page is sorted by Due, the column's default, until a sort link names another. A sort is
  // the server's: each header links to the page in its order.
  test("the sorted column says so with aria-sort, and each header links to its order", async ({
    page,
  }) => {
    await visit(page, "components/table")
    await expect(headers(page).nth(1)).toHaveAttribute("aria-sort", "ascending")
    await expect(headers(page).nth(0)).not.toHaveAttribute("aria-sort", /.+/)

    const card = headers(page).nth(0).getByRole("link", { name: "Card" })
    const due = headers(page).nth(1).getByRole("link", { name: "Due" })
    expect(new URL(await card.getAttribute("href"), page.url()).search).toBe(
      "?direction=asc&sort=front",
    )
    expect(new URL(await due.getAttribute("href"), page.url()).search).toBe(
      "?direction=desc&sort=due",
    )
    // Ease asks for the easiest cards first (first: :desc).
    const ease = headers(page).nth(2).getByRole("link", { name: "Ease" })
    expect(new URL(await ease.getAttribute("href"), page.url()).search).toBe(
      "?direction=desc&sort=ease",
    )

    await due.focus()
    await expect(due).toBeFocused()
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/[?&]sort=due/)
    await expect(page).toHaveURL(/[?&]direction=desc/)
  })
})

test.describe("row selection", () => {
  const example = (page) => page.locator("#example-2 [data-example-preview]")
  const rows = (page) => example(page).locator("tbody tr")
  const box = (page, index) => rows(page).nth(index).getByRole("checkbox")
  const all = (page) => example(page).getByRole("checkbox", { name: "Select all rows" })
  const bar = (page) => example(page).locator("[data-slot=table-bar]")
  const status = (page) => example(page).getByRole("status")
  const selected = (page) =>
    rows(page).evaluateAll((rows) =>
      rows.flatMap((row, index) => (row.hasAttribute("data-lc-selected") ? [index] : [])),
    )

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/table")
    await example(page).scrollIntoViewIfNeeded()
  })

  test("a row's checkbox selects it, and the bar shows the count and reads it out", async ({
    page,
  }) => {
    await expect(bar(page)).toBeHidden()
    await box(page, 1).check()

    await expect(rows(page).nth(1)).toHaveAttribute("data-lc-selected", "")
    await expect(bar(page)).toBeVisible()
    await expect(bar(page)).toHaveAccessibleName("1 selected")
    await expect(status(page)).toHaveText("1 selected")
    expect(await all(page).evaluate((box) => [box.checked, box.indeterminate])).toEqual([
      false,
      true,
    ])

    await box(page, 3).check()
    await expect(status(page)).toHaveText("2 selected")
    expect(await selected(page)).toEqual([1, 3])
  })

  test("the header checkbox selects every row, then none", async ({ page }) => {
    await box(page, 0).check()
    await all(page).click()
    expect(await selected(page)).toEqual([0, 1, 2, 3, 4])
    await expect(all(page)).toBeChecked()
    expect(await all(page).evaluate((box) => box.indeterminate)).toBe(false)
    await expect(bar(page)).toHaveAccessibleName("5 selected")

    await all(page).click()
    expect(await selected(page)).toEqual([])
    await expect(bar(page)).toBeHidden()
  })

  // "Every row" is every row that shows: a hidden row, as a filter leaves it, is not selected.
  test("select all leaves out a hidden row", async ({ page }) => {
    await rows(page)
      .nth(2)
      .evaluate((row) => {
        row.hidden = true
      })
    await all(page).click()
    expect(await selected(page)).toEqual([0, 1, 3, 4])
    await expect(all(page)).toBeChecked()
  })

  test("the header follows filters and disabled rows without losing selected values @LCUI-143-filter", async ({
    page,
  }) => {
    await box(page, 0).check()
    const first = rows(page).first()
    await first.evaluate((row) => row.toggleAttribute("hidden", true))
    await expect(all(page)).not.toBeChecked({ indeterminate: true })
    await expect(all(page)).not.toBeChecked()
    await expect(status(page)).toHaveText("1 selected")

    await first.evaluate((row) => row.toggleAttribute("hidden", false))
    await expect(all(page)).toBeChecked({ indeterminate: true })
    await box(page, 0).evaluate((input) => input.toggleAttribute("disabled", true))
    await expect(all(page)).not.toBeChecked({ indeterminate: true })
    await box(page, 0).evaluate((input) => input.toggleAttribute("disabled", false))
    await expect(all(page)).toBeChecked({ indeterminate: true })

    await example(page)
      .locator("tbody")
      .evaluate((body) => {
        body.hidden = true
      })
    await expect(all(page)).toBeDisabled()
    await expect(all(page)).not.toBeChecked({ indeterminate: true })
    await bar(page).getByRole("button", { name: "Clear selection" }).click()
    await expect(example(page).locator("[data-slot=table-scroll]")).toBeFocused()
    expect(await selected(page)).toEqual([])
  })

  test("shift-click sets every row between the last one clicked and this one", async ({ page }) => {
    await box(page, 0).click()
    await box(page, 3).click({ modifiers: ["Shift"] })
    expect(await selected(page)).toEqual([0, 1, 2, 3])

    await box(page, 2).click()
    await box(page, 1).click({ modifiers: ["Shift"] })
    expect(await selected(page)).toEqual([0, 3])
    await expect(status(page)).toHaveText("2 selected")
  })

  test("a range follows its anchor by value after replacement, until that value leaves @LCUI-143-replace", async ({
    page,
  }) => {
    await box(page, 0).check()
    await rows(page)
      .first()
      .evaluate((row) => {
        const fresh = row.cloneNode(true)
        fresh.querySelector("input").checked = false
        row.replaceWith(fresh)
      })
    await expect(box(page, 0)).toBeChecked()
    await box(page, 3).click({ modifiers: ["Shift"] })
    expect(await selected(page)).toEqual([0, 1, 2, 3])

    // Once removed, a later row with the same value is a new arrival.
    const removed = await rows(page)
      .nth(3)
      .evaluate((row) => {
        row.remove()
        return row.outerHTML
      })
    await expect(status(page)).toHaveText("3 selected")
    await rows(page)
      .last()
      .evaluate((last, html) => last.insertAdjacentHTML("afterend", html), removed)
    await box(page, 0).click({ modifiers: ["Shift"] })
    expect(await selected(page)).toEqual([1, 2])
  })

  test("Shift+Space extends the selection from the keyboard", async ({ page }) => {
    await box(page, 1).focus()
    await page.keyboard.press("Space")
    await box(page, 4).focus()
    await page.keyboard.press("Shift+Space")
    expect(await selected(page)).toEqual([1, 2, 3, 4])
  })

  test("leaving before Space comes up cancels a pending range @LCUI-143-interrupt", async ({
    page,
  }) => {
    await box(page, 0).check()
    await box(page, 3).focus()
    await page.keyboard.down("Shift")
    await page.keyboard.down("Space")
    await page.keyboard.up("Shift")
    await page.keyboard.press("Tab")
    await page.keyboard.up("Space")
    expect(await selected(page)).toEqual([0])
    await box(page, 3).click()
    expect(await selected(page)).toEqual([0, 3])
  })

  test("Escape clears the selection, and the clear button moves focus to the header", async ({
    page,
  }) => {
    await box(page, 0).check()
    await box(page, 2).focus()
    await page.keyboard.press("Space")
    await expect(status(page)).toHaveText("2 selected")
    await page.keyboard.press("Escape")
    expect(await selected(page)).toEqual([])
    await expect(bar(page)).toBeHidden()
    await expect(status(page)).toHaveText("0 selected")
    await expect(box(page, 2)).toBeFocused()

    await box(page, 4).check()
    await bar(page).getByRole("button", { name: "Clear selection" }).click()
    expect(await selected(page)).toEqual([])
    await expect(all(page)).toBeFocused()
  })

  test("a change dispatches lc-table:change with the selected values", async ({ page }) => {
    await example(page).evaluate((stage) => {
      window.tableChanges = []
      stage.addEventListener("lc-table:change", (event) =>
        window.tableChanges.push(event.detail.values),
      )
    })
    await box(page, 1).check()
    await box(page, 4).check()
    await page.keyboard.press("Escape")
    expect(await page.evaluate(() => window.tableChanges)).toEqual([["102"], ["102", "105"], []])
  })

  // The checkboxes belong to the bar's form, so its submit buttons send the selected ids with
  // their own name and value. The docs stop an example's submit; the form data is the browser's.
  test("an action submits the selected ids with the button's value", async ({ page }) => {
    await example(page).evaluate((stage) => {
      stage.addEventListener(
        "submit",
        (event) => {
          window.submitted = [...new FormData(event.target, event.submitter)]
        },
        true,
      )
    })
    await box(page, 0).check()
    await box(page, 2).check()
    await bar(page).getByRole("button", { name: "Mark as settled" }).click()
    await expect.poll(() => page.evaluate(() => window.submitted)).toBeTruthy()

    const params = new URLSearchParams(await page.evaluate(() => window.submitted))
    expect(params.getAll("ids[]")).toEqual(["101", "103"])
    expect(params.get("status")).toBe("settled")
    expect(params.get("_method")).toBe("patch")
  })

  // A refresh renders every row unchecked; the selection stays on the rows that are still there.
  test("a morph keeps the selection by value, and a row that goes leaves it", async ({ page }) => {
    await box(page, 0).check()
    await box(page, 1).check()
    await example(page).evaluate((stage) => {
      const body = stage.querySelector("tbody")
      body.id = "expense-rows"
      const fresh = body.cloneNode(true)
      for (const input of fresh.querySelectorAll("input")) input.removeAttribute("checked")
      for (const row of fresh.querySelectorAll("tr")) row.removeAttribute("data-lc-selected")
      fresh.firstElementChild.remove()
      window.Turbo.renderStreamMessage(
        `<turbo-stream action="replace" method="morph" target="expense-rows"><template>${fresh.outerHTML}</template></turbo-stream>`,
      )
    })
    await expect(rows(page)).toHaveCount(4)
    await expect(status(page)).toHaveText("1 selected")
    expect(await selected(page)).toEqual([0])
    await expect(box(page, 0)).toBeChecked()
    await expect(box(page, 0)).toHaveAccessibleName("Select Train tickets")
  })

  test("a row a stream adds joins unselected, and the header turns mixed", async ({ page }) => {
    await all(page).click()
    await example(page).evaluate((stage) => {
      const row = stage.querySelector("tbody tr").cloneNode(true)
      const input = row.querySelector("input")
      input.value = "106"
      input.checked = false
      stage.querySelector("tbody").append(row)
    })
    await expect.poll(() => all(page).evaluate((box) => box.indeterminate)).toBe(true)
    await expect(status(page)).toHaveText("5 selected")
    await expect(rows(page).nth(5)).not.toHaveAttribute("data-lc-selected", /.*/)
  })

  test("the bar stays on screen while a long table scrolls under it", async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 400 })
    await example(page).evaluate((stage) => {
      const body = stage.querySelector("tbody")
      for (let index = 0; index < 30; index++) {
        const row = body.firstElementChild.cloneNode(true)
        row.querySelector("input").value = `extra-${index}`
        body.append(row)
      }
    })
    await box(page, 0).scrollIntoViewIfNeeded()
    await box(page, 0).check()
    await settled(page)
    const { top, bottom } = await bar(page).evaluate((bar) => bar.getBoundingClientRect())
    expect(bottom).toBeLessThanOrEqual(400)
    expect(top).toBeGreaterThan(0)
  })
})

test.describe("every matching row", () => {
  const example = (page) => page.locator("#example-3 [data-example-preview]")
  const rows = (page) => example(page).locator("tbody tr")
  const box = (page, index) => rows(page).nth(index).getByRole("checkbox")
  const all = (page) => example(page).getByRole("checkbox", { name: "Select all rows" })
  const bar = (page) => example(page).locator("[data-slot=table-bar]")
  const status = (page) => example(page).getByRole("status")
  const matching = (page) => bar(page).getByRole("button", { name: "Select all 248" })
  const field = (page) => bar(page).locator("input[name=all_matching]")

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/table")
    await example(page).scrollIntoViewIfNeeded()
  })

  test("with every row shown selected, the bar offers every matching row, and the form says so", async ({
    page,
  }) => {
    await box(page, 0).check()
    await expect(bar(page)).toBeVisible()
    await expect(matching(page)).toBeHidden()

    await all(page).click()
    await expect(matching(page)).toBeVisible()
    await expect(matching(page)).toHaveAttribute("aria-pressed", "false")
    await expect(field(page)).toBeDisabled()

    await matching(page).focus()
    await page.keyboard.press("Enter")
    await expect(matching(page)).toHaveAttribute("aria-pressed", "true")
    await expect(matching(page)).toBeFocused()
    await expect(bar(page)).toHaveAccessibleName("All 248 selected")
    await expect(status(page)).toHaveText("All 248 selected")
    await expect(field(page)).toBeEnabled()

    await example(page).evaluate((stage) => {
      stage.addEventListener(
        "submit",
        (event) => {
          window.submitted = [...new FormData(event.target, event.submitter)]
        },
        true,
      )
    })
    await bar(page).getByRole("button", { name: "Suspend" }).click()
    await expect.poll(() => page.evaluate(() => window.submitted)).toBeTruthy()
    const params = new URLSearchParams(await page.evaluate(() => window.submitted))
    expect(params.get("all_matching")).toBe("true")
    expect(params.getAll("ids[]")).toEqual(["301", "302", "303", "304"])
  })

  test("pressing it again, or clearing a row, goes back to the rows chosen", async ({ page }) => {
    await example(page).evaluate((stage) => {
      window.tableChanges = []
      stage.addEventListener("lc-table:change", ({ detail }) =>
        window.tableChanges.push(detail.matching),
      )
    })
    await all(page).click()
    await matching(page).click()
    await matching(page).click()
    await expect(matching(page)).toHaveAttribute("aria-pressed", "false")
    await expect(status(page)).toHaveText("4 selected")
    await expect(field(page)).toBeDisabled()

    await matching(page).click()
    await box(page, 2).uncheck()
    await expect(matching(page)).toBeHidden()
    await expect(status(page)).toHaveText("3 selected")
    await expect(field(page)).toBeDisabled()
    expect(await page.evaluate(() => window.tableChanges)).toEqual([
      false,
      true,
      false,
      true,
      false,
    ])
  })

  test("a row that arrives while every match is selected is selected too", async ({ page }) => {
    await all(page).click()
    await matching(page).click()
    await example(page).evaluate((stage) => {
      const row = stage.querySelector("tbody tr").cloneNode(true)
      const input = row.querySelector("input")
      input.value = "305"
      input.checked = false
      stage.querySelector("tbody").append(row)
    })
    await expect(rows(page).nth(4)).toHaveAttribute("data-lc-selected", "")
    await expect(matching(page)).toHaveAttribute("aria-pressed", "true")
    await expect(all(page)).toBeChecked()
  })

  test("a one-way column asks for its own order while it is the sort, and variant: :framed rounds and edges the scroller", async ({
    page,
  }) => {
    const added = example(page).locator("thead th").nth(2)
    await expect(added).toHaveAttribute("aria-sort", "descending")
    const link = added.getByRole("link", { name: "Added" })
    expect(new URL(await link.getAttribute("href"), page.url()).search).toBe(
      "?direction=desc&sort=created",
    )
    const frame = await example(page)
      .locator("[data-slot=table-scroll]")
      .evaluate((region) => {
        const { borderTopLeftRadius, boxShadow } = getComputedStyle(region)
        return { radius: Number.parseFloat(borderTopLeftRadius), edged: boxShadow !== "none" }
      })
    expect(frame.radius).toBeGreaterThan(0)
    expect(frame.edged).toBe(true)
  })
})

test.describe("group titles", () => {
  const example = (page) => page.locator("#example-4 [data-example-preview]")
  // The rule drawn above each row of the example's bodies, as its first cell paints it.
  const rules = (page) =>
    example(page)
      .locator("tbody tr")
      .evaluateAll((rows) =>
        rows.map((row) => [
          row.cells[0].textContent.trim(),
          getComputedStyle(row.cells[0]).boxShadow !== "none",
        ]),
      )

  test("a title row heads its rows, with a rule above it and none under it", async ({ page }) => {
    await visit(page, "components/table")
    await example(page).scrollIntoViewIfNeeded()
    const title = example(page).getByRole("rowheader", { name: "Yesterday" })
    await expect(title).toHaveAttribute("scope", "rowgroup")

    expect(await rules(page)).toEqual([
      ["Today", false],
      ["猫 · cat", false],
      ["犬 · dog", true],
      ["Yesterday", true],
      ["鳥 · bird", false],
      ["魚 · fish", true],
    ])
    // It reads as a heading over the rows, in the column headers' ink.
    const ink = (locator) => locator.evaluate((cell) => getComputedStyle(cell).color)
    expect(await ink(title)).toBe(await ink(example(page).locator("thead th").first()))
  })
})
