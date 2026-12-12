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
    await page.locator("[data-slot=emoji-picker-trigger]").first().click()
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
