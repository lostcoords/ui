import { checkImeKey, composition, fieldComposition } from "./ime.js"
import { expect, ready, test, visit } from "./support.js"

// An input method (Japanese typed in kana, converted to kanji) owns Enter, Escape, Space and the
// arrows while it composes: Enter confirms the candidate, Escape cancels it, the arrows and Space pick
// one. A key handler that acts on them anyway submits a half-typed word, adds a tag of it or closes
// the dialog over it. These specs compose with the browser's own IME entry point (CDP
// Input.imeSetComposition) and press Enter and Escape in the middle of it.
// Other engines replay the two key signals and editing events in the shared checks below.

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
  test.skip(({ browserName }) => browserName !== "chromium", "CDP input methods are Chromium's")
  test("a combobox neither picks its first option nor closes", async ({ page }) => {
    await visit(page, "components/combobox")
    const field = page.getByRole("combobox", { name: "Paid by" })
    const value = page.locator('input[type=hidden][name="expense[payer_id]"]')
    await field.fill("")
    const picked = await value.inputValue()
    const ime = await composition(page)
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
    const ime = await composition(page)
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
    const ime = await composition(page)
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

  test("Enter confirms a name before a second Enter advances the step", async ({ page }) => {
    await visit(page, "components/stepper")
    await page.getByLabel("Email").fill("ana@example.com")
    await page.getByLabel("Password").fill("correct horse")
    await page.getByLabel("Password").press("Enter")
    const field = page.getByLabel("Display name")
    await field.focus()
    const ime = await composition(page)
    await ime.compose("じょう")
    await ime.enter()
    expect(await ime.composedKeys()).toContain("Enter")
    await expect(field).toBeFocused()
    await ime.commit("城")
    await field.press("Enter")
    await expect(page.getByLabel("I agree to the terms")).toBeVisible()
  })

  test("the docs search keeps its dialog open and opens no result", async ({ page }) => {
    await visit(page, "installation")
    await page.getByRole("button", { name: "Search docs…" }).click()
    const dialog = page.locator("dialog[aria-label='Search documentation']")
    const field = page.getByRole("searchbox", { name: "Search documentation" })
    await expect(field).toBeFocused()
    const ime = await composition(page)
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
    const ime = await composition(page)
    await ime.compose("なまえ")
    await ime.escape()
    expect(await ime.composedKeys()).toContain("Escape")
    await expect(dialog).toHaveJSProperty("open", true)
    await ime.commit("名前")
    await ime.escape()
    await expect(dialog).toHaveJSProperty("open", false)
  })
})

// These keys start on the trigger itself. Shared case steps exercise the
// rest of the navigation with the same two IME signals on each host.
for (const [component, selector, key] of [
  ["menu", "main [aria-haspopup='menu']", "ArrowDown"],
  ["tabs", "main [role=tab][aria-selected=true]", "ArrowRight"],
  ["toggle_group", "main [data-slot=toggle-group-item]", "ArrowRight"],
]) {
  test(`${component} reserves ${key} for an input method`, async ({ page }) => {
    await visit(page, `components/${component}`)
    await page.locator(selector).first().focus()
    await checkImeKey(page, key)
    const handled = await page.evaluate(
      (key) =>
        !document.activeElement.dispatchEvent(
          new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
        ),
      key,
    )
    expect(handled).toBe(true)
  })
}

for (const kind of ["search", "combobox"]) {
  test(`the ${kind} debounce waits for a committed query @LCUI-155-${kind}`, async ({
    page,
    browserName,
  }) => {
    await visit(page, `components/${kind}`)
    const search = kind === "search"
    if (search) {
      const root = page.locator("[data-slot=search]:has(dialog[aria-label='Search the workspace'])")
      await root.evaluate((el) => {
        el.dataset.lcSearchSrc = "/remote-search"
      })
      await root.locator("[data-slot=search-trigger]").click()
    }
    const field = search
      ? page.getByRole("dialog", { name: "Search the workspace" }).getByRole("searchbox")
      : page.getByRole("combobox", { name: "Cafe", exact: true })
    await expect(field).toBeVisible()
    await page.clock.install()
    await page.clock.pauseAt(new Date(Date.now() + 1000))
    await page.evaluate(() => {
      window.queries = []
      window.fetch = (url) => {
        window.queries.push(new URL(url, location.href).searchParams.get("q"))
        return new Promise(() => {})
      }
    })
    await field.fill("a")
    const ime = await fieldComposition(page, browserName, field)
    await ime.compose("じょ")
    await page.clock.runFor(350)
    expect(await page.evaluate(() => window.queries)).toEqual([])
    await ime.commit("城")
    await page.clock.runFor(350)
    expect(await page.evaluate(() => window.queries)).toEqual(["a城"])
    await page.clock.resume()
  })
}

test("a catalog keeps its options until the query is committed @LCUI-155-picker", async ({
  page,
  browserName,
}) => {
  await visit(page, "components/emoji")
  await page.locator("[data-slot=picker-panel-trigger]").first().click()
  const panel = page.locator("dialog.lc-picker-panel[open]")
  await expect(panel.locator("[data-picker-catalog] button").first()).toBeVisible()
  const field = panel.locator("[data-slot=picker-panel-search-input]")
  const ime = await fieldComposition(page, browserName, field)
  await ime.compose("じょ")
  await expect(field).toHaveValue("じょ")
  await expect(panel).not.toHaveAttribute("data-searching")
  await ime.cancel()
  await expect(field).toHaveValue("")
  await expect(panel).not.toHaveAttribute("data-searching")
  await ime.compose("しろ")
  await ime.commit("城")
  await expect(panel).toHaveAttribute("data-searching")
  await expect(field).toHaveValue("城")
})
