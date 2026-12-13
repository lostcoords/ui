import { expect, ready, test, visit } from "./support.js"

// An input method (Japanese typed in kana, converted to kanji) owns Enter, Escape, Space and the
// arrows while it composes: Enter confirms the candidate, Escape cancels it, the arrows and Space pick
// one. A key handler that acts on them anyway submits a half-typed word, adds a tag of it or closes
// the dialog over it. These specs compose with the browser's own IME entry point (CDP
// Input.imeSetComposition) and press Enter and Escape in the middle of it.
// Chromium only: the CDP calls are Chromium's. Safari's keyCode 229 is in test/unit/composing.test.js.

test.skip(({ browserName }) => browserName !== "chromium", "CDP input methods are Chromium's")

async function session(page) {
  const client = await page.context().newCDPSession(page)
  // What the page's own listeners saw, so a spec can tell the composition really was active.
  await page.evaluate(() => {
    window.keysSeen = []
    addEventListener(
      "keydown",
      (event) => window.keysSeen.push([event.key, event.isComposing, event.keyCode]),
      true,
    )
  })
  const ime_press = async (key, code, windowsVirtualKeyCode) => {
    for (const type of ["rawKeyDown", "keyUp"])
      await client.send("Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode })
  }
  return {
    compose: (text) =>
      client.send("Input.imeSetComposition", {
        text,
        selectionStart: text.length,
        selectionEnd: text.length,
      }),
    commit: (text) => client.send("Input.insertText", { text }),
    // A key as an input method sends it: the key down and up, with no character event. Playwright's
    // press adds one, and the page takes it for a keypress that submits a form, as no IME sends.
    enter: () => ime_press("Enter", "Enter", 13),
    escape: () => ime_press("Escape", "Escape", 27),
    down: () => ime_press("ArrowDown", "ArrowDown", 40),
    // Keys that arrived while composing.
    composedKeys: () =>
      page.evaluate(() =>
        window.keysSeen
          .filter(([, composing, code]) => composing || code === 229)
          .map(([key]) => key),
      ),
  }
}

async function fixture(page, html, path = "components/toast") {
  await visit(page, path)
  await page.evaluate((html) => {
    const box = document.createElement("div")
    box.id = "fixture"
    box.innerHTML = html
    document.querySelector("main").append(box)
  }, html)
  await ready(page)
}

test.describe("Enter and Escape during composition", () => {
  test("a combobox neither picks its first option nor closes", async ({ page }) => {
    await visit(page, "components/combobox")
    const field = page.getByRole("combobox", { name: "Paid by" })
    const value = page.locator('input[type=hidden][name="expense[payer_id]"]')
    await field.fill("")
    const picked = await value.inputValue()
    const ime = await session(page)
    await ime.commit("日")
    await expect(field).toHaveAttribute("aria-expanded", "true")
    await ime.compose("ほん")
    await ime.down()
    await ime.enter()
    expect(await ime.composedKeys()).toContain("Enter")
    await expect(field).toHaveAttribute("aria-expanded", "true")
    await expect(value).toHaveValue(picked)
    await ime.escape()
    await expect(field).toHaveAttribute("aria-expanded", "true")
    await ime.commit("本")
    await expect(field).toHaveValue("日本")
  })

  test("a tag input adds no tag", async ({ page }) => {
    await visit(page, "components/tag_input")
    const root = page.locator("#example-0 .lc-tag-input")
    const field = page.getByRole("combobox", { name: "Tags" })
    const tags = root.locator("[data-slot=tag-input-tags] [data-slot=tag-input-text]")
    const before = await tags.count()
    await field.focus()
    const ime = await session(page)
    await ime.compose("きっさてん")
    await ime.enter()
    expect(await ime.composedKeys()).toContain("Enter")
    expect(await tags.count()).toBe(before)
    await ime.commit("喫茶店")
    await page.keyboard.press("Enter")
    await expect(tags.last()).toHaveText("喫茶店")
  })

  test("a field that sends its form on Enter sends nothing", async ({ page }) => {
    const sent = []
    await page.route("**/lc-test/save", (route) => {
      sent.push(route.request().postData())
      route.fulfill({ status: 200, contentType: "text/vnd.turbo-stream.html", body: "" })
    })
    await fixture(
      page,
      `<form action="/lc-test/save" method="post" data-lc-autosubmit="change">
        <input name="name" aria-label="Name"><input name="place" aria-label="Place">
      </form>`,
    )
    const field = page.getByLabel("Name")
    await field.focus()
    const ime = await session(page)
    await ime.compose("なまえ")
    await ime.enter()
    expect(await ime.composedKeys()).toContain("Enter")
    // Two frames: a request the key started would be sent by now.
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    )
    expect(sent).toHaveLength(0)
    await ime.commit("名前")
    await page.keyboard.press("Enter")
    await expect.poll(() => sent.length).toBe(1)
  })

  test("a field with a data-lc-hotkey form of Enter in the step form moves to no next step", async ({
    page,
  }) => {
    await visit(page, "components/stepper")
    const ime = await session(page)
    const field = page.locator("main input[type=text]:visible").first()
    if (!(await field.count())) test.skip()
    await field.focus()
    await ime.compose("つぎ")
    await ime.enter()
    expect(await ime.composedKeys()).toContain("Enter")
  })

  test("the docs search keeps its dialog open and opens no result", async ({ page }) => {
    await visit(page, "installation")
    await page.getByRole("button", { name: "Search docs…" }).click()
    const dialog = page.locator("dialog[aria-label='Search documentation']")
    const field = page.getByRole("searchbox", { name: "Search documentation" })
    await expect(field).toBeFocused()
    const ime = await session(page)
    await ime.compose("けんさく")
    const url = page.url()
    await ime.down()
    await ime.enter()
    expect(await ime.composedKeys()).toContain("Enter")
    expect(page.url()).toBe(url)
    await ime.escape()
    expect(await dialog.evaluate((element) => element.open)).toBe(true)
  })

  test("a modal dialog stays open over Escape that cancels a composition", async ({ page }) => {
    await visit(page, "components/dialog")
    await page.locator("[data-slot=dialog-trigger]").first().click()
    await expect(page.locator("dialog[open]").first()).toBeVisible()
    const dialog = page.locator(`#${await page.locator("dialog[open]").first().getAttribute("id")}`)
    await dialog.evaluate((node) => {
      node.insertAdjacentHTML("beforeend", '<input id="ime-name" aria-label="Rename">')
    })
    await page.locator("#ime-name").focus()
    const ime = await session(page)
    await ime.compose("なまえ")
    await ime.escape()
    expect(await ime.composedKeys()).toContain("Escape")
    await expect(dialog).toHaveJSProperty("open", true)
    await ime.commit("名前")
    await ime.escape()
    await expect(dialog).toHaveJSProperty("open", false)
  })
})

// Where no text can be composed (a menu item, a tab, a rating star has focus), the engine still
// reports a key that belongs to an IME as isComposing or keyCode 229, the second being Safari's
// way: the key must reach no handler.
test.describe("a key an input method reports", () => {
  const press = (page, selector, init) =>
    page.evaluate(
      ([selector, init]) => {
        const target = document.querySelector(selector)
        target.focus()
        const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init })
        target.dispatchEvent(event)
        return event.defaultPrevented
      },
      [selector, init],
    )

  for (const [name, init] of [
    ["isComposing", { isComposing: true }],
    ["keyCode 229", { keyCode: 229 }],
  ]) {
    test(`a menu ignores ArrowDown with ${name}, and handles it without`, async ({ page }) => {
      await visit(page, "components/menu")
      const trigger = "main [aria-haspopup='menu']"
      expect(await press(page, trigger, { key: "ArrowDown", ...init })).toBe(false)
      await expect(page.locator("main [role=menu]:visible").first()).toHaveCount(0)
      expect(await press(page, trigger, { key: "ArrowDown" })).toBe(true)
    })

    test(`tabs ignore the arrows with ${name}`, async ({ page }) => {
      await visit(page, "components/tabs")
      const tab = "main [role=tab][aria-selected=true]"
      expect(await press(page, tab, { key: "ArrowRight", ...init })).toBe(false)
      expect(await press(page, tab, { key: "ArrowRight" })).toBe(true)
    })

    test(`a toggle group ignores the arrows with ${name}`, async ({ page }) => {
      await visit(page, "components/toggle_group")
      const item = "main [data-slot=toggle-group-item]"
      expect(await press(page, item, { key: "ArrowRight", ...init })).toBe(false)
      expect(await press(page, item, { key: "ArrowRight" })).toBe(true)
    })
  }
})
