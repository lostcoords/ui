import { expect, test, visit } from "./support.js"

// lc_form_with(warn_unsaved: true, draft: true) on the Field page, with lc_confirm_dialog beside it.
const FORM = "form[data-lc-warn-unsaved][data-lc-draft]"

const drafts = (page) =>
  page.evaluate(() =>
    Object.keys(sessionStorage)
      .filter((key) => key.startsWith("lc-draft:"))
      .map((key) => JSON.parse(sessionStorage.getItem(key))),
  )

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.unsaved = []
    window.restored = []
    document.addEventListener("lc-unsaved:change", ({ detail }) =>
      window.unsaved.push(detail.dirty),
    )
    document.addEventListener("lc-draft:restore", ({ detail }) =>
      window.restored.push(detail.names),
    )
  })
})

test("A change marks the form dirty, and putting it back makes it clean", async ({ page }) => {
  await visit(page, "components/field")
  const form = page.locator(FORM)
  const name = form.getByLabel("Name")

  await name.fill("Atlas")
  await expect(form).toHaveAttribute("data-lc-dirty")
  await form.getByRole("switch").uncheck()
  await name.fill("")
  await expect(form).toHaveAttribute("data-lc-dirty")
  await form.getByRole("switch").check()
  await expect(form).not.toHaveAttribute("data-lc-dirty")
  expect(await page.evaluate(() => window.unsaved)).toEqual([true, false])
})

test("A Turbo visit asks in the kit's dialog: Cancel stays, Leave goes", async ({ page }) => {
  await visit(page, "components/field")
  const form = page.locator(FORM)
  await form.getByLabel("Name").fill("Atlas")
  const theming = page.locator("header").getByRole("link", { name: "Theming" }).first()
  const dialog = page.locator("#lc-confirm")

  await theming.click()
  await expect(dialog).toBeVisible()
  await expect(dialog.locator("[data-slot=confirm-dialog-message]")).toHaveText("Leave this page?")
  await expect(dialog.locator("[data-slot=confirm-dialog-description]")).toHaveText(
    "Your changes haven't been saved.",
  )
  await dialog.locator("[data-slot=confirm-dialog-cancel]").click()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/\/components\/field/)
  await expect(form.getByLabel("Name")).toHaveValue("Atlas")

  expect(await drafts(page)).toHaveLength(1)
  await theming.click()
  await dialog.locator("[data-slot=confirm-dialog-accept]:visible").click()
  await expect(page).toHaveURL(/\/theming/)
  // Leave discards the changes, the draft with them.
  expect(await drafts(page)).toEqual([])
})

// wariwari #31: a turbo_stream.refresh on a page that morphs keeps the form, so it doesn't ask; a
// visit to the same address replaces the page, and does.
test.describe("on a page that morphs on refresh", () => {
  const visits = (page) => page.evaluate(() => window.visits)

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/field")
    await page.locator(FORM).getByLabel("Name").fill("Atlas")
    await page.evaluate(() => {
      window.visits = []
      document.addEventListener("turbo:visit", ({ detail }) => window.visits.push(detail.action))
    })
  })

  test("A stream's refresh doesn't ask", async ({ page }) => {
    await page.evaluate(() =>
      document.body.insertAdjacentHTML(
        "beforeend",
        '<turbo-stream action="refresh"></turbo-stream>',
      ),
    )
    await expect.poll(() => visits(page)).toEqual(["replace"])
    await expect(page.locator("#lc-confirm")).toBeHidden()
  })

  test("A visit to the same address asks", async ({ page }) => {
    await page.evaluate(async () => {
      const { Turbo } = await import("@hotwired/turbo-rails")
      Turbo.visit(location.href)
    })
    await expect(page.locator("#lc-confirm")).toBeVisible()
    expect(await visits(page)).toEqual([])
  })
})

test("Back and Forward ask too: Cancel stays, Leave goes", async ({ page }) => {
  await visit(page, "theming")
  await page
    .locator('aside a[href="/components/field"]')
    .first()
    .evaluate((link) => link.click())
  const form = page.locator(FORM)
  await expect(form).toBeVisible()
  await expect(page).toHaveURL(/\/components\/field/)
  await form.getByLabel("Name").fill("Atlas")
  // The feature loads with the form's markup and holds the typed input until it has started; Back
  // pressed before that finds no guard to ask. The mark says the input was heard.
  await expect(form).toHaveAttribute("data-lc-dirty")
  const dialog = page.locator("#lc-confirm")

  await page.evaluate(() => history.back())
  await expect(dialog).toBeVisible()
  await expect(dialog.locator("[data-slot=confirm-dialog-message]")).toHaveText("Leave this page?")
  await expect(page).toHaveURL(/\/components\/field/)
  await dialog.locator("[data-slot=confirm-dialog-cancel]").click()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/\/components\/field/)
  await expect(form.getByLabel("Name")).toHaveValue("Atlas")

  await page.evaluate(() => history.back())
  await dialog.locator("[data-slot=confirm-dialog-accept]:visible").click()
  await expect(page).toHaveURL(/\/theming/)
  await expect(page.locator(FORM)).toHaveCount(0)
  expect(await drafts(page)).toEqual([])
  // Forward must not bring back the discarded edit from Turbo's snapshot.
  await page.evaluate(() => history.forward())
  await expect(page).toHaveURL(/\/components\/field/)
  await expect(form.getByLabel("Name")).toHaveValue("")
  await expect(form).not.toHaveAttribute("data-lc-dirty")
  await page.evaluate(() => history.back())
  await expect(page).toHaveURL(/\/theming/)
  await expect(form).toHaveCount(0)
})

test("The browser asks before the page unloads with changes", async ({ page }) => {
  await visit(page, "components/field")
  const name = page.locator(FORM).getByLabel("Name")
  await name.click()
  await page.keyboard.type("Atlas")
  await expect(page.locator(FORM)).toHaveAttribute("data-lc-dirty")

  const asked = page.waitForEvent("dialog")
  await page.close({ runBeforeUnload: true })
  const dialog = await asked
  expect(dialog.type()).toBe("beforeunload")
  await dialog.dismiss()
})

test("A draft comes back after a reload and Back, never on a fresh visit", async ({
  page,
  browserName,
}) => {
  page.on("dialog", (dialog) => dialog.accept())
  await visit(page, "components/field")
  const form = page.locator(FORM)
  await form.evaluate((element) => {
    const secret = document.createElement("input")
    secret.type = "password"
    secret.name = "docs_project[secret]"
    secret.ariaLabel = "Secret"
    element.append(secret)
  })
  await form.getByLabel("Name").fill("Atlas")
  await form.getByRole("switch").uncheck()
  await form.getByLabel("Secret").fill("hunter2")
  expect(JSON.stringify(await drafts(page))).not.toContain("hunter2")

  await page.reload()
  await expect(form.getByLabel("Name")).toHaveValue("Atlas")
  await expect(form.getByRole("switch")).not.toBeChecked()
  await expect(form).toHaveAttribute("data-lc-dirty")
  // Firefox puts a reloaded form's values back itself; the others need the draft.
  if (browserName !== "firefox")
    expect(await page.evaluate(() => window.restored)).toEqual([
      ["docs_project[name]", "docs_project[public]"],
    ])

  await page.goto("/theming.html")
  await page.goBack()
  await expect(form.getByLabel("Name")).toHaveValue("Atlas")
  await expect(form.getByRole("switch")).not.toBeChecked()

  // A fresh visit starts the form over and drops the draft.
  await page.goto("/theming.html")
  await visit(page, "components/field")
  await expect(form.getByLabel("Name")).toHaveValue("")
  await expect(form.getByRole("switch")).toBeChecked()
  expect(await page.evaluate(() => window.restored)).toEqual([])
  expect(await drafts(page)).toEqual([])
})

test("Saving stops the questions and clears the draft", async ({ page }) => {
  // A Turbo Stream answer: the form saved and stays on the page.
  await page.route("**/projects", (route) =>
    route.fulfill({
      contentType: "text/vnd.turbo-stream.html",
      body: '<turbo-stream action="remove" target="nothing"></turbo-stream>',
    }),
  )
  await visit(page, "components/field")
  const form = page.locator(FORM)
  // The docs stop example forms from submitting; this one goes to the route above.
  await form.evaluate((element) =>
    element.closest("[data-example-preview]").removeAttribute("data-example-preview"),
  )
  await form.getByLabel("Name").fill("Atlas")
  expect(await drafts(page)).toHaveLength(1)

  await form.getByRole("button", { name: "Save project" }).click()
  await expect(form).not.toHaveAttribute("data-lc-dirty")
  expect(await drafts(page)).toEqual([])
  await expect(form.getByLabel("Name")).toHaveValue("Atlas")

  await page.locator("header").getByRole("link", { name: "Theming" }).first().click()
  await expect(page).toHaveURL(/\/theming/)
  await expect(page.locator("#lc-confirm")).toBeHidden()
})

const withFile = (form) =>
  form.evaluate((element) => {
    element.closest("[data-example-preview]").removeAttribute("data-example-preview")
    element.insertAdjacentHTML("afterbegin", '<input type="file" name="docs_project[photo]">')
  })
const attach = (form) =>
  form.locator("input[type=file]").setInputFiles({
    name: "photo.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("photo"),
  })

test("a late save keeps edits, a replacement file and the draft made while waiting @LCUI-138-save", async ({
  page,
}) => {
  await visit(page, "components/field")
  const form = page.locator(FORM)
  await withFile(form)
  const name = form.getByLabel("Name")
  await name.fill("First")
  await attach(form)
  let release
  const held = new Promise((resolve) => {
    release = resolve
  })
  await page.route("**/projects", async (route) => {
    await held
    await route.fulfill({ contentType: "text/vnd.turbo-stream.html", body: "" })
  })
  const sent = page.waitForRequest("**/projects")
  await form.getByRole("button", { name: "Save project" }).click()
  expect((await sent).postData()).toContain("First")
  await name.fill("Second")
  const input = form.locator("input[type=file]")
  await input.setInputFiles({
    name: "photo.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("other"),
  })
  release()
  await expect(name).toHaveJSProperty("defaultValue", "First")
  await expect(name).toHaveValue("Second")
  expect(await input.evaluate((el) => el.files[0]?.text())).toBe("other")
  await expect(form).toHaveAttribute("data-lc-dirty")
  expect(JSON.stringify(await drafts(page))).toContain("Second")
})

test("A file the form sent counts as saved: its redirect doesn't ask", async ({
  page,
  browserName,
}) => {
  test.skip(browserName === "webkit", "Playwright's WebKit can't fulfill a redirect status")
  await page.route("**/projects", (route) =>
    route.fulfill({ status: 303, headers: { location: "/theming" } }),
  )
  await visit(page, "components/field")
  const form = page.locator(FORM)
  await withFile(form)
  await attach(form)
  await expect(form).toHaveAttribute("data-lc-dirty")

  await form.getByRole("button", { name: "Save project" }).click()
  await expect(page).toHaveURL(/\/theming/)
  await expect(page.locator("#lc-confirm")).toBeHidden()
})

test("After a file was sent the form is clean, and a text change is dirty again", async ({
  page,
}) => {
  await page.route("**/projects", (route) =>
    route.fulfill({
      contentType: "text/vnd.turbo-stream.html",
      body: '<turbo-stream action="remove" target="nothing"></turbo-stream>',
    }),
  )
  await visit(page, "components/field")
  const form = page.locator(FORM)
  await withFile(form)
  await attach(form)
  await form.getByRole("button", { name: "Save project" }).click()
  await expect(form).not.toHaveAttribute("data-lc-dirty")

  await form.getByLabel("Name").fill("Atlas")
  await expect(form).toHaveAttribute("data-lc-dirty")
})

// A combobox keeps its choice, and a tag input its tags, in hidden fields the kit owns.
const owner = (form) => form.getByRole("combobox", { name: "Owner" })
const ownerValue = (form) => form.locator('input[type=hidden][name="docs_project[owner_id]"]')
const tags = (form) => form.locator("[data-slot=tag-input-tags] [data-slot=tag-input-text]")
const choose = async (form, label) => {
  await owner(form).click()
  await form.page().getByRole("option", { name: label }).click()
}
const tagField = (form) => form.locator("[data-slot=tag-input-field]")
const addTag = async (form, text) => {
  await tagField(form).fill(text)
  await tagField(form).press("Enter")
}
const removeTag = (form, text) => form.getByRole("button", { name: `Remove ${text}` }).click()

test("A combobox choice and a tag mark the form dirty, and undoing them makes it clean", async ({
  page,
}) => {
  await visit(page, "components/field")
  const form = page.locator(FORM)

  await choose(form, "Sam Kim")
  await expect(ownerValue(form)).toHaveValue("2")
  await expect(form).toHaveAttribute("data-lc-dirty")
  await owner(form).fill("")
  await owner(form).blur()
  await expect(ownerValue(form)).toHaveValue("")
  await expect(form).not.toHaveAttribute("data-lc-dirty")

  await addTag(form, "Research")
  await expect(tags(form)).toHaveText(["Design", "Research"])
  await expect(form).toHaveAttribute("data-lc-dirty")
  await removeTag(form, "Research")
  await expect(form).not.toHaveAttribute("data-lc-dirty")
  await removeTag(form, "Design")
  await expect(form).toHaveAttribute("data-lc-dirty")
  await addTag(form, "Design")
  await expect(form).not.toHaveAttribute("data-lc-dirty")
  expect(await page.evaluate(() => window.unsaved)).toEqual([true, false, true, false, true, false])
})

test("an unfinished tag guards the form and returns as editable text @LCUI-142-draft", async ({
  page,
}) => {
  page.on("dialog", (dialog) => dialog.accept())
  await visit(page, "components/field")
  const form = page.locator(FORM)
  const field = tagField(form)
  await field.fill("New ")
  await field.press("Tab")
  await expect(form).toHaveAttribute("data-lc-dirty")
  await page.reload()
  await expect(field).toHaveValue("New ")
  await expect(tags(form)).toHaveText(["Design"])
  await expect(form).toHaveAttribute("data-lc-dirty")

  await field.fill("Design")
  await field.press("Enter")
  await expect(field).toHaveValue("")
  await expect(form).not.toHaveAttribute("data-lc-dirty")
  expect(await drafts(page)).toEqual([])

  await field.fill("Research,Field ")
  await page.reload()
  await expect(tags(form)).toHaveText(["Design", "Research"])
  await expect(field).toHaveValue("Field ")
  await field.selectText()
  await field.press("ArrowRight")
  await field.pressSequentially("notes")
  await field.press("Enter")
  await expect(tags(form)).toHaveText(["Design", "Research", "Field notes"])
  await page.reload()
  await expect(field).toHaveValue("")
  await expect(tags(form)).toHaveText(["Design", "Research", "Field notes"])
})

test("A draft brings back a combobox's choice and a tag input's tags", async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept())
  await visit(page, "components/field")
  const form = page.locator(FORM)
  await choose(form, "Yuki Tanaka")
  await removeTag(form, "Design")
  await addTag(form, "Research")
  await addTag(form, "Field notes")
  await expect(form).toHaveAttribute("data-lc-dirty")

  for (const leave of [
    () => page.reload(),
    () => page.goto("/theming.html").then(() => page.goBack()),
  ]) {
    await leave()
    await expect(owner(form), String(leave)).toHaveValue("Yuki Tanaka")
    await expect(ownerValue(form)).toHaveValue("3")
    await expect(tags(form)).toHaveText(["Research", "Field notes"])
    await expect(form).toHaveAttribute("data-lc-dirty")
    // What the form sends is what it shows.
    expect(
      await form.evaluate((element) => {
        const data = new FormData(element)
        return [data.getAll("docs_project[owner_id]"), data.getAll("docs_project[tags][]")]
      }),
    ).toEqual([["3"], ["Research", "Field notes"]])
  }

  // Undone after the restore, the form is clean again.
  await choose(form, "Sam Kim")
  await owner(form).fill("")
  await owner(form).blur()
  await removeTag(form, "Field notes")
  await removeTag(form, "Research")
  await addTag(form, "Design")
  await expect(form).not.toHaveAttribute("data-lc-dirty")

  // A fresh visit starts them over.
  await choose(form, "Alex Lee")
  await page.goto("/theming.html")
  await visit(page, "components/field")
  await expect(owner(form)).toHaveValue("")
  await expect(tags(form)).toHaveText(["Design"])
})

test("A combobox that starts after its draft came back takes it then", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === "webkit",
    "WebKit takes a reloaded page's module from its memory cache, past page.route",
  )
  // Its controller's module is held back on the second load, until the draft has come back.
  let loads = 0
  let release
  const held = new Promise((resolve) => {
    release = resolve
  })
  await page.route("**/lc_combobox_controller-*.js", async (route) => {
    if (++loads > 1) await held
    await route.continue()
  })
  await visit(page, "components/field")
  const form = page.locator(FORM)
  await choose(form, "Sam Kim")
  await expect(form).toHaveAttribute("data-lc-dirty")

  await page.reload()
  await expect
    .poll(() => page.evaluate(() => window.restored.flat()))
    .toContain("docs_project[owner_id]")
  await expect(form).toHaveAttribute("data-lc-dirty")
  // Not yet started: the native select still stands in.
  await expect(form.locator("select[name='docs_project[owner_id]']")).toBeVisible()
  release()
  await expect(owner(form)).toHaveValue("Sam Kim")
  await expect(ownerValue(form)).toHaveValue("2")
  await expect(form).toHaveAttribute("data-lc-dirty")
})

// A lookup button (formmethod="get" into a frame) sends the form without saving it.
test("A GET submit into a frame isn't a save: the changes still count", async ({ page }) => {
  await page.route("**/lc-test/lookup**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<html><body><turbo-frame id="fixture-lookup">Found</turbo-frame></body></html>',
    }),
  )
  await visit(page, "components/field")
  const form = page.locator(FORM)
  await form.evaluate((element) => {
    element.closest("[data-example-preview]").removeAttribute("data-example-preview")
    element.insertAdjacentHTML(
      "beforeend",
      '<button formaction="/lc-test/lookup" formmethod="get" data-turbo-frame="fixture-lookup">Look up</button><turbo-frame id="fixture-lookup"></turbo-frame>',
    )
  })
  await form.getByLabel("Name").fill("Atlas")
  await form.getByRole("button", { name: "Look up" }).click()
  await expect(form.locator("#fixture-lookup")).toHaveText("Found")
  await expect(form).toHaveAttribute("data-lc-dirty")
  expect(await drafts(page)).toEqual([{ "docs_project[name]\u00000": "Atlas" }])
})

test("Hidden fields of the page's own, such as the CSRF token, are no change", async ({ page }) => {
  await visit(page, "components/field")
  const form = page.locator(FORM)
  await form.evaluate((element) => {
    const token = document.createElement("input")
    token.type = "hidden"
    token.name = "authenticity_token"
    token.value = "a"
    element.append(token)
    token.value = "b"
    token.dispatchEvent(new Event("change", { bubbles: true }))
  })
  await form.getByLabel("Name").fill("Atlas")
  expect(await drafts(page)).toEqual([{ "docs_project[name]\u00000": "Atlas" }])
  await form.getByLabel("Name").fill("")
  await expect(form).not.toHaveAttribute("data-lc-dirty")
  expect(await page.evaluate(() => window.unsaved)).toEqual([true, false])
})

// A control of the app's own keeps its value in hidden inputs, marked with data-lc-value: a currency
// in one input, and picks in as many inputs as there are, each named for its note, none at first.
const CUSTOM = `<input type="hidden" name="docs_project[currency]" value="JPY" data-lc-value='["JPY"]' id="fixture-currency">
  <div id="fixture-picks" data-lc-value="[]"></div>`

async function withCustomControl(page) {
  await page.route("**/components/field.html", async (route) => {
    const response = await route.fetch()
    const body = (await response.text()).replace(
      /(<form[^>]*data-lc-draft=""[^>]*>)/,
      `$1${CUSTOM}`,
    )
    await route.fulfill({ response, body })
  })
  await visit(page, "components/field")
}

// What a custom control's script does: writes its inputs, then dispatches change.
const write = (form, selector, entries) =>
  form.evaluate(
    (element, [selector, entries]) => {
      const root = element.querySelector(selector)
      const inputs = root.matches("input") ? [root] : [...root.querySelectorAll("input")]
      for (const input of inputs.slice(1)) input.remove()
      entries.forEach(([name, value, label], index) => {
        const input = (!index && inputs[0]) || root.appendChild(document.createElement("input"))
        input.type = "hidden"
        input.name = name
        input.value = value
        if (label) input.dataset.lcLabel = label
        else delete input.dataset.lcLabel
      })
      const first = root.matches("input") ? root : root.querySelector("input")
      first.dispatchEvent(new Event("change", { bubbles: true }))
    },
    [selector, entries],
  )

test("A custom control's hidden value counts, and a draft brings it back", async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept())
  await withCustomControl(page)
  const form = page.locator(FORM)

  await write(form, "#fixture-currency", [["docs_project[currency]", "EUR"]])
  await expect(form).toHaveAttribute("data-lc-dirty")
  await write(form, "#fixture-currency", [["docs_project[currency]", "JPY"]])
  await expect(form).not.toHaveAttribute("data-lc-dirty")

  await write(form, "#fixture-currency", [["docs_project[currency]", "USD"]])
  await write(form, "#fixture-picks", [
    ["picks[12]", "word:3", "読む"],
    ["picks[40]", "word:9"],
  ])
  expect(await drafts(page)).toEqual([
    {
      "\u0001docs_project[currency]\u00000": [["USD", "USD", "docs_project[currency]"]],
      // The picks rendered no input, so no name keys them.
      "\u0001\u00000": [
        ["word:3", "読む", "picks[12]"],
        ["word:9", "word:9", "picks[40]"],
      ],
    },
  ])

  await page.reload()
  await expect(form.locator("#fixture-currency")).toHaveValue("USD")
  const picks = form.locator("#fixture-picks input")
  await expect(picks).toHaveCount(2)
  expect(
    await picks.evaluateAll((inputs) =>
      inputs.map((input) => [input.name, input.value, input.dataset.lcLabel ?? null]),
    ),
  ).toEqual([
    ["picks[12]", "word:3", "読む"],
    ["picks[40]", "word:9", null],
  ])
  await expect(form).toHaveAttribute("data-lc-dirty")
  // Firefox puts a hidden input's value back itself on a reload, so only the picks, which the kit
  // created, are named in every browser.
  expect((await page.evaluate(() => window.restored)).flat()).toEqual(
    expect.arrayContaining(["picks[12]", "picks[40]"]),
  )
})

test("A dialog with unsaved changes asks before it closes; Discard puts the form back", async ({
  page,
}) => {
  await visit(page, "components/field")
  const example = page.locator('[data-controller~="request-demo"]').filter({
    has: page.getByRole("button", { name: "Rename project" }),
  })
  const dialog = example.getByRole("dialog", { name: "Rename project" })
  const name = dialog.getByLabel("Project name")
  const confirm = page.locator("#lc-confirm")

  await example.getByRole("button", { name: "Rename project" }).click()
  await expect(dialog).toBeVisible()
  await name.fill("Atlas 2")
  await dialog.getByRole("button", { name: "Cancel" }).click()
  await expect(confirm).toBeVisible()
  await expect(confirm.locator("[data-slot=confirm-dialog-message]")).toHaveText(
    "Discard your changes?",
  )
  await confirm.locator("[data-slot=confirm-dialog-cancel]").click()
  await expect(confirm).toBeHidden()
  await expect(dialog).toBeVisible()
  await expect(name).toHaveValue("Atlas 2")

  await name.press("Escape")
  await expect(confirm).toBeVisible()
  await expect(confirm.locator("[data-slot=confirm-dialog-accept]:visible")).toHaveText("Discard")
  await confirm.locator("[data-slot=confirm-dialog-accept]:visible").click()
  await expect(dialog).toBeHidden()

  await example.getByRole("button", { name: "Rename project" }).click()
  await expect(name).toHaveValue("Atlas redesign")
  await name.fill("Atlas 3")
  await dialog.getByRole("button", { name: "Save" }).click()
  await expect(dialog).toBeHidden()
  await expect(confirm).toBeHidden()
})

test("A question asked again at once isn't answered by the last close", async ({ page }) => {
  await visit(page, "components/field")
  const example = page.locator('[data-controller~="request-demo"]').filter({
    has: page.getByRole("button", { name: "Rename project" }),
  })
  const dialog = example.getByRole("dialog", { name: "Rename project" })
  const name = dialog.getByLabel("Project name")
  const confirm = page.locator("#lc-confirm")
  const accept = confirm.locator("[data-slot=confirm-dialog-accept]:visible")

  await example.getByRole("button", { name: "Rename project" }).click()
  await name.fill("Atlas 2")
  await name.press("Escape")
  await expect(confirm).toBeVisible()
  // Cancel, then Escape before the cancelled question's close event has fired.
  await confirm.locator("[data-slot=confirm-dialog-cancel]").click()
  await page.keyboard.press("Escape")
  await expect(accept).toHaveText("Discard")
  await accept.click()
  await expect(dialog).toBeHidden()
})
