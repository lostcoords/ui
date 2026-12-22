import { composition } from "../ime.js"
import { expect, test, toasts, visit } from "./support.js"

// The kit's form behaviours under htmx: the host's halves hear a form's requests as the Turbo host
// hears its submissions (hosts/htmx/submissions). Each answer comes from server.mjs.

// The server counts what it saw across the file, so the tests run one after another.
test.describe.configure({ mode: "serial" })

test.beforeEach(async ({ page, request }) => {
  await request.get("/fx/reset")
  await visit(page, "forms")
})

const result = (page) => page.locator("#result")
const seen = (request) => request.get("/fx/seen").then((response) => response.json())
const save = (page, id) => page.locator(`#${id}`).getByRole("button")

test.describe("pending", () => {
  test("a form carries data-lc-pending while it waits", async ({ page }) => {
    await save(page, "save").click()
    await expect(page.locator("#save")).toHaveAttribute("data-lc-pending", "")
    await expect(result(page)).toHaveText("Saved")
    await expect(page.locator("#save")).not.toHaveAttribute("data-lc-pending")
  })
})

test.describe("save once", () => {
  test("a form sends the key of its last unanswered request again, and a new one after an answer", async ({
    page,
    request,
  }) => {
    await save(page, "flaky").click()
    await expect(toasts(page)).toHaveCount(1)
    await toasts(page).first().getByRole("button", { name: "Retry" }).click()
    await expect(result(page)).toHaveText("Saved")
    const [first, second] = (await seen(request))["/fx/flaky"]
    expect(first).toMatch(/^"[0-9a-f-]{36}"$/)
    expect(second).toBe(first)

    await save(page, "flaky").click()
    await expect.poll(async () => (await seen(request))["/fx/flaky"].length).toBe(3)
    expect((await seen(request))["/fx/flaky"][2]).not.toBe(first)
  })

  test("a double submit sends once", async ({ page, request }) => {
    const button = save(page, "save")
    await button.click()
    await button.click({ force: true })
    await expect(result(page)).toHaveText("Saved")
    expect((await seen(request))["/fx/save"]).toHaveLength(1)
  })

  test("a 409 that says it is still processing is sent again under the same key", async ({
    page,
    request,
  }) => {
    await save(page, "processing").click()
    await expect(result(page)).toHaveText("Saved", { timeout: 5000 })
    const keys = (await seen(request))["/fx/processing"]
    expect(keys).toHaveLength(2)
    expect(keys[1]).toBe(keys[0])
    await expect(toasts(page)).toHaveCount(0)
  })
})

test.describe("failures", () => {
  test("a failed save keeps the page, offers Retry, and Retry saves", async ({ page }) => {
    await page.locator("#flaky input").fill("typed")
    await save(page, "flaky").click()
    await expect(toasts(page)).toHaveCount(1)
    await expect(page.locator("#flaky input")).toHaveValue("typed")
    await toasts(page).first().getByRole("button", { name: "Retry" }).click()
    await expect(result(page)).toHaveText("Saved")
    await expect(toasts(page)).toHaveCount(0)
  })

  test("a request that outlasts data-lc-timeout is cancelled and reported with Retry", async ({
    page,
  }) => {
    await save(page, "hangs").click()
    await expect(toasts(page)).toHaveCount(1)
    await expect(toasts(page).first().getByRole("button", { name: "Retry" })).toBeVisible()
    await expect(page.locator("#hangs")).not.toHaveAttribute("data-lc-pending")
  })

  test("an expired session offers Reload, and a request too large has no Retry", async ({
    page,
  }) => {
    await save(page, "session").click()
    await expect(toasts(page)).toHaveCount(1)
    await expect(toasts(page).first().getByRole("button", { name: "Reload" })).toBeVisible()
    await page.evaluate(() => document.querySelector("#lc-toasts [data-slot=toast]")?.remove())
    await save(page, "too-large").click()
    await expect(toasts(page)).toHaveCount(1)
    await expect(toasts(page).first().getByRole("button", { name: "Retry" })).toBeHidden()
  })
})

test.describe("optimistic", () => {
  test("the change shows at once, and stays when the server saves", async ({ page }) => {
    await save(page, "archive").click()
    await expect(page.locator("#archive")).toHaveAttribute("data-archived", "true")
    await expect(result(page)).toHaveText("Saved")
    await expect(page.locator("#archive")).toHaveAttribute("data-archived", "true")
  })

  test("a failure puts it back, and says it wasn't saved once, with Retry", async ({ page }) => {
    await save(page, "archive-fails").click()
    await expect(page.locator("#archive-fails")).toHaveAttribute("data-archived", "true")
    await expect(page.locator("#archive-fails")).not.toHaveAttribute("data-archived")
    await expect(toasts(page)).toHaveCount(1)
  })

  test("a second submit waits for the first", async ({ page, request }) => {
    const button = save(page, "archive")
    await button.click()
    await button.click({ force: true })
    await expect(result(page)).toHaveText("Saved")
    expect((await seen(request))["/fx/save"]).toHaveLength(1)
  })
})

test.describe("autosubmit", () => {
  test("autosave sends the confirmed text once @LCUI-155-autosave", async ({ page, request }) => {
    const field = page.locator("#auto [name=q]")
    const ime = await composition(page)
    await page.clock.install()
    await page.clock.pauseAt(new Date(Date.now() + 1000))
    await field.fill("a")
    const first = page.waitForRequest("**/fx/save")
    await ime.compose("じょ")
    await page.clock.runFor(500)
    await ime.commit("城")
    await page.clock.runFor(500)
    await page.clock.resume()
    expect(new URLSearchParams((await first).postData()).get("q")).toBe("a城")
    await expect(result(page)).toHaveText("Saved")
    expect((await seen(request))["/fx/save"]).toHaveLength(1)
  })

  test("a checkbox sends at once, and typing waits for a pause", async ({ page, request }) => {
    await page.locator("#auto [name=done]").check()
    await expect(result(page)).toHaveText("Saved")
    expect((await seen(request))["/fx/save"]).toHaveLength(1)

    await page.locator("#auto [name=q]").pressSequentially("abc")
    await expect.poll(async () => (await seen(request))["/fx/save"].length).toBe(2)
  })

  test("the form carries data-lc-pending while it saves", async ({ page }) => {
    await page.locator("#auto [name=done]").check()
    await expect(page.locator("#auto")).toHaveAttribute("data-lc-pending", "")
    await expect(page.locator("#auto")).not.toHaveAttribute("data-lc-pending")
  })
})

test("a form with data-lc-dialog-close closes its dialog once the server saved", async ({
  page,
}) => {
  await page.locator("#open-dialog").click()
  await expect(page.locator("#note")).toBeVisible()
  await page.locator("#note-form").getByRole("button", { name: "Add" }).click()
  await expect(result(page)).toHaveText("Saved")
  await expect(page.locator("#note")).toBeHidden()
})

test("an Undo form, which a toast renders as a plain form, is sent by htmx once it is boosted", async ({
  page,
  request,
}) => {
  await save(page, "undo").click()
  await expect(result(page)).toHaveText("Saved")
  expect((await seen(request))["/fx/undo"]).toHaveLength(1)
  await expect(page).toHaveURL(/\/forms\.html$/)
})

test.describe("unsaved changes", () => {
  const dialog = (page) => page.locator("#lc-confirm")
  const dirty = (page) => page.locator("#dirty [name=title]").fill("changed")

  test("a clean form lets a boosted link go", async ({ page }) => {
    await page.locator("#out").click()
    await expect(page).toHaveURL(/\/next\.html$/)
  })

  test("a dirty form asks before a boosted link, and Stay keeps the page and the value", async ({
    page,
  }) => {
    await dirty(page)
    await expect(page.locator("#dirty")).toHaveAttribute("data-lc-dirty", "")
    await page.locator("#out").click()
    await expect(dialog(page)).toBeVisible()
    await expect(dialog(page)).toContainText("Leave this page?")
    await dialog(page).getByRole("button", { name: "Cancel" }).first().click()
    await expect(dialog(page)).toBeHidden()
    await expect(page).toHaveURL(/\/forms\.html$/)
    await expect(page.locator("#dirty [name=title]")).toHaveValue("changed")
  })

  test("Leave goes where the link goes", async ({ page }) => {
    await dirty(page)
    await page.locator("#out").click()
    await dialog(page).getByRole("button", { name: "Leave" }).click()
    await expect(page).toHaveURL(/\/next\.html$/)
    await expect(page.locator("#arrived")).toBeVisible()
  })

  test("saving the form clears the question", async ({ page }) => {
    await dirty(page)
    await save(page, "dirty").click()
    await expect(result(page)).toHaveText("Saved")
    await expect(page.locator("#dirty")).not.toHaveAttribute("data-lc-dirty")
    await page.locator("#out").click()
    await expect(page).toHaveURL(/\/next\.html$/)
  })

  test("a successful request leaves a newer edit dirty @LCUI-138-save", async ({ page }) => {
    let release
    const held = new Promise((resolve) => {
      release = resolve
    })
    await page.route("**/fx/save", async (route) => {
      await held
      await route.continue()
    })
    await dirty(page)
    const sent = page.waitForRequest("**/fx/save")
    await save(page, "dirty").click()
    await sent
    const title = page.locator("#dirty [name=title]")
    await title.fill("new edit")
    release()
    await expect(result(page)).toHaveText("Saved")
    await expect(page.locator("#dirty")).toHaveAttribute("data-lc-dirty")
    await title.fill("changed")
    await expect(page.locator("#dirty")).not.toHaveAttribute("data-lc-dirty")
  })

  test("Back asks too: Stay returns to the page, Leave goes back", async ({ page }) => {
    await page.locator("#out").click()
    await expect(page.locator("#arrived")).toBeVisible()
    await page.locator("#back").click()
    await expect(page.locator("h1")).toHaveText("Forms")
    await dirty(page)
    await page.locator("#out").click()
    await dialog(page).getByRole("button", { name: "Leave" }).click()
    await expect(page.locator("#arrived")).toBeVisible()
    await page.locator("#back").click()
    await expect(page.locator("h1")).toHaveText("Forms")

    await dirty(page)
    await page.goBack()
    await expect(dialog(page)).toBeVisible()
    await dialog(page).getByRole("button", { name: "Cancel" }).first().click()
    await expect(page.locator("h1")).toHaveText("Forms")
    await expect(page.locator("#dirty [name=title]")).toHaveValue("changed")
    await expect(page).toHaveURL(/\/forms\.html$/)

    await page.goBack()
    await dialog(page).getByRole("button", { name: "Leave" }).click()
    await expect(page.locator("#arrived")).toBeVisible()
  })

  test("the browser asks before the page unloads", async ({ page }) => {
    await dirty(page)
    const unload = await page.evaluate(() => {
      const event = new Event("beforeunload", { cancelable: true })
      window.dispatchEvent(event)
      return event.defaultPrevented
    })
    expect(unload).toBe(true)
  })
})

test("a boosted visit says lc:visit, with its address and the link that asked", async ({
  page,
}) => {
  await page.evaluate(() => {
    document.addEventListener("lc:visit", ({ detail }) => {
      window.visited = { url: detail.url, action: detail.action, source: detail.source?.id }
    })
  })
  await page.locator("#out").click()
  await expect(page.locator("#arrived")).toBeVisible()
  const visited = await page.evaluate(() => window.visited)
  expect(visited).toEqual({
    url: expect.stringMatching(/\/next\.html$/),
    action: "advance",
    source: "out",
  })
})

test.describe("view transitions", () => {
  const watch = (page) =>
    page.evaluate(() => {
      window.transitions = []
      const start = document.startViewTransition.bind(document)
      document.startViewTransition = (update) => {
        window.transitions.push(
          document.querySelector("[data-lc-transition-name]")?.style.viewTransitionName ?? null,
        )
        return start(update)
      }
    })

  test("a visit that presses a named element runs under a view transition, the name given while it is captured", async ({
    page,
  }) => {
    await visit(page, "transitions")
    await watch(page)
    await page.locator("#named").click()
    await expect(page.locator("#arrived")).toBeVisible()
    await expect.poll(() => page.evaluate(() => window.transitions)).toEqual(["card"])
    await expect(page.locator("#card")).toHaveCSS("view-transition-name", "none")
  })

  test("a visit that leaves the named element alone swaps plainly", async ({ page }) => {
    await visit(page, "transitions")
    await watch(page)
    await page.locator("#plain").click()
    await expect(page.locator("#arrived")).toBeVisible()
    expect(await page.evaluate(() => window.transitions)).toEqual([])
  })
})
