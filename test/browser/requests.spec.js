// engines: chromium: the request layer (fetch, Turbo and toast events): the same JavaScript in each engine (ENGINES=differing leaves it out of WebKit and Firefox)
import { expect, ready, settled, test, visit } from "./support.js"

// The request layer `import "lostcoords/ui"` starts: data-lc-pending, the request toasts of
// lc_toast_region(requests: true), data-lc-autosubmit, data-lc-optimistic and a dialog delivered
// into a Turbo frame. The docs export has no server, so a spec answers its own fixtures' requests
// with page.route, held open until the spec has seen the state it waits for.

// A server for one path: each request waits for a release(), then gets answer(route, n). A
// release before the request arrives lets it through at once.
async function server(page, path, answer) {
  const requests = []
  const waiting = []
  let credit = 0
  await page.route(`**${path}`, async (route) => {
    const n = requests.push(route.request()) - 1
    if (credit > 0) credit -= 1
    else await new Promise((resolve) => waiting.push(resolve))
    await answer(route, n)
  })
  return {
    count: () => requests.length,
    body: (n) => requests[n].postData(),
    header: async (n, name) => (await requests[n].allHeaders())[name.toLowerCase()],
    release: () => {
      const next = waiting.shift()
      if (next) next()
      else credit += 1
    },
  }
}

const stream = (body = "") => ({ status: 200, contentType: "text/vnd.turbo-stream.html", body })
const failure = (status = 503) => ({ status, contentType: "text/html", body: "<p>Down</p>" })

// A page with a region that reports requests, and the fixture in its main.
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

const requestToasts = (page, kind) =>
  page.locator(`[data-lc-request-toast="${kind}"]:not([data-leaving])`)
const region = (page) =>
  page.locator('[data-slot="toast-region"]:has(> template[data-lc-request-toasts])')

const FORM =
  '<form id="fixture-form" action="/lc-test/save" method="post"><input name="note" aria-label="Note"><button>Save</button></form>'
const html = (status, body, headers = {}) => ({
  status,
  headers,
  contentType: "text/html",
  body,
})

test.describe("Slow requests and timeouts", () => {
  test("A request pending after 10 s is slow; after 40 s it times out and Retry sends it under the same key", async ({
    page,
  }) => {
    const save = await server(page, "/lc-test/save", (route, n) =>
      n === 0 ? route.abort("timedout") : route.fulfill(stream()),
    )
    await page.clock.install()
    await withFixture(page, FORM)
    await page.getByLabel("Note").fill("Kept")
    await page.locator("#fixture-form button").click()
    await expect.poll(() => save.count()).toBe(1)
    const form = page.locator("#fixture-form")
    await expect(form).toHaveAttribute("data-lc-pending", "")
    await page.clock.runFor(9000)
    await expect(form).not.toHaveAttribute("data-lc-slow")
    await page.clock.runFor(1500)
    await expect(form).toHaveAttribute("data-lc-slow", "")

    await page.clock.runFor(30_000)
    const toast = requestToasts(page, "timeout")
    await expect(toast).toContainText("too long")
    await expect(form).not.toHaveAttribute("data-lc-pending")
    await expect(form).not.toHaveAttribute("data-lc-slow")
    await expect(page.getByLabel("Note")).toHaveValue("Kept")

    await toast.getByRole("button", { name: "Retry" }).click()
    await expect.poll(() => save.count()).toBe(2)
    expect(await save.header(1, "Idempotency-Key")).toBe(await save.header(0, "Idempotency-Key"))
    save.release()
  })

  test("A frame and a link are slow, then the frame times out and keeps what it showed", async ({
    page,
  }) => {
    const details = await server(page, "/lc-test/details", (route) => route.fulfill(failure()))
    await page.clock.install()
    await withFixture(
      page,
      '<turbo-frame id="fixture-frame"><p>Old details</p></turbo-frame><a id="fixture-link" href="/lc-test/details" data-turbo-frame="fixture-frame">Load</a>',
    )
    await page.locator("#fixture-link").click()
    await expect.poll(() => details.count()).toBe(1)
    await page.clock.runFor(10_500)
    await expect(page.locator("#fixture-frame")).toHaveAttribute("data-lc-slow", "")
    await expect(page.locator("#fixture-link")).toHaveAttribute("data-lc-slow", "")
    await page.clock.runFor(30_000)
    await expect(requestToasts(page, "timeout")).toHaveCount(1)
    await expect(page.locator("#fixture-frame")).toContainText("Old details")
    await expect(page.locator("#fixture-link")).not.toHaveAttribute("data-lc-slow")
  })

  test("data-lc-timeout sets the limit, and none removes it", async ({ page }) => {
    await server(page, "/lc-test/save", (route) => route.fulfill(stream()))
    await page.clock.install()
    await withFixture(page, FORM.replace("<form ", '<form data-lc-timeout="5s" '))
    await page.locator("#fixture-form button").click()
    await page.clock.runFor(5500)
    await expect(requestToasts(page, "timeout")).toHaveCount(1)
  })

  test("A form with data-lc-timeout none waits as long as the answer takes", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) => route.fulfill(stream()))
    await page.clock.install()
    await withFixture(page, FORM.replace("<form ", '<form data-lc-timeout="none" '))
    await page.locator("#fixture-form button").click()
    await expect.poll(() => save.count()).toBe(1)
    await page.clock.runFor(120_000)
    await expect(requestToasts(page, "timeout")).toHaveCount(0)
    await expect(page.locator("#fixture-form")).toHaveAttribute("data-lc-slow", "")
    save.release()
    await expect(page.locator("#fixture-form")).not.toHaveAttribute("data-lc-slow")
  })

  test("A form that sends a file has no timeout unless it says so", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) => route.fulfill(stream()))
    await page.clock.install()
    await withFixture(
      page,
      '<form id="fixture-form" action="/lc-test/save" method="post" enctype="multipart/form-data"><input type="file" name="doc" aria-label="Attachment"><button>Save</button></form>',
    )
    await page
      .getByLabel("Attachment")
      .setInputFiles({ name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("hello") })
    await page.locator("#fixture-form button").click()
    await expect.poll(() => save.count()).toBe(1)
    await page.clock.runFor(60_000)
    await expect(requestToasts(page, "timeout")).toHaveCount(0)
    save.release()
  })
})

test.describe("Answers that aren't the app's", () => {
  const sessionPage = "<html><body><h1>The change you wanted was rejected.</h1></body></html>"

  test("A 422 page without the layout keeps the form and offers Reload", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) =>
      route.fulfill(html(422, sessionPage)),
    )
    await withFixture(page, FORM)
    const failures = await listen(page)
    await page.getByLabel("Note").fill("Half a thought")
    await page.locator("#fixture-form button").click()
    save.release()
    const toast = requestToasts(page, "session")
    await expect(toast).toContainText("session expired")
    await expect(toast).toContainText("copy it first")
    await expect(toast.getByRole("button", { name: "Reload" })).toBeVisible()
    await expect(page.getByLabel("Note")).toHaveValue("Half a thought")
    await expect(page.locator("h1", { hasText: "rejected" })).toHaveCount(0)
    expect(await failures()).toEqual([{ kind: "session", status: 422 }])
  })

  test("A form with a draft says what typed comes back", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) =>
      route.fulfill(html(422, sessionPage)),
    )
    await withFixture(page, FORM.replace("<form ", "<form data-lc-draft "))
    await page.getByLabel("Note").fill("Kept")
    await page.locator("#fixture-form button").click()
    save.release()
    await expect(requestToasts(page, "session")).toContainText("comes back")
  })

  test("An empty 401 and a 422 that says Lc-Failure: session are sessions", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route, n) =>
      n === 0
        ? route.fulfill(html(401, ""))
        : route.fulfill(html(422, "", { "lc-failure": "session" })),
    )
    await withFixture(page, FORM)
    await page.getByLabel("Note").fill("Kept")
    await page.locator("#fixture-form button").click()
    save.release()
    await expect(requestToasts(page, "session")).toHaveCount(1)
    await page.locator("[data-lc-request-toast=session] button", { hasText: "Reload" })
    await page.locator("#fixture-form button").click()
    await expect.poll(() => save.count()).toBe(2)
    save.release()
    await expect(page.getByLabel("Note")).toHaveValue("Kept")
    await expect(page.locator('[data-lc-request-toast="session"]')).toHaveCount(1)
  })

  test("A proxy's 413 says it is too large, without Retry", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) =>
      route.fulfill(html(413, "<html><body>Request Entity Too Large</body></html>")),
    )
    await withFixture(page, FORM)
    await page.getByLabel("Note").fill("Kept")
    await page.locator("#fixture-form button").click()
    save.release()
    const toast = requestToasts(page, "too_large")
    await expect(toast).toContainText("too large")
    await expect(toast.getByRole("button")).toHaveCount(0)
    await expect(page.getByLabel("Note")).toHaveValue("Kept")
  })

  test("A foreign 4xx page without the region is a server failure with Retry", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) =>
      route.fulfill(html(408, "<html><body>Request Timeout</body></html>")),
    )
    await withFixture(page, FORM)
    await page.locator("#fixture-form button").click()
    save.release()
    await expect(requestToasts(page, "server").getByRole("button", { name: "Retry" })).toBeVisible()
  })

  test("A 422 page that has the region is the app's: Turbo renders it", async ({ page }) => {
    const page422 = await page.request.get("/components/toast").then((response) => response.text())
    const save = await server(page, "/lc-test/save", (route) => route.fulfill(html(422, page422)))
    await withFixture(page, FORM)
    await page.locator("#fixture-form button").click()
    save.release()
    await expect(page.getByRole("heading", { name: "Toast", level: 1 })).toBeVisible()
    await expect(requestToasts(page, "session")).toHaveCount(0)
    await expect(page.locator("#fixture-form")).toHaveCount(0)
  })

  test("A frame's form answered 403 with a page keeps the frame", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) =>
      route.fulfill(html(403, "<html><body>Forbidden</body></html>")),
    )
    await withFixture(page, `<turbo-frame id="fixture-frame">${FORM}</turbo-frame>`)
    await page.getByLabel("Note").fill("Kept")
    await page.locator("#fixture-form button").click()
    save.release()
    await expect(requestToasts(page, "session")).toHaveCount(1)
    await expect(page.getByLabel("Note")).toHaveValue("Kept")
  })

  test("A frame load that finds a proxy's 403 page keeps the frame", async ({ page }) => {
    const details = await server(page, "/lc-test/details", (route) =>
      route.fulfill(html(403, "<html><body>Forbidden</body></html>")),
    )
    await withFixture(
      page,
      '<turbo-frame id="fixture-frame"><p>Old details</p></turbo-frame><a id="fixture-link" href="/lc-test/details" data-turbo-frame="fixture-frame">Load</a>',
    )
    await page.locator("#fixture-link").click()
    details.release()
    await expect(requestToasts(page, "session")).toHaveCount(1)
    await expect(page.locator("#fixture-frame")).toContainText("Old details")
  })
})

test.describe("Retry-After", () => {
  test("A 429 that says Retry-After says how long, and shows Retry once that has passed", async ({
    page,
  }) => {
    const save = await server(page, "/lc-test/save", (route, n) =>
      n === 0 ? route.fulfill(html(429, "", { "retry-after": "30" })) : route.fulfill(stream()),
    )
    await page.clock.install()
    await withFixture(page, FORM)
    await page.getByLabel("Note").fill("Kept")
    await page.locator("#fixture-form button").click()
    save.release()
    const toast = requestToasts(page, "throttled_wait")
    await expect(toast).toContainText("Try again in 30 seconds")
    await expect(toast.getByRole("button", { name: "Retry" })).toBeHidden()
    await page.clock.runFor(31_000)
    await expect(toast).toContainText("You can try again now")
    await toast.getByRole("button", { name: "Retry" }).click()
    await expect.poll(() => save.count()).toBe(2)
    save.release()
  })

  test("A 503 that says Retry-After is unavailable, with the wait; a date works too", async ({
    page,
  }) => {
    const save = await server(page, "/lc-test/save", (route) =>
      route.fulfill(
        html(503, "<p>Paused</p>", { "retry-after": new Date(Date.now() + 120_000).toUTCString() }),
      ),
    )
    await withFixture(page, FORM)
    const failures = await listen(page)
    await page.locator("#fixture-form button").click()
    save.release()
    const toast = requestToasts(page, "unavailable")
    await expect(toast).toContainText(/Try again in 2 minutes|Try again in 1 minute/)
    const [failure] = await failures()
    expect(failure).toMatchObject({ kind: "unavailable", status: 503 })
  })

  test("A 429 without Retry-After keeps saying to wait", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) => route.fulfill(html(429, "")))
    await withFixture(page, FORM)
    await page.locator("#fixture-form button").click()
    save.release()
    await expect(requestToasts(page, "throttled")).toContainText("Wait a moment")
  })
})

test.describe("Idempotency", () => {
  test("A 409 that is still processing is sent once more under the same key", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route, n) =>
      n === 0
        ? route.fulfill(html(409, "", { "lc-failure": "processing", "retry-after": "1" }))
        : route.fulfill(stream()),
    )
    await page.clock.install()
    await withFixture(page, FORM)
    await page.getByLabel("Note").fill("Once")
    await page.locator("#fixture-form button").click()
    save.release()
    await expect.poll(() => save.count()).toBe(1)
    await page.clock.runFor(1500)
    await expect.poll(() => save.count()).toBe(2)
    save.release()
    expect(await save.header(1, "Idempotency-Key")).toBe(await save.header(0, "Idempotency-Key"))
    await expect(page.locator("[data-lc-request-toast]")).toHaveCount(0)
  })

  test("A second 409 still processing is a failure, and no third request is sent by itself", async ({
    page,
  }) => {
    const save = await server(page, "/lc-test/save", (route) =>
      route.fulfill(html(409, "", { "lc-failure": "processing", "retry-after": "1" })),
    )
    await page.clock.install()
    await withFixture(page, FORM)
    await page.locator("#fixture-form button").click()
    save.release()
    await expect.poll(() => save.count()).toBe(1)
    await page.clock.runFor(1500)
    await expect.poll(() => save.count()).toBe(2)
    save.release()
    await expect(requestToasts(page, "server")).toHaveCount(1)
    await page.clock.runFor(10_000)
    expect(save.count()).toBe(2)
  })

  test("Any other 409 is the app's own to render", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) => route.fulfill(html(409, "")))
    await page.clock.install()
    await withFixture(page, FORM)
    await page.locator("#fixture-form button").click()
    save.release()
    await expect.poll(() => save.count()).toBe(1)
    await page.clock.runFor(10_000)
    expect(save.count()).toBe(1)
    await expect(page.locator("[data-lc-request-toast]")).toHaveCount(0)
  })

  test("idempotencyKeyFor gives an app's own fetch the form's key logic", async ({ page }) => {
    await visit(page, "components/toast")
    const keys = await page.evaluate(async () => {
      const { idempotencyKeyFor, idempotencyKeyDone } = await import(
        "lostcoords/ui/helpers/requests"
      )
      const scope = {}
      const a = idempotencyKeyFor(scope, "amount=12")
      const b = idempotencyKeyFor(scope, "amount=12")
      const c = idempotencyKeyFor(scope, "amount=13")
      idempotencyKeyDone(scope)
      const d = idempotencyKeyFor(scope, "amount=13")
      return { a, b, c, d }
    })
    expect(keys.a).toBe(keys.b)
    expect(keys.c).not.toBe(keys.b)
    expect(keys.d).not.toBe(keys.c)
    expect(keys.a).toMatch(/^"[0-9a-f-]{36}"$/)
  })
})

// Records each lc-request:failed of the page: its kind and status.
async function listen(page) {
  await page.evaluate(() => {
    window.failures = []
    document.addEventListener("lc-request:failed", ({ detail }) =>
      window.failures.push(
        detail.kind === "page" ? detail : { kind: detail.kind, status: detail.status },
      ),
    )
  })
  return () => page.evaluate(() => window.failures)
}

test.describe("Pending", () => {
  test("A link into a frame and the frame are pending until it answers", async ({ page }) => {
    await visit(page, "components/button")
    const example = page.locator('[data-controller~="request-demo"]')
    const link = example.getByRole("link", { name: "Load details" })
    const frame = example.locator("turbo-frame#project-details")
    await link.click()
    await expect(link).toHaveAttribute("data-lc-pending", "")
    await expect(frame).toHaveAttribute("data-lc-pending", "")
    await expect(frame).toContainText("Twelve pages")
    await expect(link).not.toHaveAttribute("data-lc-pending")
    await expect(frame).not.toHaveAttribute("data-lc-pending")
  })

  test("A link Turbo visits is pending until the page changes", async ({ page }) => {
    const target = await server(page, "/components/badge", (route) => route.continue())
    await visit(page, "components/button")
    const link = page.locator('aside a[href="/components/badge"]').first()
    await link.evaluate((link) => link.click())
    await expect.poll(() => target.count()).toBe(1)
    await expect(link).toHaveAttribute("data-lc-pending", "")
    target.release()
    await page.waitForFunction(() => document.title.startsWith("Badge"))
    await expect(page.locator("[data-lc-pending]")).toHaveCount(0)
  })

  test("A form is pending while it submits, and its focused button keeps the focus", async ({
    page,
  }) => {
    const save = await server(page, "/lc-test/save", (route) => route.fulfill(stream()))
    await withFixture(
      page,
      '<form id="fixture-form" action="/lc-test/save" method="post"><button>Save</button></form>',
    )
    const form = page.locator("#fixture-form")
    const button = form.getByRole("button", { name: "Save" })
    await button.focus()
    await page.keyboard.press("Enter")
    await expect(form).toHaveAttribute("data-lc-pending", "")
    await expect(button).toHaveAttribute("aria-disabled", "true")
    await expect(button).toBeFocused()
    expect(await button.evaluate((button) => button.disabled)).toBe(false)
    // A press on it now does nothing.
    await page.keyboard.press("Enter")
    save.release()
    await expect(form).not.toHaveAttribute("data-lc-pending")
    await expect(button).not.toHaveAttribute("aria-disabled")
    await expect(button).toBeFocused()
    expect(save.count()).toBe(1)
  })
})

test.describe("Failed requests", () => {
  test("Retry stays available when a newly invalid field stops submission", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route, n) =>
      route.fulfill(n === 0 ? failure() : stream()),
    )
    await withFixture(page, FORM)
    await page.locator("#fixture-form button").click()
    save.release()
    const retry = requestToasts(page, "server").getByRole("button", { name: "Retry" })
    const note = page.locator("#fixture-form input")
    await note.evaluate((input) => {
      input.required = true
    })
    await retry.click()
    await expect(note).toBeFocused()
    await expect(retry).toBeEnabled()
    expect(save.count()).toBe(1)
    await note.fill("Ready")
    await retry.click()
    await expect.poll(() => save.count()).toBe(2)
    save.release()
    await expect(retry).toHaveCount(0)
  })

  test("Retry holds one button in place through repeated failures and closes on success", async ({
    page,
  }) => {
    const save = await server(page, "/lc-test/save", (route, n) =>
      route.fulfill(n < 2 ? failure() : stream()),
    )
    await withFixture(page, FORM)
    await page.locator("#fixture-form button").click()
    save.release()
    const toast = requestToasts(page, "server")
    const retry = toast.getByRole("button", { name: "Retry" })
    await retry.hover()
    await settled(page)
    const regionBox = await toast.boundingBox()
    const original = await retry.elementHandle()
    const box = await retry.boundingBox()
    await retry.click()
    await expect(retry).toHaveAttribute("aria-busy", "true")
    await expect(retry).toBeDisabled()
    expect(await toast.boundingBox()).toEqual(regionBox)
    await retry.evaluate((button) => button.click())
    await expect.poll(() => save.count()).toBe(2)
    save.release()
    await expect(retry).toBeEnabled()
    expect(await original.evaluate((button) => button.isConnected)).toBe(true)
    await settled(page)
    expect(await retry.boundingBox()).toEqual(box)
    await retry.click()
    save.release()
    await expect(page.locator('[data-lc-request-toast="server"]')).toHaveCount(0)
    expect(save.count()).toBe(3)
  })

  test("A frame's 503 keeps the frame and shows one toast, whose Retry loads it again", async ({
    page,
  }) => {
    const details = await server(page, "/lc-test/details", (route) => route.fulfill(failure()))
    await withFixture(
      page,
      '<turbo-frame id="fixture-frame"><p>Old details</p></turbo-frame><a id="fixture-link" href="/lc-test/details" data-turbo-frame="fixture-frame">Load</a>',
    )
    await page.locator("#fixture-link").click()
    details.release()
    const toast = requestToasts(page, "server")
    await expect(toast).toHaveCount(1)
    await expect(toast).toContainText("Something went wrong")
    await expect(page.locator("#fixture-frame")).toContainText("Old details")
    await expect(page.locator("#fixture-frame")).toHaveAttribute("complete", "")
    await expect(page.locator("#fixture-frame")).not.toHaveAttribute("data-lc-pending")

    await toast.getByRole("button", { name: "Retry" }).click()
    await expect.poll(() => details.count()).toBe(2)
    details.release()
    await expect(requestToasts(page, "server")).toHaveCount(1)
    await expect(page.locator('[data-lc-request-toast="server"]')).toHaveCount(1)
  })

  test("A form with no answer keeps what was typed, and Retry sends it again", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route, n) =>
      n === 0 ? route.abort("failed") : route.fulfill(stream()),
    )
    await withFixture(
      page,
      '<form id="fixture-form" action="/lc-test/save" method="post"><input name="note" aria-label="Note"><button>Save</button></form>',
    )
    await page.getByLabel("Note").fill("Half a thought")
    await page.locator("#fixture-form button").click()
    save.release()
    const toast = requestToasts(page, "network")
    await expect(toast).toContainText("Couldn't connect")
    await expect(page.getByLabel("Note")).toHaveValue("Half a thought")

    await toast.getByRole("button", { name: "Retry" }).click()
    await expect.poll(() => save.count()).toBe(2)
    expect(save.body(1)).toContain("note=Half+a+thought")
    save.release()
  })

  test("A visit that gets a 500 leaves the page as it was", async ({ page }) => {
    const broken = await server(page, "/lc-test/broken", (route) => route.fulfill(failure(500)))
    await withFixture(
      page,
      '<input id="fixture-note" aria-label="Note"><a id="fixture-link" href="/lc-test/broken">Broken page</a>',
    )
    const url = page.url()
    await page.getByLabel("Note").fill("Kept")
    await page.locator("#fixture-link").click()
    await expect.poll(() => broken.count()).toBe(1)
    await expect(page.locator("#fixture-link")).toHaveAttribute("data-lc-pending", "")
    broken.release()
    await expect(requestToasts(page, "server")).toHaveCount(1)
    expect(page.url()).toBe(url)
    await expect(page.getByLabel("Note")).toHaveValue("Kept")
    await expect(page.locator("html")).not.toHaveAttribute("aria-busy")
    await expect(page.locator("#fixture-link")).not.toHaveAttribute("data-lc-pending")

    await requestToasts(page, "server").getByRole("button", { name: "Retry" }).click()
    await expect.poll(() => broken.count()).toBe(2)
    broken.release()
  })

  test("A visit with no answer doesn't reload the page", async ({ page }) => {
    const gone = await server(page, "/lc-test/gone", (route) => route.abort("failed"))
    await withFixture(page, '<a id="fixture-link" href="/lc-test/gone">Gone</a>')
    await page.evaluate(() => {
      window.lcStillHere = true
    })
    await page.locator("#fixture-link").click()
    gone.release()
    await expect(requestToasts(page, "network")).toHaveCount(1)
    expect(await page.evaluate(() => window.lcStillHere)).toBe(true)
  })

  test("lc-request:failed can keep the toast away", async ({ page }) => {
    const details = await server(page, "/lc-test/details", (route) => route.fulfill(failure()))
    await withFixture(
      page,
      '<turbo-frame id="fixture-frame"></turbo-frame><a id="fixture-link" href="/lc-test/details" data-turbo-frame="fixture-frame">Load</a>',
    )
    await page.evaluate(() => {
      document.addEventListener("lc-request:failed", (event) => {
        const { kind, status, form } = event.detail
        window.lcFailure = { kind, status, form }
        event.preventDefault()
      })
    })
    await page.locator("#fixture-link").click()
    details.release()
    await page.waitForFunction(() => window.lcFailure)
    expect(await page.evaluate(() => window.lcFailure)).toEqual({
      kind: "server",
      status: 503,
      form: null,
    })
    await expect(page.locator("[data-lc-request-toast]")).toHaveCount(0)
  })

  test("Offline shows a toast; a failure meanwhile shows its Retry once back online", async ({
    page,
    context,
  }) => {
    const save = await server(page, "/lc-test/save", (route) => route.abort("failed"))
    await withFixture(
      page,
      '<form id="fixture-form" action="/lc-test/save" method="post"><button>Save</button></form>',
    )
    await context.setOffline(true)
    await expect(requestToasts(page, "offline")).toHaveCount(1)
    await page.locator("#fixture-form button").click()
    save.release()
    await expect(page.locator("#fixture-form")).not.toHaveAttribute("data-lc-pending")
    await expect(requestToasts(page, "offline")).toHaveCount(1)
    await expect(requestToasts(page, "network")).toHaveCount(0)

    await context.setOffline(false)
    await expect(requestToasts(page, "offline")).toHaveCount(0)
    await expect(requestToasts(page, "network")).toHaveCount(1)
  })

  test("A page without requests: true leaves failures to Turbo", async ({ page }) => {
    const details = await server(page, "/lc-test/details", (route) => route.fulfill(failure()))
    await visit(page, "components/badge")
    await page.evaluate(() => {
      document
        .querySelector("main")
        .insertAdjacentHTML(
          "beforeend",
          '<turbo-frame id="fixture-frame"><p>Old</p></turbo-frame><a id="fixture-link" href="/lc-test/details" data-turbo-frame="fixture-frame">Load</a>',
        )
    })
    await page.locator("#fixture-link").click()
    details.release()
    await expect(page.locator("#fixture-frame")).not.toContainText("Old")
  })

  test("A frame's or a form's request with no answer, once reported, leaves no unhandled rejection", async ({
    page,
  }) => {
    const errors = []
    page.on("pageerror", (error) => errors.push(error.message))
    const details = await server(page, "/lc-test/details", (route) => route.abort("failed"))
    const save = await server(page, "/lc-test/save", (route) => route.abort("failed"))
    await withFixture(
      page,
      `<turbo-frame id="fixture-frame"><p>Old details</p></turbo-frame><a id="fixture-link" href="/lc-test/details" data-turbo-frame="fixture-frame">Load</a>
      <form id="fixture-form" action="/lc-test/save" method="post"><button>Save</button></form>`,
    )
    await page.evaluate(() => {
      window.lcFailed = 0
      window.lcFetchErrors = new Map()
      document.addEventListener("turbo:fetch-request-error", ({ detail: { error, request } }) => {
        window.lcFetchErrors.set(error, request.url.pathname)
      })
      // After the kit's listener, which was added as the page started.
      window.lcRejections = []
      addEventListener("unhandledrejection", (event) => window.lcRejections.push(event))
      document.addEventListener("lc-request:failed", (event) => {
        window.lcFailed += 1
        // The app shows this one its own way.
        if (event.detail.form) event.preventDefault()
      })
    })
    await page.locator("#fixture-link").click()
    details.release()
    await expect(requestToasts(page, "network")).toHaveCount(1)
    await page.locator("#fixture-form button").click()
    save.release()
    // Turbo may propagate one fetch error through several promises. Count the distinct
    // errors, and check that the kit prevented every rejection, including repeats.
    await expect
      .poll(() =>
        page.evaluate(() => ({
          failures: window.lcFailed,
          reasons: [...new Set(window.lcRejections.map(({ reason }) => reason))]
            .map((reason) => [window.lcFetchErrors.get(reason), reason?.name])
            .sort(),
          unhandled: window.lcRejections
            .filter(({ defaultPrevented }) => !defaultPrevented)
            .map(({ reason }) => reason?.name),
        })),
      )
      .toEqual({
        failures: 2,
        reasons: [
          ["/lc-test/details", "TypeError"],
          ["/lc-test/save", "TypeError"],
        ],
        unhandled: [],
      })
    expect(errors).toEqual([])
  })

  test("Without requests: true, a frame's request with no answer is Turbo's to report", async ({
    page,
  }) => {
    const errors = []
    page.on("pageerror", (error) => errors.push(error.message))
    const details = await server(page, "/lc-test/details", (route) => route.abort("failed"))
    await visit(page, "components/badge")
    await page.evaluate(() => {
      document.querySelector("main").insertAdjacentHTML(
        "beforeend",
        // Isolate the frame request from Turbo's hover prefetch.
        '<turbo-frame id="fixture-frame"><p>Old</p></turbo-frame><a id="fixture-link" href="/lc-test/details" data-turbo-frame="fixture-frame" data-turbo-prefetch="false">Load</a>',
      )
    })
    await page.locator("#fixture-link").click()
    details.release()
    await expect.poll(() => errors.length).toBe(1)
  })

  test("A form that left the page while it was sent: its 503 keeps the frame, with no Retry", async ({
    page,
  }) => {
    const save = await server(page, "/lc-test/save", (route) => route.fulfill(failure()))
    await withFixture(
      page,
      '<turbo-frame id="fixture-frame"><form id="fixture-form" action="/lc-test/save" method="post"><button>Grade</button></form></turbo-frame>',
    )
    await page.locator("#fixture-form button").click()
    await expect.poll(() => save.count()).toBe(1)
    // The next card takes its place before the answer comes.
    await page.locator("#fixture-frame").evaluate((frame) => {
      frame.innerHTML = "<p>Next card</p>"
    })
    save.release()
    const toast = requestToasts(page, "server")
    await expect(toast).toHaveCount(1)
    await expect(toast.getByRole("button", { name: "Retry" })).toBeHidden()
    await expect(page.locator("#fixture-frame")).toContainText("Next card")
  })

  test("A page form that left while it was sent: its 503 keeps the page", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) => route.fulfill(failure()))
    await withFixture(
      page,
      '<p id="fixture-note">Still here</p><form id="fixture-form" action="/lc-test/save" method="post"><button>Grade</button></form>',
    )
    const url = page.url()
    await page.locator("#fixture-form button").click()
    await expect.poll(() => save.count()).toBe(1)
    await page.locator("#fixture-form").evaluate((form) => form.remove())
    save.release()
    await expect(requestToasts(page, "server")).toHaveCount(1)
    await expect(page.locator("#fixture-note")).toBeVisible()
    expect(page.url()).toBe(url)
  })

  test("Retry shows again for a failure whose form is still there", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) => route.fulfill(failure()))
    await withFixture(
      page,
      '<form id="fixture-gone" action="/lc-test/save" method="post"><button>Gone</button></form><form id="fixture-form" action="/lc-test/save" method="post"><button>Save</button></form>',
    )
    await page.locator("#fixture-gone button").click()
    await expect.poll(() => save.count()).toBe(1)
    await page.locator("#fixture-gone").evaluate((form) => form.remove())
    save.release()
    const toast = requestToasts(page, "server")
    await expect(toast.getByRole("button", { name: "Retry" })).toBeHidden()
    await page.locator("#fixture-form button").click()
    save.release()
    await expect(toast.getByRole("button", { name: "Retry" })).toBeVisible()
  })

  test("A toast whose form leaves the page afterwards goes with it", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) => route.fulfill(failure()))
    await withFixture(
      page,
      '<p id="fixture-note">Still here</p><turbo-frame id="fixture-frame"><form id="fixture-form" action="/lc-test/save" method="post"><button>Grade</button></form></turbo-frame>',
    )
    await page.locator("#fixture-form button").click()
    save.release()
    const toast = requestToasts(page, "server")
    await expect(toast.getByRole("button", { name: "Retry" })).toBeVisible()
    // Anything else on the page may change.
    await page.locator("#fixture-note").evaluate((note) => note.append(" and well"))
    await expect(page.locator("#fixture-note")).toHaveText("Still here and well")
    await expect(toast).toHaveCount(1)

    // The next card takes the form's place.
    await page.locator("#fixture-frame").evaluate((frame) => {
      frame.innerHTML = "<p>Next card</p>"
    })
    await expect(toast).toHaveCount(0)
    await expect(page.locator('[data-lc-request-toast="server"]')).toHaveCount(0)
  })

  test("lc-request:failed names the form that failed, even once it has left", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) => route.fulfill(failure()))
    await withFixture(
      page,
      '<form id="fixture-form" action="/lc-test/save" method="post"><button>Save</button></form><form id="fixture-gone" action="/lc-test/save" method="post"><button>Gone</button></form>',
    )
    await page.evaluate(() => {
      window.lcFailed = []
      document.addEventListener("lc-request:failed", ({ target, detail }) =>
        window.lcFailed.push([target === document, detail.form?.id ?? null]),
      )
    })
    await page.locator("#fixture-form button").click()
    save.release()
    await page.waitForFunction(() => window.lcFailed.length === 1)
    await page.locator("#fixture-gone button").click()
    await expect.poll(() => save.count()).toBe(2)
    await page.locator("#fixture-gone").evaluate((form) => form.remove())
    save.release()
    await page.waitForFunction(() => window.lcFailed.length === 2)
    expect(await page.evaluate(() => window.lcFailed)).toEqual([
      [false, "fixture-form"],
      [true, "fixture-gone"],
    ])
  })

  test("A frame's load answered without the frame becomes a visit to that page", async ({
    page,
  }) => {
    const elsewhere = await server(page, "/lc-test/elsewhere", (route) =>
      route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<!DOCTYPE html><html><head><title>Elsewhere</title></head><body><p>Signed out</p></body></html>",
      }),
    )
    await withFixture(
      page,
      '<turbo-frame id="fixture-frame"><p>Old</p></turbo-frame><a id="fixture-link" href="/lc-test/elsewhere" data-turbo-frame="fixture-frame">Load</a>',
    )
    for (let n = 0; n < 4; n++) elsewhere.release()
    await page.locator("#fixture-link").click()
    await page.waitForFunction(() => document.title === "Elsewhere")
    await expect(page.getByText("Signed out")).toBeVisible()
    expect(new URL(page.url()).pathname).toBe("/lc-test/elsewhere")
  })

  test("A form in a frame redirected to a page without the frame visits it", async ({ page }) => {
    // The docs server redirects /components/badge/ to /components/badge, a page without the frame,
    // as an app redirects to its sign-in page.
    await withFixture(
      page,
      '<turbo-frame id="fixture-frame"><form action="/components/badge/" method="post"><button>Save</button></form></turbo-frame>',
    )
    await page.locator("#fixture-frame button").click()
    await page.waitForFunction(() => document.title.startsWith("Badge"))
    expect(new URL(page.url()).pathname).toBe("/components/badge")
    await expect(requestToasts(page, "server")).toHaveCount(0)
  })

  test("A frame's load that finds a 404 page loads that page", async ({ page }) => {
    const missing = await server(page, "/lc-test/missing", (route) =>
      route.fulfill({
        status: 404,
        contentType: "text/html",
        body: "<!DOCTYPE html><html><head><title>Not found</title></head><body><p>No such group</p></body></html>",
      }),
    )
    await withFixture(
      page,
      '<turbo-frame id="fixture-frame"><p>Old</p></turbo-frame><a id="fixture-link" href="/lc-test/missing" data-turbo-frame="fixture-frame">Load</a>',
    )
    for (let n = 0; n < 4; n++) missing.release()
    await page.locator("#fixture-link").click()
    await page.waitForFunction(() => document.title === "Not found")
    expect(new URL(page.url()).pathname).toBe("/lc-test/missing")
  })

  test("A frame-missing visit dispatches lc-request:failed (page) first, and preventDefault keeps the visit", async ({
    page,
  }) => {
    const elsewhere = await server(page, "/lc-test/signin", (route) =>
      route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<!DOCTYPE html><html><head><title>Sign in</title></head><body><p>Sign in</p></body></html>",
      }),
    )
    await withFixture(
      page,
      '<turbo-frame id="fixture-frame"><p>Old</p></turbo-frame><a id="fixture-link" href="/lc-test/signin" data-turbo-frame="fixture-frame">Load</a>',
    )
    await page.evaluate(() => {
      window.pages = []
      document.addEventListener("lc-request:failed", (event) => {
        if (event.detail.kind !== "page") return
        window.pages.push({ id: event.target.id, ...event.detail })
        if (window.keepPage) event.preventDefault()
      })
    })
    for (let n = 0; n < 8; n++) elsewhere.release()

    await page.evaluate(() => {
      window.keepPage = true
    })
    await page.locator("#fixture-link").click()
    await expect.poll(() => page.evaluate(() => window.pages.length)).toBe(1)
    expect(await page.evaluate(() => window.pages[0])).toMatchObject({
      id: "fixture-frame",
      kind: "page",
      status: 200,
      retry: null,
      form: null,
    })
    expect(new URL(page.url()).pathname).not.toBe("/lc-test/signin")
    await expect(requestToasts(page, "server")).toHaveCount(0)

    await page.evaluate(() => {
      window.keepPage = false
    })
    await page.locator("#fixture-link").click()
    await page.waitForFunction(() => document.title === "Sign in")
    expect(new URL(page.url()).pathname).toBe("/lc-test/signin")
  })

  test("A form's answer without its frame keeps the frame and says so", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) =>
      route.fulfill({ status: 400, contentType: "text/html", body: "<p>No frame here</p>" }),
    )
    await withFixture(
      page,
      '<turbo-frame id="fixture-frame"><form action="/lc-test/save" method="post"><input name="note" aria-label="Note"><button>Save</button></form></turbo-frame>',
    )
    await page.getByLabel("Note").fill("Kept")
    await page.locator("#fixture-frame button").click()
    save.release()
    await expect(requestToasts(page, "server")).toHaveCount(1)
    await expect(page.getByLabel("Note")).toHaveValue("Kept")
  })

  test("A 429 with no page says to wait, without Retry", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) =>
      route.fulfill({ status: 429, contentType: "text/html", body: "" }),
    )
    await withFixture(
      page,
      '<form id="fixture-form" action="/lc-test/save" method="post"><input name="note" aria-label="Note"><button>Save</button></form>',
    )
    await page.getByLabel("Note").fill("Kept")
    await page.locator("#fixture-form button").click()
    save.release()
    const toast = requestToasts(page, "throttled")
    await expect(toast).toHaveCount(1)
    await expect(toast).toContainText("Too many attempts")
    await expect(toast.getByRole("button", { name: "Retry" })).toHaveCount(0)
    await expect(page.getByLabel("Note")).toHaveValue("Kept")
  })

  test("A frame's 429 with no page says to wait", async ({ page }) => {
    const details = await server(page, "/lc-test/details", (route) =>
      route.fulfill({ status: 429, contentType: "text/html", body: "" }),
    )
    await withFixture(
      page,
      '<turbo-frame id="fixture-frame"><p>Old details</p></turbo-frame><a id="fixture-link" href="/lc-test/details" data-turbo-frame="fixture-frame">Load</a>',
    )
    await page.locator("#fixture-link").click()
    details.release()
    await expect(requestToasts(page, "throttled")).toHaveCount(1)
    await expect(page.locator("#fixture-frame")).toContainText("Old details")
  })

  test("A 429 the app answers with a page of its own is Turbo's to render", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) =>
      route.fulfill({
        status: 429,
        contentType: "text/html",
        body: '<!DOCTYPE html><html><head><title>Slow down</title></head><body><turbo-frame id="fixture-frame"><p>Wait a minute before you send another</p></turbo-frame></body></html>',
      }),
    )
    await withFixture(
      page,
      '<turbo-frame id="fixture-frame"><form action="/lc-test/save" method="post"><button>Send</button></form></turbo-frame>',
    )
    await page.locator("#fixture-frame button").click()
    save.release()
    await expect(page.locator("#fixture-frame")).toContainText("Wait a minute")
    await expect(requestToasts(page, "throttled")).toHaveCount(0)
  })

  test("A stream update of the region keeps its request toasts", async ({ page }) => {
    const details = await server(page, "/lc-test/details", (route) => route.fulfill(failure()))
    await withFixture(
      page,
      '<turbo-frame id="fixture-frame"><p>Old</p></turbo-frame><a id="fixture-link" href="/lc-test/details" data-turbo-frame="fixture-frame">Load</a>',
    )
    const id = await region(page).getAttribute("id")
    await page.evaluate((id) => {
      window.Turbo.renderStreamMessage(
        `<turbo-stream action="update" target="${id}"><template><p id="fixture-toast">Saved.</p></template></turbo-stream>`,
      )
    }, id)
    await expect(page.locator(`#${id} > #fixture-toast`)).toBeAttached()
    await page.locator("#fixture-link").click()
    details.release()
    await expect(requestToasts(page, "server")).toHaveCount(1)
    await expect(page.locator(`#${id} > template[data-lc-request-toasts]`)).toHaveCount(1)
  })

  test("reportRequestFailure shows an app's own failure as the kit's", async ({ page }) => {
    await withFixture(page, '<p id="fixture-note">Mine</p>')
    const result = await page.evaluate(async () => {
      const { reportRequestFailure } = await import("lostcoords/ui/helpers/requests")
      const note = document.getElementById("fixture-note")
      let heard = null
      note.addEventListener("lc-request:failed", (event) => {
        heard = { kind: event.detail.kind, status: event.detail.status }
      })
      window.lcRetried = 0
      const shown = reportRequestFailure(note, {
        kind: "server",
        status: 502,
        url: "/notes",
        retry: () => window.lcRetried++,
      })
      return { shown, heard }
    })
    expect(result).toEqual({ shown: true, heard: { kind: "server", status: 502 } })
    await requestToasts(page, "server").getByRole("button", { name: "Retry" }).click()
    expect(await page.evaluate(() => window.lcRetried)).toBe(1)
  })

  test("Retry sends a form under the key it was sent with; a new submit gets a new one", async ({
    page,
  }) => {
    const save = await server(page, "/lc-test/save", (route, n) =>
      n === 0 ? route.abort("failed") : route.fulfill(stream()),
    )
    await withFixture(
      page,
      '<form id="fixture-form" action="/lc-test/save" method="post"><input name="amount" aria-label="Amount"><button>Save</button></form>',
    )
    const key = (n) => save.header(n, "Idempotency-Key")
    await page.getByLabel("Amount").fill("12")
    await page.locator("#fixture-form button").click()
    save.release()
    await requestToasts(page, "network").getByRole("button", { name: "Retry" }).click()
    await expect.poll(() => save.count()).toBe(2)
    save.release()
    await expect(page.locator("#fixture-form")).not.toHaveAttribute("data-lc-pending")

    // The same expense, added again on purpose once the first was saved, is a new write.
    await page.locator("#fixture-form button").click()
    await expect.poll(() => save.count()).toBe(3)
    save.release()

    expect(await key(0)).toMatch(
      /^"[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}"$/,
    )
    expect(await key(1)).toBe(await key(0))
    expect(await key(2)).not.toBe(await key(1))
  })

  test("After no answer, Save pressed again keeps the key, and a changed form gets a new one", async ({
    page,
  }) => {
    const save = await server(page, "/lc-test/save", (route, n) =>
      n < 2 ? route.abort("failed") : route.fulfill(stream()),
    )
    await withFixture(
      page,
      '<form id="fixture-form" action="/lc-test/save" method="post"><input name="amount" aria-label="Amount"><button>Save</button></form>',
    )
    const key = (n) => save.header(n, "Idempotency-Key")
    const form = page.locator("#fixture-form")
    await page.getByLabel("Amount").fill("12")
    await form.locator("button").click()
    save.release()
    await expect(form).not.toHaveAttribute("data-lc-pending")
    await form.locator("button").click()
    save.release()
    await expect.poll(() => save.count()).toBe(2)
    await expect(form).not.toHaveAttribute("data-lc-pending")
    await page.getByLabel("Amount").fill("13")
    await form.locator("button").click()
    await expect.poll(() => save.count()).toBe(3)
    save.release()

    expect(await key(1)).toBe(await key(0))
    expect(await key(2)).not.toBe(await key(1))
  })

  test("A GET form, and a form with data-lc-idempotency=false, send no key", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) => route.fulfill(stream()))
    const search = await server(page, "/lc-test/search*", (route) => route.fulfill(stream()))
    await withFixture(
      page,
      '<form id="fixture-form" action="/lc-test/save" method="post" data-lc-idempotency="false"><button>Save</button></form><form id="fixture-search" action="/lc-test/search" data-turbo-stream><button>Search</button></form>',
    )
    save.release()
    search.release()
    await page.locator("#fixture-form button").click()
    await page.locator("#fixture-search button").click()
    await expect.poll(() => save.count()).toBe(1)
    await expect.poll(() => search.count()).toBe(1)
    expect(await save.header(0, "Idempotency-Key")).toBeUndefined()
    expect(await search.header(0, "Idempotency-Key")).toBeUndefined()
  })

  test("The docs example reports a frame's 503", async ({ page }) => {
    await visit(page, "components/toast")
    const example = page.locator('[data-controller~="request-demo"]')
    await example.getByRole("link", { name: "Load details" }).click()
    await expect(requestToasts(page, "server")).toHaveCount(1)
    await expect(region(page)).toBeVisible()
  })
})

test.describe("Autosubmit", () => {
  const form = `<form id="fixture-form" action="/lc-test/save" method="post" data-lc-autosubmit data-lc-autosubmit-delay="500">
      <input name="name" aria-label="Name" value="Atlas">
      <input type="checkbox" name="public" value="1" aria-label="Public">
    </form>`

  test("Typing sends once, after the last key", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) => route.fulfill(stream()))
    await withFixture(page, form)
    await page.getByLabel("Name").evaluate((field) => {
      field.value = ""
    })
    await page.getByLabel("Name").pressSequentially("Atlas redesign")
    await expect.poll(() => save.count()).toBe(1)
    expect(save.body(0)).toContain("name=Atlas+redesign")
    save.release()
    await expect(page.locator("#fixture-form")).not.toHaveAttribute("data-lc-pending")
    // Leaving the field sends nothing new.
    await page.getByLabel("Name").blur()
    await expect(page.locator("#fixture-form")).not.toHaveAttribute("aria-busy")
    expect(save.count()).toBe(1)
  })

  test("A change while a save is in flight waits for it, then goes", async ({ page }) => {
    const save = await server(page, "/lc-test/save", (route) => route.fulfill(stream()))
    await withFixture(page, form)
    await page.getByLabel("Public").check()
    await expect.poll(() => save.count()).toBe(1)
    await page.getByLabel("Name").fill("Atlas 2")
    await expect(page.locator("#fixture-form")).toHaveAttribute("data-lc-pending", "")
    // The second save waits for the first answer.
    await page.getByLabel("Name").blur()
    expect(save.count()).toBe(1)
    save.release()
    await expect.poll(() => save.count()).toBe(2)
    expect(save.body(1)).toContain("name=Atlas+2")
    expect(save.body(1)).toContain("public=1")
    save.release()
  })

  test("A morph keeps the focused field's value and the field changed since the save", async ({
    page,
  }) => {
    // The answer morphs the form back to what the server had when the save started.
    const save = await server(page, "/lc-test/save", (route) =>
      route.fulfill(
        stream(
          `<turbo-stream action="replace" method="morph" target="fixture-form"><template>${form}</template></turbo-stream>`,
        ),
      ),
    )
    await withFixture(page, form)
    const name = page.getByLabel("Name")
    await name.fill("Atlas 2")
    await expect.poll(() => save.count()).toBe(1)
    await name.pressSequentially(" and more")
    save.release()
    await expect(page.locator("#fixture-form")).not.toHaveAttribute("data-lc-pending")
    await expect(name).toHaveValue("Atlas 2 and more")
    await expect(name).toBeFocused()
    save.release()
  })
})

test.describe("Optimistic", () => {
  const form = (answer) =>
    `<p id="fixture-note">Notes</p>
    <form id="fixture-form" action="/lc-test/${answer}" method="post" data-lc-autosubmit data-lc-optimistic='{"#fixture-note": {"data-archived": ""}, ":scope button": {"aria-pressed": "true"}}'>
      <input type="checkbox" name="public" aria-label="Public">
      <button aria-pressed="false">Archive</button>
    </form>`

  test("Sets the attributes as it submits, and keeps them through a morph", async ({ page }) => {
    const save = await server(page, "/lc-test/ok", (route) => route.fulfill(stream()))
    await withFixture(page, form("ok"))
    const note = page.locator("#fixture-note")
    await page.getByRole("button", { name: "Archive" }).click()
    await expect(note).toHaveAttribute("data-archived", "")
    await expect(page.getByRole("button", { name: "Archive" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
    await page.evaluate(() => {
      const note = document.getElementById("fixture-note")
      const server = note.cloneNode(true)
      server.removeAttribute("data-archived")
      window.Turbo.morphElements(note, server)
    })
    await expect(note).toHaveAttribute("data-archived", "")
    save.release()
    await expect(page.locator("#fixture-form")).not.toHaveAttribute("data-lc-pending")
    await expect(note).toHaveAttribute("data-archived", "")
  })

  test("Refuses a second submit while the first runs", async ({ page }) => {
    const save = await server(page, "/lc-test/ok", (route) => route.fulfill(stream()))
    await withFixture(page, form("ok"))
    await page.getByRole("button", { name: "Archive" }).click()
    await expect.poll(() => save.count()).toBe(1)
    await page.evaluate(() => document.getElementById("fixture-form").requestSubmit())
    save.release()
    await expect(page.locator("#fixture-form")).not.toHaveAttribute("data-lc-pending")
    expect(save.count()).toBe(1)
  })

  test("A 5xx puts everything back, with the server toast", async ({ page }) => {
    const save = await server(page, "/lc-test/down", (route) => route.fulfill(failure()))
    await withFixture(page, form("down"))
    await page.evaluate(() => {
      document.addEventListener("lc-optimistic:reverted", (event) => {
        window.lcReverted = event.detail.status
      })
    })
    await page.getByLabel("Public").check()
    await expect(page.locator("#fixture-note")).toHaveAttribute("data-archived", "")
    save.release()
    await expect(page.locator("#fixture-note")).not.toHaveAttribute("data-archived")
    await expect(page.getByRole("button", { name: "Archive" })).toHaveAttribute(
      "aria-pressed",
      "false",
    )
    await expect(page.getByLabel("Public")).not.toBeChecked()
    await expect(requestToasts(page, "server")).toHaveCount(1)
    await expect(requestToasts(page, "reverted")).toHaveCount(0)
    expect(await page.evaluate(() => window.lcReverted)).toBe(503)
  })

  test("After a failure, the same choice made again is sent", async ({ page }) => {
    const save = await server(page, "/lc-test/flaky", (route, n) =>
      route.fulfill(n === 0 ? failure() : stream()),
    )
    await withFixture(page, form("flaky"))
    const box = page.getByLabel("Public")
    await box.check()
    save.release()
    await expect(box).not.toBeChecked()
    await expect(page.locator("#fixture-form")).not.toHaveAttribute("data-lc-pending")

    await box.check()
    await expect.poll(() => save.count()).toBe(2)
    expect(save.body(1)).toBe("public=on")
    save.release()
    await expect(page.locator("#fixture-form")).not.toHaveAttribute("data-lc-pending")
    await expect(box).toBeChecked()
  })

  test("Retry sends the change that failed, under its key, and shows it again", async ({
    page,
  }) => {
    const save = await server(page, "/lc-test/flaky", (route, n) =>
      route.fulfill(n === 0 ? failure() : stream()),
    )
    await withFixture(page, form("flaky"))
    const box = page.getByLabel("Public")
    const note = page.locator("#fixture-note")
    await box.check()
    save.release()
    await expect(box).not.toBeChecked()
    await expect(note).not.toHaveAttribute("data-archived")

    await requestToasts(page, "server").getByRole("button", { name: "Retry" }).click()
    await expect.poll(() => save.count()).toBe(2)
    expect(save.body(1)).toBe(save.body(0))
    expect(await save.header(1, "Idempotency-Key")).toBe(await save.header(0, "Idempotency-Key"))
    await expect(box).toBeChecked()
    await expect(note).toHaveAttribute("data-archived", "")
    save.release()
    await expect(page.locator("#fixture-form")).not.toHaveAttribute("data-lc-pending")
    await expect(box).toBeChecked()
    await expect(note).toHaveAttribute("data-archived", "")
  })

  test("A text, number or range field goes back to what was last saved", async ({ page }) => {
    const save = await server(page, "/lc-test/typed", (route, n) =>
      route.fulfill(
        n === 0 ? stream() : { status: 422, contentType: "text/vnd.turbo-stream.html", body: "" },
      ),
    )
    await withFixture(
      page,
      `<form id="fixture-form" action="/lc-test/typed" method="post" data-lc-optimistic="{}">
        <input name="title" aria-label="Title" value="Atlas">
        <input type="number" name="pages" aria-label="Pages" value="12">
        <input type="range" name="volume" aria-label="Volume" value="3" min="0" max="10">
        <textarea name="notes" aria-label="Notes">Old</textarea>
        <button>Save</button>
      </form>`,
    )
    const form = page.locator("#fixture-form")
    await page.getByLabel("Pages").fill("14")
    await form.getByRole("button", { name: "Save" }).click()
    save.release()
    await expect(form).not.toHaveAttribute("data-lc-pending")

    await page.getByLabel("Pages").fill("15")
    await page.getByLabel("Title").fill("Atlas 2")
    await page.getByLabel("Volume").fill("7")
    await page.getByLabel("Notes").fill("New")
    await form.getByRole("button", { name: "Save" }).click()
    await expect.poll(() => save.count()).toBe(2)
    // Typed into while the request runs: the last change wins.
    await page.getByLabel("Title").fill("Atlas 3")
    save.release()
    await expect(requestToasts(page, "reverted")).toContainText("wasn't saved")
    await expect(page.getByLabel("Pages")).toHaveValue("14")
    await expect(page.getByLabel("Volume")).toHaveValue("3")
    await expect(page.getByLabel("Title")).toHaveValue("Atlas 3")
    await expect(page.getByLabel("Notes")).toHaveValue("New")
  })

  test("A refused change (422) is put back and announced", async ({ page }) => {
    const save = await server(page, "/lc-test/refused", (route) =>
      route.fulfill({ status: 422, contentType: "text/vnd.turbo-stream.html", body: "" }),
    )
    await withFixture(page, form("refused"))
    await page.getByRole("button", { name: "Archive" }).click()
    save.release()
    await expect(page.locator("#fixture-note")).not.toHaveAttribute("data-archived")
    await expect(requestToasts(page, "reverted")).toContainText("wasn't saved")
  })
})

test.describe("A dialog delivered into a Turbo frame", () => {
  const link = (page) => page.getByRole("link", { name: "Project settings", exact: true })
  const dialog = (page) => page.locator("dialog#project-settings")

  test("opens as it arrives and leaves the frame when closed", async ({ page }) => {
    await visit(page, "components/dialog")
    await link(page).click()
    await expect(dialog(page)).toBeVisible()
    expect(await dialog(page).evaluate((dialog) => dialog.matches(":modal"))).toBe(true)
    await page.keyboard.press("Escape")
    await expect(dialog(page)).toHaveCount(0)
    await expect(page.locator("turbo-frame#project-dialog")).not.toHaveAttribute("src")

    await link(page).click()
    await expect(dialog(page)).toBeVisible()
    await dialog(page).getByRole("button", { name: "Cancel" }).click()
    await expect(dialog(page)).toHaveCount(0)
  })

  test("stays open and modal through a morph", async ({ page }) => {
    await visit(page, "components/dialog")
    await link(page).click()
    await expect(dialog(page)).toBeVisible()
    await page.evaluate(() => {
      const dialog = document.getElementById("project-settings")
      const server = dialog.cloneNode(true)
      server.removeAttribute("open")
      server.setAttribute("data-lc-sheet-open", "true")
      window.Turbo.morphElements(dialog, server)
    })
    expect(await dialog(page).evaluate((dialog) => dialog.matches(":modal"))).toBe(true)
    await expect(dialog(page)).not.toHaveAttribute("data-lc-sheet-open")
  })

  test("comes back from Back closed, and doesn't open itself again", async ({ page }) => {
    await visit(page, "components/dialog")
    await link(page).click()
    await expect(dialog(page)).toBeVisible()
    await page.evaluate(() => window.Turbo.visit("/components/badge"))
    await page.waitForFunction(() => document.title.startsWith("Badge"))
    await page.goBack()
    await page.waitForFunction(() => document.title.startsWith("Dialog"))
    await ready(page)
    await settled(page)
    await expect(page.locator("dialog[open]")).toHaveCount(0)
  })

  test("opens on a visit to its page", async ({ page }) => {
    await visit(page, "examples/project")
    await expect(dialog(page)).toBeVisible()
    await expect(dialog(page).getByLabel("Project name")).toHaveValue("Atlas redesign")
  })
})
