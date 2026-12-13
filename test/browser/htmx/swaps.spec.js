import { expect, test, toasts, visit } from "./support.js"

// The htmx host's signals and request features, against the answers the fixture server gives
// (server.mjs) to the buttons of swaps.html.

test.beforeEach(async ({ page }) => {
  await visit(page, "swaps")
})

const result = (page) => page.locator("#result")

test.describe("toasts", () => {
  test("one that comes out of band with the swap shows in the region", async ({ page }) => {
    await page.locator("#oob-toast").click()
    await expect(result(page)).toHaveText("Saved the project.")
    await expect(toasts(page)).toHaveCount(1)
    await expect(toasts(page).first()).toContainText("Saved")
    await expect(toasts(page).first()).toHaveClass(/lc-toast--success/)
  })

  test("lc:toast from HX-Trigger shows one built from the region's template", async ({ page }) => {
    await page.locator("#header-toast").click()
    await expect(toasts(page)).toHaveCount(1)
    await expect(toasts(page).first()).toContainText("Saved")
    await expect(toasts(page).first()).toHaveClass(/lc-toast--success/)
  })

  test("lc:announce from HX-Trigger is read out politely", async ({ page }) => {
    await page.locator("#header-announce").click()
    await expect(page.locator("#lc-toast-live-polite")).toHaveText("3 results")
  })
})

test.describe("pending", () => {
  test("the element that sent a request carries data-lc-pending until it is answered", async ({
    page,
  }) => {
    await page.locator("#slow").click()
    await expect(page.locator("#slow")).toHaveAttribute("data-lc-pending", "")
    await expect(result(page)).toHaveText("Slow answer")
    await expect(page.locator("#slow")).not.toHaveAttribute("data-lc-pending")
  })

  test("one that is dropped by its confirm never has it", async ({ page }) => {
    await page.locator("#confirm").click()
    await expect(page.locator("#lc-confirm")).toBeVisible()
    await expect(page.locator("#confirm")).not.toHaveAttribute("data-lc-pending")
  })
})

test.describe("failures", () => {
  test("a 5xx is a toast and is never swapped in, with no hx-status on the element", async ({
    page,
  }) => {
    await page.locator("#fails").click()
    await expect(toasts(page)).toHaveCount(1)
    await expect(toasts(page).first()).toHaveAttribute("data-lc-request-toast", "server")
    await expect(result(page)).toHaveText("Nothing yet")
    await expect(page.locator("#fails")).not.toHaveAttribute("data-lc-pending")
  })

  test("one the element asks to swap (hx-status) is swapped, and not toasted too", async ({
    page,
  }) => {
    await page.locator("#swapped-500").click()
    await expect(result(page)).toContainText("Something broke on our side")
    await expect(toasts(page)).toHaveCount(0)
  })

  test("a 422 with its errors is swapped and not toasted", async ({ page }) => {
    await page.locator("#form-422").getByRole("button", { name: "Save" }).click()
    await expect(page.locator("#form-422 output")).toHaveText("Name can't be blank")
    await expect(toasts(page)).toHaveCount(0)
  })

  test("a 503 that says Retry-After says to wait", async ({ page }) => {
    await page.locator("#unavailable").click()
    await expect(toasts(page).first()).toHaveAttribute("data-lc-request-toast", "unavailable")
  })

  test("no answer at all is a network toast", async ({ page }) => {
    await page.route("**/fx/offline", (route) => route.abort("connectionrefused"))
    await page.locator("#network").click()
    await expect(toasts(page).first()).toHaveAttribute("data-lc-request-toast", "network")
    await expect(page.locator("#network")).not.toHaveAttribute("data-lc-pending")
  })

  test("the failure is told to the page as lc-request:failed, which can keep the toast away", async ({
    page,
  }) => {
    await page.evaluate(() => {
      window.failed = []
      document.addEventListener("lc-request:failed", (event) => {
        window.failed.push({ kind: event.detail.kind, status: event.detail.status })
        event.preventDefault()
      })
    })
    await page.locator("#fails").click()
    await expect
      .poll(() => page.evaluate(() => window.failed))
      .toEqual([{ kind: "server", status: 500 }])
    await expect(toasts(page)).toHaveCount(0)
  })
})

test.describe("confirm", () => {
  const dialog = (page) => page.locator("#lc-confirm")

  test("hx-confirm asks in the kit's dialog, and Cancel drops the request", async ({ page }) => {
    await page.locator("#confirm").click()
    await expect(dialog(page)).toBeVisible()
    await expect(dialog(page)).toContainText("Delete the project?")
    await dialog(page).getByRole("button", { name: "Cancel" }).click()
    await expect(dialog(page)).toBeHidden()
    await expect(result(page)).toHaveText("Nothing yet")
  })

  test("accepting sends it", async ({ page }) => {
    await page.locator("#confirm").click()
    await dialog(page).locator("[data-slot=confirm-dialog-accept]:not([hidden])").click()
    await expect(result(page)).toHaveText("Done")
  })
})

test("a form with a file is sent by the kit's sender, which shows its progress", async ({
  page,
}) => {
  await page.locator("#upload input[type=file]").setInputFiles({
    name: "photo.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.alloc(2_000_000, 1),
  })
  await page.locator("#upload").getByRole("button", { name: "Upload" }).click()
  await expect(page.locator("#upload")).toHaveAttribute("data-lc-uploading", "")
  await expect(result(page)).toHaveText("Uploaded")
  await expect(page.locator("#upload")).not.toHaveAttribute("data-lc-uploading")
})

test.describe("the signals", () => {
  const record = (page) =>
    page.evaluate(() => {
      window.signals = []
      for (const type of ["lc:leave", "lc:arrive"])
        document.addEventListener(type, ({ detail }) =>
          window.signals.push({
            type,
            kind: detail.kind,
            target: detail.target === document ? "document" : detail.target?.id,
            incoming: Boolean(detail.incoming),
          }),
        )
    })
  const signals = (page) => page.evaluate(() => window.signals)

  test("a boosted link leaves the page and arrives at the next, and Back does too", async ({
    page,
  }) => {
    await record(page)
    await page.locator("#boosted").click()
    await expect(page.locator("#arrived")).toBeVisible()
    await expect(page).toHaveURL(/\/next\.html$/)
    await expect(page).toHaveTitle("next")
    expect(await signals(page)).toEqual([
      { type: "lc:leave", kind: "render", target: "document", incoming: true },
      { type: "lc:arrive", kind: "load", target: "document", incoming: false },
    ])

    await page.evaluate(() => (window.signals.length = 0))
    await page.goBack()
    await expect(page.locator("h1")).toHaveText("Swaps")
    const back = await signals(page)
    expect(back.map(({ type, kind }) => `${type} ${kind}`)).toEqual([
      "lc:leave render",
      "lc:leave render",
      "lc:arrive load",
    ])
    expect(await page.evaluate(() => import("lostcoords/ui").then(({ host }) => host.action))).toBe(
      "restore",
    )
  })

  test("a swap into an element arrives there, and one out of band arrives as a stream", async ({
    page,
  }) => {
    await record(page)
    await page.locator("#oob-toast").click()
    await expect(toasts(page)).toHaveCount(1)
    expect((await signals(page)).filter(({ type }) => type === "lc:arrive")).toEqual([
      { type: "lc:arrive", kind: "frame", target: "result", incoming: false },
      { type: "lc:arrive", kind: "stream", target: "lc-toasts", incoming: false },
    ])
    expect((await signals(page)).filter(({ type }) => type === "lc:leave")).toEqual([])
  })

  test("the confirm dialog survives a boosted visit as the same element", async ({ page }) => {
    await page.evaluate(() => {
      document.getElementById("lc-confirm").kept = true
    })
    await page.locator("#boosted").click()
    await expect(page.locator("#arrived")).toBeVisible()
    expect(await page.evaluate(() => document.getElementById("lc-confirm")?.kept)).toBe(true)
  })

  test("host.visit navigates through htmx", async ({ page }) => {
    await page.evaluate(() => import("lostcoords/ui").then(({ host }) => host.visit("/next.html")))
    await expect(page.locator("#arrived")).toBeVisible()
    await expect(page).toHaveURL(/\/next\.html$/)
  })

  test("a morph keeps what host.keep names: the tab the reader chose", async ({ page }) => {
    const tabs = page.locator("#morph-area [role=tab]")
    await tabs.nth(1).click()
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true")
    await record(page)
    await page.locator("#morph").click()
    await expect(page.locator("#morph-area [role=tabpanel]").first()).toHaveText(
      "Pay every month, updated",
    )
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true")
    await expect(tabs.first()).toHaveAttribute("aria-selected", "false")
    expect(await signals(page)).toContainEqual({
      type: "lc:arrive",
      kind: "morph",
      target: "morph-area",
      incoming: false,
    })
  })

  test("live validation morphs the changed field's group from the server's answer, under htmx", async ({
    page,
  }) => {
    const input = page.locator("#live-name")
    await input.fill("x")
    await input.press("Tab")
    await expect(page.locator("#live-name-error")).toHaveText("Name can't be blank")
    await expect(input).toHaveAttribute("aria-invalid", "true")
    await expect(input).toHaveValue("x")
  })
})
