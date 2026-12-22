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

test("a fitted remote body announces loading without moving its skeleton @LCUI-190-fit", async ({
  page,
  host,
  site,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const held = await hold(page, "**/editor", answer(host, "12"))
  await fixture(page, site, host)
  const body = page.locator("#editor-body")
  await body.evaluate((frame) => {
    frame.dataset.lcRemoteDialogBody = "fit"
    frame.innerHTML =
      '<span class="lc-skeleton" data-slot="skeleton" aria-hidden="true" style="display:block;height:80px"></span>'
  })
  try {
    await page.locator("#edit").click()
    await held.requested
    const status = body.getByRole("status")
    await expect(status).toHaveText("Loading…")
    await expect(status).toHaveCSS("position", "absolute")
    await expect(body).toHaveCSS("height", "80px")
  } finally {
    held.release()
  }
  await expect(body.getByRole("textbox")).toHaveValue("12")
  await expect(body.getByRole("status")).toHaveCount(0)
  await expect(body).toHaveCSS("overflow-y", "visible")
  await expect(page.getByRole("button", { name: "Close" })).toBeInViewport()
})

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

async function startPreparation(opener, ttl) {
  await opener.evaluate(async (element, ttl) => {
    const { prepareRemoteDialog } = await import("lostcoords/ui").then((ui) => ui.remoteDialogs())
    window.preparedEditor = prepareRemoteDialog(element, { ttl })
  }, ttl)
}

test("a prepared expense body opens from one GET and is consumed once @LCUI-171-warm", async ({
  page,
  host,
  site,
}) => {
  let attempts = 0
  await page.route("**/editor", (route) => {
    attempts += 1
    return route.fulfill({ contentType: "text/html", body: answer(host, String(attempts)) })
  })
  await fixture(page, site, host)
  const opener = page.locator("#edit")
  const dialog = page.getByRole("dialog", { name: "Expense" })
  const amount = dialog.getByRole("textbox", { name: "Amount" })
  await startPreparation(opener)
  expect(await page.evaluate(() => window.preparedEditor)).toBe(true)
  await startPreparation(opener)
  expect(await page.evaluate(() => window.preparedEditor)).toBe(true)
  expect(attempts).toBe(1)
  await expect(dialog).toBeHidden()
  await opener.click()
  await expect(amount).toHaveValue("1")
  expect(attempts).toBe(1)
  await dialog.getByRole("button", { name: "Close" }).click()
  await expect(dialog).toBeHidden()
  await opener.click()
  await expect(amount).toHaveValue("2")
  expect(attempts).toBe(2)
})

test("the open shell adopts a pending body request @LCUI-171-in-flight", async ({
  page,
  host,
  site,
}) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.emulateMedia({ reducedMotion: "reduce" })
  const held = await hold(page, "**/editor", answer(host, "prepared"))
  await fixture(page, site, host)
  const requests = []
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/editor") requests.push(request)
  })
  const opener = page.locator("#edit")
  const dialog = page.getByRole("dialog", { name: "Expense" })
  try {
    await startPreparation(opener)
    const request = await held.requested
    expect(request.method()).toBe("GET")
    expect(request.headers()[host === "turbo" ? "turbo-frame" : "hx-target"]).toBe("editor-body")
    await opener.press("Enter")
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText("Preparing editor")
    await expect(dialog).toBeFocused()
    held.release()
    await expect(dialog.getByRole("textbox", { name: "Amount" })).toHaveValue("prepared")
    await expect(dialog).toBeFocused()
    expect(requests).toHaveLength(1)
  } finally {
    held.release()
  }
})

for (const discard of [
  "expiry",
  "invalidation",
  "failure",
  "destination",
  "target",
  "navigation",
]) {
  test(`a preparation discarded by ${discard} leaves the ordinary GET available`, async ({
    page,
    host,
    site,
  }) => {
    let attempts = 0
    const urls = []
    await page.route(/\/(?:other-)?editor$/, (route) => {
      attempts += 1
      const request = route.request()
      urls.push(new URL(request.url()).pathname)
      const frameId = request.headers()[host === "turbo" ? "turbo-frame" : "hx-target"]
      return route.fulfill({
        contentType: "text/html",
        status: discard === "failure" && attempts === 1 ? 503 : 200,
        body: answer(host, String(attempts)).replace("editor-body", frameId),
      })
    })
    await fixture(page, site, host)
    await page.evaluate(() => {
      window.editorFailures = 0
      document.addEventListener("lc-remote-dialog:error", () => {
        window.editorFailures += 1
      })
    })
    const opener = page.locator("#edit")
    if (discard === "expiry") await page.clock.install()
    await startPreparation(opener)
    expect(await page.evaluate(() => window.preparedEditor)).toBe(discard !== "failure")

    if (discard === "expiry") await page.clock.runFor(5000)
    if (discard === "invalidation")
      await opener.evaluate(async (element) => {
        const { invalidateRemoteDialog } = await import("lostcoords/ui").then((ui) =>
          ui.remoteDialogs(),
        )
        invalidateRemoteDialog(element)
      })
    if (discard === "target")
      await page.locator("#editor-body").evaluate((element) => {
        element.id = "new-editor-body"
      })
    if (discard === "navigation")
      await page.evaluate(() => {
        // Retain the exact DOM to exercise the same lifecycle used by a page morph.
        document.dispatchEvent(new CustomEvent("lc:leave", { detail: { kind: "render" } }))
      })

    const target = discard === "destination" ? page.locator("#edit-other") : opener
    await target.click()
    const dialog = page.getByRole("dialog", { name: "Expense" })
    await expect(dialog.getByRole("textbox", { name: "Amount" })).toHaveValue("2")
    expect(urls).toEqual(["/editor", discard === "destination" ? "/other-editor" : "/editor"])
    expect(await page.evaluate(() => window.editorFailures)).toBe(0)
  })
}

for (const prepared of [false, true]) {
  test(`dismissal keeps the old ${prepared ? "prepared " : ""}answer out of a reopened dialog ${prepared ? "@LCUI-171-dismiss" : "@LCUI-161-stale-response"}`, async ({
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
      if (prepared) {
        await startPreparation(first)
        await old.requested
      }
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

  test(`a recoverable ${prepared ? "claimed " : ""}failure offers Retry in the same dialog ${prepared ? "@LCUI-171-retry" : "@LCUI-161-retry"}`, async ({
    page,
    host,
    site,
  }) => {
    let attempts = 0
    const failed = prepared
      ? await hold(page, "**/editor", answer(host, "server error"), { status: 503 })
      : null
    await page.route("**/editor", (route) => {
      attempts += 1
      if (failed && attempts === 1) return route.fallback()
      return route.fulfill({
        status: attempts === 1 ? 503 : 200,
        contentType: "text/html",
        body: answer(host, attempts === 1 ? "server error" : "18"),
      })
    })
    await fixture(page, site, host)
    const opener = page.locator("#edit")
    if (failed) {
      await startPreparation(opener)
      await failed.requested
    }
    const dialog = page.getByRole("dialog", { name: "Expense" })
    try {
      await opener.click()
      await expect(dialog).toBeVisible()
    } finally {
      failed?.release()
    }
    const error = dialog.locator('[data-slot="remote-dialog-error"]')
    await expect(error.getByRole("alert")).toHaveText("This couldn't load.")
    await expect(error.getByRole("button", { name: "Try Again" })).toBeInViewport()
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
}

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
