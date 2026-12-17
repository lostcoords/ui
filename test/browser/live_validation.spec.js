import { fieldComposition } from "./ime.js"
import { example, expect, test, visit } from "./support.js"

// lc_form_with(validate: true) on the Field page. The docs are static, so a route stands in for
// the action: it answers with the page's own form, marked invalid as the kit's form builder marks
// it, for the touched fields whose values are wrong (a blank name, an email without an @). Its
// values are the form's initial ones, so a test also sees that the screen keeps what was typed.
// The Rails half is in test/validation_integration_test.rb.
const FORM = "form[data-lc-validate]"
const NAME = "docs_project[name]"
const EMAIL = "docs_project[email]"

// Each request's X-Lc-Validate and X-Lc-Touched names, and its values. hold: answers wait until
// release() is called.
async function serve(page, { hold = false } = {}) {
  const requests = []
  let release
  let held = hold ? new Promise((resolve) => (release = resolve)) : null
  await page.route("**/projects", async (route) => {
    const request = route.request()
    const names = (header) =>
      (request.headers()[header] ?? "").split(" ").filter(Boolean).map(decodeURIComponent)
    const body = request.postData() ?? ""
    const value = (name) =>
      body.match(
        new RegExp(`name="${name.replace(/[[\]]/g, "\\$&")}"\\r\\n\\r\\n([^\\r]*)`),
      )?.[1] ?? ""
    const entry = {
      validate: names("x-lc-validate"),
      touched: names("x-lc-touched"),
      values: { [NAME]: value(NAME), [EMAIL]: value(EMAIL) },
    }
    requests.push(entry)
    if (held) await held
    held = null
    const touched = new Set([...entry.validate, ...entry.touched])
    const errors = []
    if (touched.has(NAME) && !entry.values[NAME]) errors.push([NAME, "Name can't be blank"])
    if (touched.has(EMAIL) && entry.values[EMAIL] && !entry.values[EMAIL].includes("@"))
      errors.push([EMAIL, "Email is not an email address"])
    const html = await page.evaluate(
      ([selector, errors]) => {
        // The form as the page first rendered it, before any answer marked it.
        window.firstForm ??= document.querySelector(selector).cloneNode(true)
        const form = window.firstForm.cloneNode(true)
        for (const [name, message] of errors) {
          const control = form.querySelector(`[name="${name}"]`)
          const field = control.closest(".lc-field")
          control.setAttribute("aria-invalid", "true")
          control.setAttribute("aria-describedby", `${control.id}-error`)
          field.dataset.invalid = "true"
          const error = document.createElement("p")
          error.id = `${control.id}-error`
          error.dataset.slot = "field-error"
          error.textContent = message
          field.append(error)
        }
        // form.error_summary, as the builder renders it for the touched fields.
        if (errors.length) {
          const summary = document.createElement("div")
          summary.dataset.slot = "error-summary"
          summary.innerHTML = '<ul data-slot="error-summary-list"></ul>'
          for (const [, message] of errors) {
            const item = document.createElement("li")
            item.textContent = message
            summary.firstChild.append(item)
          }
          form.prepend(summary)
        }
        return `<!DOCTYPE html><html><body>${form.outerHTML}</body></html>`
      },
      [FORM, errors],
    )
    await route.fulfill({ status: 422, contentType: "text/html", body: html })
  })
  return { requests, release: () => release?.() }
}

// The lc-validate:end events the form has dispatched so far.
const ended = (page) => page.evaluate(() => window.validated.length)

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.validated = []
    window.started = []
    document.addEventListener("lc-validate:start", ({ detail }) =>
      window.started.push(detail.names),
    )
    document.addEventListener("lc-validate:end", ({ detail }) =>
      window.validated.push({ names: detail.names, success: detail.success }),
    )
  })
})

test("Live validation keeps other forms’ summaries @LCUI-177-summary", async ({ page }) => {
  const server = await serve(page)
  await visit(page, "components/field")
  const form = page.locator(FORM)
  const name = form.getByLabel("Name")
  const email = form.getByLabel("Email")

  const otherSummary = example(page, "Form builder").locator("[data-slot=error-summary]")
  await expect(otherSummary).toHaveCount(1)

  await email.fill("nope")
  await name.focus()
  await expect(email).toHaveAttribute("aria-invalid", "true")
  await expect(form.locator("[data-slot=field-error]")).toHaveText([
    "Email is not an email address",
  ])
  // The name was never changed: it has nothing to say yet.
  await expect(name).not.toHaveAttribute("aria-invalid")
  await expect(name).toBeFocused()
  await expect(email).toHaveValue("nope")
  expect(await email.evaluate((input) => input.defaultValue)).toBe("")
  expect(server.requests).toEqual([
    { validate: [EMAIL], touched: [EMAIL], values: { [NAME]: "", [EMAIL]: "nope" } },
  ])
  expect(await page.evaluate(() => window.validated)).toEqual([{ names: [EMAIL], success: true }])
  await expect(otherSummary).toHaveCount(1)

  // Fixed, the error goes.
  await email.fill("ada@example.com")
  await name.focus()
  await expect(email).not.toHaveAttribute("aria-invalid")
  await expect(form.locator("[data-slot=field-error]")).toHaveCount(0)
})

test("While a person types, the answer keeps their focus, caret and value", async ({ page }) => {
  const server = await serve(page)
  await visit(page, "components/field")
  const form = page.locator(FORM)
  await form.evaluate((element) => {
    element.dataset.lcValidate = "input"
    element.dataset.lcValidateDelay = "50"
  })
  await expect(form).toHaveAttribute("data-lc-validate-delay", "50")
  const name = form.getByLabel("Name")

  await name.pressSequentially("Ad")
  await name.press("ArrowLeft")
  // A slow engine can send "A" on its own first; wait for the answer to "Ad".
  await expect.poll(() => server.requests.at(-1)?.values[NAME]).toBe("Ad")
  await expect.poll(() => ended(page)).toBe(server.requests.length)
  // Each answer began with a start that named the fields it asked about.
  expect(await page.evaluate(() => window.started.length)).toBe(server.requests.length)
  expect(await page.evaluate(() => window.started.flat())).toContain(NAME)
  await expect(name).toBeFocused()
  expect(
    await name.evaluate((input) => [input.value, input.selectionStart, input.defaultValue]),
  ).toEqual(["Ad", 1, ""])
  expect(server.requests.at(-1).values[NAME]).toBe("Ad")

  // Emptied, the name is wrong now that it has been touched.
  await name.fill("")
  await expect(name).toHaveAttribute("aria-invalid", "true")
  await expect(name).toBeFocused()
})

test("One request at a time: what changes meanwhile goes in the next", async ({ page }) => {
  const server = await serve(page, { hold: true })
  await visit(page, "components/field")
  const form = page.locator(FORM)
  const name = form.getByLabel("Name")
  const email = form.getByLabel("Email")

  await email.fill("nope")
  await name.focus()
  await expect(form).toHaveAttribute("data-lc-validating")
  await name.fill("Ada")
  await email.focus()
  expect(server.requests).toHaveLength(1)

  server.release()
  await expect.poll(() => ended(page)).toBe(2)
  await expect(form).not.toHaveAttribute("data-lc-validating")
  expect(server.requests.map(({ validate, touched }) => [validate, touched])).toEqual([
    [[EMAIL], [EMAIL]],
    [[NAME], [EMAIL, NAME]],
  ])
  await expect(email).toHaveAttribute("aria-invalid", "true")
  await expect(name).toHaveValue("Ada")
})

test("A new error is said once, politely, and not again while it stays", async ({ page }) => {
  await serve(page)
  await visit(page, "components/field")
  const form = page.locator(FORM)
  const name = form.getByLabel("Name")
  const email = form.getByLabel("Email")
  const status = form.locator("[data-lc-validate-status]")

  await email.fill("nope")
  await name.focus()
  await expect(status).toHaveText("Email is not an email address")
  await expect(status).toHaveAttribute("role", "status")

  await status.evaluate((region) => {
    window.statusChanges = 0
    new MutationObserver(() => window.statusChanges++).observe(region, {
      childList: true,
      characterData: true,
      subtree: true,
    })
  })
  await email.fill("still-nope")
  await name.focus()
  await expect.poll(() => ended(page)).toBe(2)
  await expect(email).toHaveAttribute("aria-invalid", "true")
  expect(await page.evaluate(() => window.statusChanges)).toBe(0)
})

test("The error summary drops what the answer no longer lists", async ({ page }) => {
  await serve(page)
  await visit(page, "components/field")
  const form = page.locator(FORM)
  const name = form.getByLabel("Name")
  const email = form.getByLabel("Email")
  // As a failed submit left it: both fields wrong, both in the summary. The stand-in server
  // answers from the form as the page rendered it.
  await form.evaluate((element) => {
    window.firstForm = element.cloneNode(true)
    element.insertAdjacentHTML(
      "afterbegin",
      '<div data-slot="error-summary"><ul data-slot="error-summary-list"><li>Name can\'t be blank</li><li>Email is not an email address</li></ul></div>',
    )
    for (const control of element.querySelectorAll("input[type=text], input[type=email]"))
      control.setAttribute("aria-invalid", "true")
  })
  const items = form.locator("[data-slot=error-summary-list] > li")

  await email.fill("ada@example.com")
  await name.focus()
  await expect(items).toHaveText(["Name can't be blank"])

  await name.fill("Ada")
  await email.focus()
  await expect(form.locator("[data-slot=error-summary]")).toHaveCount(0)
})

test("an input pause validates committed text only @LCUI-155-validation", async ({
  page,
  browserName,
}) => {
  await page.clock.install()
  const server = await serve(page)
  await visit(page, "components/field")
  const form = page.locator(FORM)
  await form.evaluate((form) => {
    form.dataset.lcValidate = "input"
    form.dataset.lcValidateDelay = "50"
  })
  const ime = await fieldComposition(page, browserName, form.getByLabel("Name"))
  await ime.compose("じょ")
  await page.clock.runFor(100)
  expect(await page.evaluate(() => window.started)).toEqual([])
  await ime.commit("女")
  await page.clock.runFor(100)
  await expect.poll(() => ended(page)).toBe(1)
  expect(server.requests.map((request) => request.values[NAME])).toEqual(["女"])
})
