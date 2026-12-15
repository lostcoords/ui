import { test as base, expect } from "@playwright/test"
import { assertStableLayout } from "../../lib/lostcoords/ui/test/testing.mjs"
import { assertWork } from "../../lib/lostcoords/ui/test/work_budget.mjs"

const test = base.extend({
  host: ["turbo", { option: true }],
  site: ["", { option: true }],
})

const frameTag = (host) => (host === "turbo" ? "turbo-frame" : "div")
const answer = (host, description) => {
  const tag = frameTag(host)
  return `<${tag} id="editor-body">
    <label>Amount <input name="amount" value="${description}"></label>
    <div style="block-size: 32rem"></div>
  </${tag}>`
}

async function fixture(page, site, host, { ready = true } = {}) {
  await page.goto(`${site}/switch.html`)
  const tag = frameTag(host)
  await page.evaluate((tag) => {
    document.body.insertAdjacentHTML(
      "beforeend",
      `<a id="edit" href="/editor" data-lc-remote-dialog="editor">Edit expense</a>
      <a id="edit-other" href="/other-editor" data-lc-remote-dialog="editor">Edit another expense</a>
      <dialog id="editor" aria-labelledby="editor-title" class="lc-sheet lc-dialog"
        data-controller="lc-sheet" data-lc-sheet-detents="fit">
        <div data-slot="dialog-content">
          <header data-slot="dialog-header"><div><h2 id="editor-title">Expense</h2><p>Summary</p></div>
            <button type="button" data-lc-dialog-close>Close</button>
          </header>
          <div data-slot="dialog-body">
            <${tag} id="editor-body" data-lc-modal-frame data-lc-remote-dialog-body
              data-lc-loading="Loading…" data-lc-load-error="This couldn't load." data-lc-retry="Try Again">
              <p>Preparing editor</p><div style="block-size: 32rem"></div>
            </${tag}>
          </div>
        </div>
      </dialog>`,
    )
  }, tag)
  await page.waitForFunction(() =>
    window.Stimulus?.getControllerForElementAndIdentifier(
      document.getElementById("editor"),
      "lc-sheet",
    ),
  )
  if (ready) await page.evaluate(() => import("lostcoords/ui").then((ui) => ui.started()))
}

async function hold(page, url, body, options = {}) {
  const arrived = Promise.withResolvers()
  const released = Promise.withResolvers()
  await page.route(url, async (route) => {
    arrived.resolve(route.request())
    await released.promise
    await route.fulfill({ contentType: "text/html", body, ...options })
  })
  return { requested: arrived.promise, release: released.resolve }
}

for (const phone of [false, true]) {
  test(`a held response fills the same open ${phone ? "sheet" : "dialog"} and preserves its header, focus and scroll ${phone ? "@LCUI-161-sheet" : "@LCUI-161-shell"}`, async ({
    page,
    host,
    site,
  }) => {
    if (phone) await page.setViewportSize({ width: 390, height: 844 })
    const held = await hold(page, "**/editor", answer(host, "12"), {
      headers: { "Server-Timing": "app;dur=7" },
    })
    await fixture(page, site, host)
    const opener = page.getByRole("link", { name: "Edit expense", exact: true })
    const dialog = page.getByRole("dialog", { name: "Expense" })
    const body = page.locator("#editor-body")
    const close = dialog.getByRole("button", { name: "Close" })
    const header = dialog.locator("[data-slot=dialog-header]")
    try {
      await opener.focus()
      await opener.press("Enter")
      await expect(dialog).toBeVisible({ timeout: 3000 })
      const request = await held.requested
      expect(request.headers()[host === "turbo" ? "turbo-frame" : "hx-target"]).toBe("editor-body")
      await expect(dialog).toContainText("Preparing editor")
      await expect(dialog.getByRole("status")).toHaveText("Loading…")
      await expect(dialog.getByRole("textbox", { name: "Amount" })).toHaveCount(0)
      const sheetColor = phone
        ? await header.evaluate((node) => getComputedStyle(node).backgroundColor)
        : null
      if (sheetColor)
        await expect(dialog).toHaveCSS("background-color", sheetColor, { timeout: 2000 })
      await dialog.evaluate(async (element) => {
        await Promise.allSettled(element.getAnimations().map((animation) => animation.finished))
        window.openedEditor = element
        window.openedHeader = element.querySelector("[data-slot=dialog-header]")
        element.addEventListener(
          "lc-remote-dialog:load",
          (event) => {
            window.editorLoad = event.detail
          },
          { once: true },
        )
      })
      await close.focus()
      await body.evaluate((element) => {
        element.scrollTop = 25
      })
      expect(await body.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
      await assertStableLayout(page, held.release, {
        elements: ["#editor [data-slot=dialog-header]", "#editor [data-lc-dialog-close]"],
        scroll: "#editor-body",
        settle: () => expect(dialog.getByRole("textbox", { name: "Amount" })).toHaveValue("12"),
      })
      await expect(dialog.getByRole("status")).toHaveCount(0)
      if (sheetColor) await expect(dialog).toHaveCSS("background-color", sheetColor)
      await expect(close).toBeFocused()
      expect(
        await dialog.evaluate(
          (element) =>
            window.openedEditor === element &&
            window.openedHeader === element.querySelector("[data-slot=dialog-header]"),
        ),
      ).toBe(true)
      expect(await page.evaluate(() => window.editorLoad)).toMatchObject({
        bytes: Buffer.byteLength(answer(host, "12")),
        serverTiming: "app;dur=7",
        duration: expect.any(Number),
      })
      await close.click()
      await expect(dialog).toBeHidden()
      await expect(opener).toBeFocused()
    } finally {
      held.release()
    }
  })
}

test("dismissal keeps the old answer out of a reopened dialog @LCUI-161-stale-response", async ({
  page,
  host,
  site,
}) => {
  const old = await hold(page, "**/editor", answer(host, "obsolete"))
  const next = await hold(page, "**/other-editor", answer(host, "25"))
  await fixture(page, site, host)
  // Deliver the old answer even after dismissal to exercise the generation check independently of abort.
  await page.evaluate(() => {
    const fetch = window.fetch
    window.fetch = async (url, options) => {
      if (new URL(url, location.href).pathname !== "/editor") return fetch(url, options)
      options.signal.addEventListener(
        "abort",
        () => {
          window.oldEditorAborted = true
        },
        { once: true },
      )
      const response = await fetch(url, { ...options, signal: undefined })
      const read = response.text.bind(response)
      response.text = async () => {
        const html = await read()
        window.oldAnswerRead = true
        return html
      }
      return response
    }
    window.loadedEditors = []
    document.addEventListener("lc-remote-dialog:load", ({ detail }) => {
      window.loadedEditors.push(new URL(detail.url).pathname)
    })
  })
  const dialog = page.getByRole("dialog", { name: "Expense" })
  const first = page.getByRole("link", { name: "Edit expense", exact: true })
  try {
    await first.click()
    await old.requested
    await dialog.getByRole("button", { name: "Close" }).click()
    await expect(dialog).toBeHidden()
    await expect(first).toBeFocused()
    expect(await page.evaluate(() => window.oldEditorAborted)).toBe(true)

    await page.getByRole("link", { name: "Edit another expense" }).click()
    await next.requested
    old.release()
    await page.waitForFunction(() => window.oldAnswerRead)
    await expect(dialog).toContainText("Preparing editor")
    await expect(dialog.getByRole("textbox")).toHaveCount(0)
    next.release()
    await expect(dialog.getByRole("textbox", { name: "Amount" })).toHaveValue("25")
    expect(await page.evaluate(() => window.loadedEditors)).toEqual(["/other-editor"])
  } finally {
    old.release()
    next.release()
  }
})

test("a recoverable failure offers Retry in the same dialog @LCUI-161-retry", async ({
  page,
  host,
  site,
}) => {
  let attempts = 0
  await page.route("**/editor", (route) => {
    attempts += 1
    return route.fulfill({
      status: attempts === 1 ? 503 : 200,
      contentType: "text/html",
      body: answer(host, attempts === 1 ? "server error" : "18"),
    })
  })
  await fixture(page, site, host)
  await page.getByRole("link", { name: "Edit expense", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Expense" })
  await expect(dialog.getByRole("alert")).toHaveText("This couldn't load.")
  await expect(dialog.getByRole("textbox")).toHaveCount(0)
  await dialog.evaluate((element) => {
    window.failedEditor = element
  })
  await dialog.getByRole("button", { name: "Try Again" }).press("Enter")
  await expect(dialog.getByRole("textbox", { name: "Amount" })).toHaveValue("18")
  await expect(dialog.getByRole("alert")).toHaveCount(0)
  expect(await dialog.evaluate((element) => window.failedEditor === element)).toBe(true)
  expect(attempts).toBe(2)
})

test("modified links keep their navigation and an unrelated response stays outside the shell", async ({
  page,
  host,
  site,
}) => {
  await page.route("**/editor", (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>Direct visit</h1>" }),
  )
  await fixture(page, site, host)
  const opener = page.getByRole("link", { name: "Edit expense", exact: true })
  const dialog = page.getByRole("dialog", { name: "Expense" })
  const enhanced = await opener.evaluate((link) => {
    let handled = true
    window.addEventListener(
      "click",
      (event) => {
        handled = event.defaultPrevented
        event.preventDefault()
      },
      { once: true },
    )
    link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, metaKey: true }))
    return handled
  })
  expect(enhanced).toBe(false)
  await expect(dialog).toBeHidden()

  if (host === "turbo") {
    await opener.evaluate((link) => {
      window.addEventListener("turbo:before-prefetch", (event) => {
        if (event.target === link) window.remotePrefetchDeclined = event.defaultPrevented
      })
    })
    await opener.hover()
    await expect.poll(() => page.evaluate(() => window.remotePrefetchDeclined)).toBe(true)
  }

  await opener.click()
  await expect(dialog.getByRole("alert")).toHaveText("This couldn't load.")
  await expect(dialog.getByRole("button", { name: "Try Again" })).toHaveCount(0)
  await expect(dialog).not.toContainText("Direct visit")
  await page.goto(`${site}/editor`)
  await expect(page.getByRole("heading", { name: "Direct visit" })).toBeVisible()
})

test("a form in the loaded body submits through its host and closes the dialog", async ({
  page,
  host,
  site,
}) => {
  const tag = frameTag(host)
  const form =
    host === "htmx"
      ? 'hx-post="/save-editor" hx-swap="none"'
      : 'action="/save-editor" method="post"'
  await page.route("**/editor", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<${tag} id="editor-body"><form ${form} data-lc-dialog-close>
        <label>Amount <input name="amount" value="12"></label><button type="submit">Save</button>
      </form></${tag}>`,
    }),
  )
  await page.route("**/save-editor", (route) => route.fulfill({ status: 204 }))
  await fixture(page, site, host)
  const opener = page.getByRole("link", { name: "Edit expense", exact: true })
  const dialog = page.getByRole("dialog", { name: "Expense" })
  await opener.click()
  await expect(dialog.getByRole("textbox", { name: "Amount" })).toHaveValue("12")
  await dialog.getByRole("textbox", { name: "Amount" }).fill("25")
  const sent = page.waitForRequest("**/save-editor")
  await dialog.getByRole("button", { name: "Save" }).click()
  const request = await sent
  expect(request.method()).toBe("POST")
  expect(request.postData()).toContain("amount=25")
  await expect(dialog).toBeHidden()
  await expect(opener).toBeFocused()
})

test("activation is kept while the shell module loads", async ({ page, host, site }) => {
  const started = Promise.withResolvers()
  const ready = Promise.withResolvers()
  await page.route("**/assets/lostcoords/ui/chunks/remote_dialog-*.js", async (route) => {
    started.resolve()
    await ready.promise
    await route.continue()
  })
  await page.route("**/editor", (route) =>
    route.fulfill({ contentType: "text/html", body: answer(host, "12") }),
  )
  try {
    await fixture(page, site, host, { ready: false })
    await started.promise
    const opener = page.getByRole("link", { name: "Edit expense", exact: true })
    const dialog = page.getByRole("dialog", { name: "Expense" })
    await opener.press("Enter")
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(`${site}/switch.html`)
    ready.resolve()
    await expect(dialog.getByRole("textbox", { name: "Amount" })).toHaveValue("12")
  } finally {
    ready.resolve()
  }
})

test("a remote body fills within its work budget", async ({ page, host, site, browserName }) => {
  test.skip(browserName !== "chromium", "Chromium's trace counts the work")
  const held = await hold(page, "**/editor", answer(host, "12"))
  await fixture(page, site, host)
  const dialog = page.getByRole("dialog", { name: "Expense" })
  try {
    await page.getByRole("link", { name: "Edit expense", exact: true }).click()
    await expect(dialog.getByRole("status")).toHaveText("Loading…")
    await dialog.evaluate((element) =>
      Promise.allSettled(element.getAnimations().map((animation) => animation.finished)),
    )
    await assertWork(
      page,
      async () => {
        held.release()
        await expect(dialog.getByRole("textbox", { name: "Amount" })).toHaveValue("12")
      },
      { layouts: 1, restyled: 50 },
    )
  } finally {
    held.release()
  }
})

test("the opener can prepare or skip a shell before the kit looks it up", async ({
  page,
  host,
  site,
}) => {
  await fixture(page, site, host)
  await page.route("**/editor", (route) =>
    route.fulfill({ contentType: "text/html", body: answer(host, "12") }),
  )
  await page.evaluate(() => {
    const dialog = document.getElementById("editor")
    dialog.remove()
    document.addEventListener("lc-remote-dialog:before-open", (event) => {
      if (event.target !== event.detail.opener) return
      if (event.target.id === "edit-other") {
        event.preventDefault()
        return
      }
      dialog.querySelector("h2").textContent = "Prepared expense"
      document.body.append(dialog)
    })
    document.getElementById("edit-other").addEventListener("click", (event) => {
      event.preventDefault()
      event.target.dataset.handled = "true"
    })
  })

  const other = page.getByRole("link", { name: "Edit another expense" })
  await other.click()
  await expect(other).toHaveAttribute("data-handled", "true")
  await expect(page.getByRole("dialog")).toHaveCount(0)

  await page.getByRole("link", { name: "Edit expense", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Prepared expense" })
  await expect(dialog.getByRole("textbox", { name: "Amount" })).toHaveValue("12", { timeout: 2000 })
})

test("the shell reports a current redirect and lets the app handle it", async ({
  page,
  host,
  site,
}) => {
  await fixture(page, site, host)
  await page.evaluate(() => {
    document.getElementById("edit").href = "/fx/redirect"
    document.addEventListener("lc-remote-dialog:error", (event) => {
      event.preventDefault()
      const { kind, status, url, retry } = event.detail
      event.target.dataset.error = JSON.stringify({
        kind,
        status,
        path: new URL(url).pathname,
        retry,
      })
    })
  })

  await page.getByRole("link", { name: "Edit expense", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Expense" })
  await expect(dialog).toHaveAttribute(
    "data-error",
    JSON.stringify({ kind: "redirect", status: null, path: "/fx/redirect", retry: null }),
    { timeout: 2000 },
  )
  await expect(dialog.getByRole("alert")).toHaveCount(0)
  await expect(dialog.getByRole("status")).toHaveCount(0)
})
