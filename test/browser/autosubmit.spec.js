// engines: chromium: form submission and the request lifecycle: fetch and DOM events, the same code in each engine (ENGINES=differing leaves it out of WebKit and Firefox)
import { fieldComposition } from "./ime.js"
import { expect, ready, test, visit } from "./support.js"

// lc_form_with(auto_submit: :change) and auto_submit: :connect (data-lc-autosubmit="change" and
// "connect"), and the change events a custom control dispatches. The docs export has no server, so
// each spec answers its fixture's requests with page.route.

async function server(page, path) {
  const bodies = []
  await page.route(`**${path}`, (route) => {
    bodies.push(route.request().postData() ?? route.request().url())
    route.fulfill({ status: 200, contentType: "text/vnd.turbo-stream.html", body: "" })
  })
  return { count: () => bodies.length, body: (n) => bodies[n] }
}

async function withFixture(page, html) {
  await visit(page, "components/toast")
  await page.evaluate((html) => {
    const box = document.createElement("div")
    box.id = "fixture"
    box.innerHTML = html
    document.querySelector("main").append(box)
  }, html)
  await ready(page)
}

const form = (page) => page.locator("#fixture-form")

test.describe("auto_submit: :change", () => {
  const html = `<form id="fixture-form" action="/lc-test/save" method="post" data-lc-autosubmit="change">
      <input name="name" aria-label="Name" value="Atlas" required>
      <input name="place" aria-label="Place" value="Kyoto">
      <input type="checkbox" name="public" value="1" aria-label="Public">
    </form>`

  test("Typing sends nothing; leaving the field sends it once", async ({ page }) => {
    const save = await server(page, "/lc-test/save")
    await withFixture(page, html)
    const name = page.getByLabel("Name")
    await name.fill("")
    await name.pressSequentially("Atlas redesign")
    // Sent while typing, the blank required field would have gone first.
    await page.getByLabel("Place").focus()
    await expect.poll(() => save.count()).toBe(1)
    expect(save.body(0)).toContain("name=Atlas+redesign")
    await expect(form(page)).not.toHaveAttribute("aria-busy")
    await page.getByLabel("Name").focus()
    await page.getByLabel("Place").focus()
    expect(save.count()).toBe(1)
  })

  test("Enter sends it once, in a form with no submit button", async ({ page }) => {
    const save = await server(page, "/lc-test/save")
    await withFixture(page, html)
    await page.getByLabel("Place").fill("Osaka")
    expect(save.count()).toBe(0)
    await page.getByLabel("Place").press("Enter")
    await expect.poll(() => save.count()).toBe(1)
    expect(save.body(0)).toContain("place=Osaka")
    await expect(form(page)).not.toHaveAttribute("aria-busy")
    await page.getByLabel("Place").blur()
    expect(save.count()).toBe(1)
  })

  test("An IME's confirming Enter sends nothing", async ({ page }) => {
    const save = await server(page, "/lc-test/save")
    await withFixture(page, html)
    await page.getByLabel("Place").evaluate((input) => {
      input.value = "大阪"
      const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })
      Object.defineProperty(enter, "keyCode", { value: 229 })
      input.dispatchEvent(enter)
    })
    await page.getByLabel("Public").check()
    await expect.poll(() => save.count()).toBe(1)
    expect(save.body(0)).toContain("public=1")
  })

  test("Replacing an external file with one of the same name and size sends the new content", async ({
    page,
  }) => {
    const save = await server(page, "/lc-test/upload")
    await withFixture(
      page,
      `<form id="fixture-form" action="/lc-test/upload" method="post" enctype="multipart/form-data" data-turbo-frame="_top" data-lc-autosubmit="change"></form>
      <input type="file" name="photo" form="fixture-form" aria-label="Photo">`,
    )
    // WebKit omits the file bytes from intercepted requests. Read the outgoing FormData.
    await form(page).evaluate((form) => {
      window.photos = []
      form.addEventListener("turbo:before-fetch-request", ({ detail }) => {
        window.photos.push(detail.fetchOptions.body.get("photo").text())
      })
    })
    const photo = page.getByLabel("Photo")
    const pick = (content) =>
      photo.setInputFiles({ name: "cafe.png", mimeType: "image/png", buffer: Buffer.from(content) })
    await pick("old")
    await expect.poll(() => save.count()).toBe(1)
    expect(save.body(0)).toContain('filename="cafe.png"')
    await expect(form(page)).not.toHaveAttribute("aria-busy")
    await pick("new")
    await expect.poll(() => save.count()).toBe(2)
    expect(await page.evaluate(() => Promise.all(window.photos))).toEqual(["old", "new"])
  })
})

test.describe("A custom control", () => {
  test("leaving a picker search saves only the selected value @LCUI-190-picker", async ({
    page,
  }) => {
    const save = await server(page, "/lc-test/save")
    await withFixture(
      page,
      `<form id="fixture-form" action="/lc-test/save" method="post" data-lc-autosubmit="change">
        <input type="search" aria-label="Currency">
        <input type="hidden" name="currency" value="JPY">
        <button type="button" id="result">EUR</button>
      </form>`,
    )
    const search = form(page).getByRole("searchbox")
    const result = form(page).getByRole("button")
    await result.evaluate((button) => {
      button.addEventListener("click", () => {
        const field = button.form.elements.currency
        field.value = button.textContent
        field.dispatchEvent(new Event("change", { bubbles: true }))
      })
    })
    await search.fill("EU")
    await search.press("Enter")
    await result.focus()
    await expect(result).toBeFocused()
    await result.press("Enter")
    await expect.poll(() => save.body(0)).toBe("currency=EUR")
    await expect(form(page)).not.toHaveAttribute("aria-busy")
    expect(save.count()).toBe(1)
  })

  test("Its change event from the hidden field it writes sends the form", async ({ page }) => {
    const save = await server(page, "/lc-test/save")
    await withFixture(
      page,
      `<form id="fixture-form" action="/lc-test/save" method="post" data-lc-autosubmit>
        <input type="hidden" name="currency" value="JPY">
        <button type="button" id="fixture-picker">EUR</button>
      </form>`,
    )
    await page.locator("#fixture-picker").evaluate((button) => {
      const field = button.form.elements.currency
      field.value = "EUR"
      field.dispatchEvent(new Event("change", { bubbles: true }))
    })
    await expect.poll(() => save.count()).toBe(1)
    expect(save.body(0)).toContain("currency=EUR")
  })
})

test("a background save leaves a half-typed tag alone, and Save commits it @LCUI-142-autosubmit", async ({
  page,
}) => {
  const save = await server(page, "/lc-test/tags")
  await page.clock.install()
  await visit(page, "components/tag_input")
  await page.locator("#example-0 .lc-tag-input").evaluate((tags) => {
    const form = document.createElement("form")
    form.id = "fixture-form"
    form.method = "post"
    form.action = "/lc-test/tags"
    form.dataset.lcAutosubmit = ""
    form.dataset.lcWarnUnsaved = ""
    form.append(tags)
    form.insertAdjacentHTML(
      "beforeend",
      '<label><input type="checkbox" name="public">Public</label><button>Save tags</button>',
    )
    document.querySelector("main").prepend(form)
  })
  await ready(page)
  const field = form(page).getByRole("combobox", { name: "Tags" })
  const sent = (index) => new URLSearchParams(save.body(index)).getAll("place[tags][]")
  await field.fill("New")
  await page.clock.runFor(500)
  await expect(field).toHaveValue("New")
  expect(save.count()).toBe(0)
  await form(page).getByLabel("Public").check()
  await expect.poll(save.count).toBe(1)
  await expect(form(page)).not.toHaveAttribute("aria-busy")
  expect(sent(0)).toEqual(["Wi-Fi", "Quiet"])
  await expect(field).toHaveValue("New")
  await expect(form(page)).toHaveAttribute("data-lc-dirty")

  await field.selectText()
  await field.press("ArrowRight")
  await field.pressSequentially(" York")
  await field.press("Enter")
  await expect.poll(save.count).toBe(2)
  await expect(form(page)).not.toHaveAttribute("aria-busy")
  expect(sent(1)).toEqual(["Wi-Fi", "Quiet", "New York"])
  await expect(form(page)).not.toHaveAttribute("data-lc-dirty")
  await field.fill("Garden")
  await form(page).getByRole("button", { name: "Save tags" }).click()
  await expect.poll(save.count).toBe(3)
  expect(sent(2)).toEqual(["Wi-Fi", "Quiet", "New York", "Garden"])
  await expect(field).toHaveValue("")
})

test.describe("auto_submit: :connect", () => {
  const html = (path) =>
    `<form id="fixture-form" action="${path}" method="post" data-lc-autosubmit="connect"><input type="hidden" name="note" value="resume"></form>`

  test("A form a stream delivers sends itself once", async ({ page }) => {
    const resume = await server(page, "/lc-test/resume")
    await withFixture(page, "")
    await page.evaluate((form) => {
      document.body.insertAdjacentHTML(
        "beforeend",
        `<turbo-stream action="append" target="fixture"><template>${form}</template></turbo-stream>`,
      )
    }, html("/lc-test/resume"))
    await expect.poll(() => resume.count()).toBe(1)
    expect(resume.body(0)).toContain("note=resume")
    await expect(form(page)).not.toHaveAttribute("aria-busy")
    // A refresh that morphs the page keeps the form, which doesn't send again.
    await page.evaluate(() => document.dispatchEvent(new Event("turbo:load")))
    expect(resume.count()).toBe(1)
  })

  test("A page that has one sends it as it loads, and not when Back brings it back", async ({
    page,
  }) => {
    const resume = await server(page, "/lc-test/resume")
    await page.route("**/components/toast.html", async (route) => {
      const response = await route.fetch()
      const body = (await response.text()).replace("</main>", `${html("/lc-test/resume")}</main>`)
      await route.fulfill({ response, body })
    })
    await visit(page, "components/toast")
    await expect.poll(() => resume.count()).toBe(1)

    await page.locator("header").getByRole("link", { name: "Theming" }).first().click()
    await expect(page).toHaveURL(/\/theming/)
    await page.goBack()
    await expect(page).toHaveURL(/\/components\/toast/)
    await expect(form(page)).toBeAttached()
    await page.evaluate(() => import("lostcoords/ui").then((ui) => ui.started()))
    expect(resume.count()).toBe(1)
  })
})

test("a pending autosave waits for conversion in another field @LCUI-155-autosave", async ({
  page,
  browserName,
}) => {
  await page.clock.install()
  await withFixture(
    page,
    `<form id="fixture-form" data-lc-autosubmit data-lc-autosubmit-delay="5000">
      <input name="name"><textarea name="note"></textarea>
    </form>`,
  )
  await form(page).evaluate((form) => {
    window.saved = []
    form.addEventListener("submit", (event) => {
      event.preventDefault()
      window.saved.push(Object.fromEntries(new FormData(form)))
    })
  })
  const ime = await fieldComposition(page, browserName, form(page).locator("textarea"))
  await form(page)
    .locator("input")
    .evaluate((field) => {
      field.value = "A"
      field.dispatchEvent(new Event("input", { bubbles: true }))
    })
  await ime.compose("じょ")
  await page.clock.runFor(5100)
  expect(await page.evaluate(() => window.saved)).toEqual([])
  await ime.commit("女")
  await page.clock.runFor(5100)
  expect(await page.evaluate(() => window.saved)).toEqual([{ name: "A", note: "女" }])
})
