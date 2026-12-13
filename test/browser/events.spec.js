import { expect, test, visit } from "./support.js"

// The Events guide says a component's field holds the new value when its event fires, so a listener
// (a Stimulus action, htmx's hx-trigger) finds the form complete. Each test records the field at the
// moment the event arrives and compares it with what the person chose.

// Listens on the document for type and keeps what read() returns the moment the event arrives.
const record = (page, type, read) =>
  page.evaluate(
    ([type, read]) => {
      window.recorded = []
      document.addEventListener(type, (event) =>
        window.recorded.push({ detail: event.detail, field: new Function("event", read)(event) }),
      )
    },
    [type, `return (${read})(event)`],
  )
const recorded = (page) => page.evaluate(() => window.recorded)

test.describe("a component with a value has it in its field when its event fires", () => {
  test("lc-combobox:change", async ({ page }) => {
    await visit(page, "components/combobox")
    await record(
      page,
      "lc-combobox:change",
      () => document.querySelector('input[type=hidden][name="expense[payer_id]"]').value,
    )
    const payer = page.getByRole("combobox", { name: "Paid by" }).and(page.locator("input"))
    await payer.fill("")
    await payer.pressSequentially("yu")
    await payer.press("ArrowDown")
    await payer.press("Enter")
    // Clearing the field to type fires one too, with nothing chosen: the last is the choice.
    const change = (await recorded(page)).at(-1)
    expect(change.field).toBe(change.detail.value)
    expect(change.detail.label).toBe("Yuki Tanaka")
    expect(change.field).not.toBe("2")
  })

  test("lc-emoji-picker:change", async ({ page }) => {
    await visit(page, "components/emoji")
    await record(
      page,
      "lc-emoji-picker:change",
      () => document.querySelector(".lc-emoji-picker input[type=radio]:checked")?.value,
    )
    await page.locator("[data-slot=picker-panel-trigger]").first().click()
    const panel = page.locator("dialog.lc-picker-panel[open]:not([data-closing])")
    await expect(panel).toBeVisible()
    const emoji = await panel
      .locator("[data-picker-catalog] button[data-emoji]")
      .nth(3)
      .evaluate((button) => button.dataset.emoji)
    await panel.locator("[data-picker-catalog] button[data-emoji]").nth(3).click()
    await expect(panel).toHaveCount(0)
    const [change] = await recorded(page)
    expect(change.detail.value).toBe(emoji)
    expect(change.field).toBe(emoji)
  })

  test("lc-file-drop:change", async ({ page }) => {
    await visit(page, "components/field")
    await record(page, "lc-file-drop:change", () =>
      [...document.querySelector("#example-7 input[type=file]").files].map((file) => file.name),
    )
    const input = page.locator("#example-7 [data-slot=file-drop] input[type=file]")
    await input.setInputFiles({
      name: "a.gif",
      mimeType: "image/gif",
      buffer: Buffer.alloc(1024, 1),
    })
    await expect(page.locator("#example-7 [data-slot=file-drop-name]")).toHaveText(["a.gif"])
    const [change] = await recorded(page)
    expect(change.field).toEqual(["a.gif"])
    expect(change.detail.files).toHaveLength(1)
  })

  test("lc-reorder:change", async ({ page }) => {
    await visit(page, "components/reorder")
    const list = page.locator("#example-0 .lc-reorder")
    await record(page, "lc-reorder:change", () =>
      [...document.querySelectorAll("#example-0 .lc-reorder input[type=hidden]")].map(
        (input) => input.value,
      ),
    )
    await list.getByRole("button", { name: "Move Aiko Tanaka" }).focus()
    await page.keyboard.press("Space")
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("Space")
    await expect(list.locator("[data-grabbed]")).toHaveCount(0)
    const [change] = await recorded(page)
    expect(change.field).toEqual(change.detail.order)
    expect(change.field).toEqual(["2", "1", "3", "4"])
  })
})

// Each component says what it did with an event on the document: an app or a Stimulus action
// listens there. These tests do the thing and read what was heard, in order.
const hear = (page, types) =>
  page.evaluate((types) => {
    window.heard = []
    for (const type of types) {
      document.addEventListener(type, (event) =>
        window.heard.push({ type, target: event.target.localName, detail: event.detail }),
      )
    }
  }, types)
const heard = (page) => page.evaluate(() => window.heard)
const heardTypes = async (page) => (await heard(page)).map((event) => event.type)

test.describe("a menu and a popover announce opening, choosing and closing", () => {
  test("lc-menu:open, check and close", async ({ page }) => {
    await visit(page, "components/menu")
    await hear(page, ["lc-menu:open", "lc-menu:check", "lc-menu:close", "lc-menu:choose"])
    const check = page.locator("[role=menuitemcheckbox]").first()
    const id = await check.evaluate((item) => item.closest("[role=menu]").id)
    const trigger = page.locator(`[aria-controls="${id}"]`).first()
    await trigger.click()
    await expect(check).toBeVisible()
    await check.click()
    await expect.poll(() => heardTypes(page)).toContain("lc-menu:check")
    await page.keyboard.press("Escape")
    await expect(trigger).toHaveAttribute("aria-expanded", "false")
    const types = await heardTypes(page)
    expect(types.indexOf("lc-menu:open")).toBeLessThan(types.indexOf("lc-menu:check"))
    expect(types).toContain("lc-menu:close")
    expect(
      (await heard(page)).find((event) => event.type === "lc-menu:check").detail,
    ).toHaveProperty("checked")
  })

  test("lc-menu:choose carries the radio item chosen", async ({ page }) => {
    await visit(page, "components/menu")
    await hear(page, ["lc-menu:choose"])
    const item = page.locator("[role=menuitemradio]").first()
    const id = await item.evaluate((node) => node.closest("[role=menu]").id)
    await page.locator(`[aria-controls="${id}"]`).first().click()
    await item.click()
    await expect.poll(() => heardTypes(page)).toEqual(["lc-menu:choose"])
  })

  test("lc-popover:open and close", async ({ page }) => {
    await visit(page, "components/popover")
    await hear(page, ["lc:before-open", "lc-popover:open", "lc-popover:close"])
    const trigger = page.getByRole("button", { name: "Project details", exact: true })
    await trigger.focus()
    await page.keyboard.press("Enter")
    await expect(page.getByRole("dialog", { name: "Design system" })).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(trigger).toHaveAttribute("aria-expanded", "false")
    await expect
      .poll(() => heardTypes(page))
      .toEqual(["lc:before-open", "lc-popover:open", "lc-popover:close"])
  })
})

test.describe("a dialog announces that it opened and closed", () => {
  test("lc-dialog:open and close, and lc:modal-change with them", async ({ page }) => {
    await visit(page, "components/dialog")
    await hear(page, ["lc-dialog:open", "lc-dialog:close", "lc:modal-change"])
    await page.getByRole("button", { name: "New project" }).click()
    const dialog = page.getByRole("dialog")
    await expect(dialog).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    const types = await heardTypes(page)
    expect(types.indexOf("lc-dialog:open")).toBeGreaterThanOrEqual(0)
    expect(types.indexOf("lc-dialog:close")).toBeGreaterThan(types.indexOf("lc-dialog:open"))
    expect(types).toContain("lc:modal-change")
  })
})

test.describe("a tab list and a toggle announce their change", () => {
  test("lc-tabs:change carries the tab chosen", async ({ page }) => {
    await visit(page, "components/tabs")
    await hear(page, ["lc-tabs:change"])
    const tabs = page.locator("#example-0 [role=tab]")
    await tabs.first().focus()
    await page.keyboard.press("ArrowRight")
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true")
    await expect.poll(() => heardTypes(page)).toEqual(["lc-tabs:change"])
  })

  test("lc-toggle:change carries the new state", async ({ page }) => {
    await visit(page, "components/toggle")
    await hear(page, ["lc-toggle:change"])
    await page.getByRole("button", { name: "Writing", exact: true }).first().click()
    await expect.poll(() => heardTypes(page)).toEqual(["lc-toggle:change"])
  })
})

test.describe("a sheet announces that it may close and that it left", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test("lc-sheet:before-close and lc-sheet:exit", async ({ page }) => {
    await visit(page, "components/dialog")
    const sheet = page.locator('dialog[data-lc-sheet-detents="medium large"]')
    await sheet.evaluate((dialog) => {
      window.heard = []
      for (const type of ["lc-sheet:before-close", "lc-sheet:exit"])
        dialog.addEventListener(type, () => window.heard.push({ type }))
    })
    const trigger = page.locator(`[data-lc-dialog-open="${await sheet.getAttribute("id")}"]`)
    await trigger.evaluate((element) => element.scrollIntoView())
    await trigger.click()
    await expect.poll(() => sheet.evaluate((dialog) => dialog.open)).toBe(true)
    await page.keyboard.press("Escape")
    await expect.poll(() => sheet.evaluate((dialog) => dialog.open)).toBe(false)
    expect(await heardTypes(page)).toEqual(["lc-sheet:before-close", "lc-sheet:exit"])
  })
})

test.describe("a component that starts on first use says it has connected", () => {
  // A lazy controller connects when someone first reaches for it, and dispatches then.
  test("lc-search:connect", async ({ page }) => {
    await visit(page, "components/search")
    await hear(page, ["lc-search:connect"])
    await page.locator("[data-slot=search-trigger]").first().click()
    await expect.poll(() => heardTypes(page)).toEqual(["lc-search:connect"])
  })

  test("lc-emoji-picker:connect", async ({ page }) => {
    await visit(page, "components/emoji")
    await hear(page, ["lc-emoji-picker:connect"])
    await page.locator("[data-slot=picker-panel-trigger]").first().click()
    await expect.poll(() => heardTypes(page)).toEqual(["lc-emoji-picker:connect"])
  })
})

test.describe("a toast region says when it holds its toasts open", () => {
  test("lc-toast-region:toggle", async ({ page }) => {
    await visit(page, "components/toast")
    await page.getByRole("button", { name: "Show three toasts" }).click()
    const toasts = page.locator("[data-slot=toast-region][data-stack] > [data-slot=toast]")
    await expect(toasts).toHaveCount(3)
    await page.mouse.move(2, 2)
    // It does not bubble: the region itself is listened to.
    await page.locator("[data-slot=toast-region][data-stack]").evaluate((region) => {
      window.heard = []
      region.addEventListener("lc-toast-region:toggle", ({ detail }) =>
        window.heard.push({ detail }),
      )
    })
    await toasts.nth(2).hover()
    await expect
      .poll(async () => (await heard(page)).map((event) => event.detail.open))
      .toEqual([true])
    await page.mouse.move(2, 2)
    await expect
      .poll(async () => (await heard(page)).map((event) => event.detail.open))
      .toEqual([true, false])
  })
})
