import { expect, test, toasts, visit } from "./support.js"

// The kit's frames under htmx: LcLazyFrame, LcInfiniteScroll and LcModalFrame as frames.tsx renders
// them, loaded by htmx's own triggers and answered by server.mjs. The host's half (hosts/htmx/lazy_frame,
// poll and modal_frame) adds what the kit gives a Turbo frame.

// The server counts what the frames asked for across the file, so the tests run one after another.
test.describe.configure({ mode: "serial" })

test.beforeEach(async ({ page, request }) => {
  await request.get("/fx/frame/reset")
  await visit(page, "frames")
})

const seen = (request) => request.get("/fx/frame/seen").then((response) => response.json())
const reveal = (page, selector) => page.locator(selector).scrollIntoViewIfNeeded()

test.describe("a lazy frame", () => {
  test("waits until it is revealed, then swaps the answer in", async ({ page, request }) => {
    const frame = page.locator("#activity")
    await expect(frame).toHaveAttribute("aria-busy", "true")
    await expect(frame).not.toHaveAttribute("complete")
    expect((await seen(request))["/fx/frame/activity"]).toBeUndefined()

    await reveal(page, "#activity")
    await expect(frame).toContainText("Activity loaded")
    await expect(frame).toHaveAttribute("complete", "")
    await expect(frame).not.toHaveAttribute("aria-busy")
    await expect(frame.locator("[data-slot=lazy-frame-placeholder]")).toHaveCount(0)
  })

  test("tries again by itself after a 5xx, then shows its message, and Try Again loads it", async ({
    page,
    request,
  }) => {
    const frame = page.locator("#heals")
    await reveal(page, "#heals")
    await expect(frame).toHaveAttribute("data-state", "error", { timeout: 15_000 })
    expect((await seen(request))["/fx/frame/heals"]).toBe(3)
    await expect(frame.getByRole("alert")).toHaveText("This couldn't load.")
    // The frame says so itself: no toast, and the error page is not swapped in.
    await expect(toasts(page)).toHaveCount(0)
    await expect(frame).not.toContainText("Broke")

    await frame.getByRole("button", { name: "Try Again" }).click()
    await expect(frame).toContainText("Healed")
    await expect(frame).not.toHaveAttribute("data-state")
  })

  test("a 404 is not swapped in and is not tried again", async ({ page, request }) => {
    const frame = page.locator("#missing")
    await reveal(page, "#missing")
    await expect(frame).toHaveAttribute("data-state", "error")
    await expect(frame).not.toContainText("Not here")
    expect((await seen(request))["/fx/frame/missing"]).toBe(1)
  })

  test("a frame removed during Retry-After never sends the scheduled retry", async ({ page }) => {
    await page.clock.install()
    const release = Promise.withResolvers()
    let requests = 0
    await page.route("**/fx/frame/activity", async (route) => {
      await release.promise
      requests++
      await route.fulfill({ status: 503, headers: { "Retry-After": "1" }, body: "Busy" })
    })
    await reveal(page, "#activity")
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    await page.evaluate(() => {
      Math.random = () => 0
    })
    release.resolve()
    const frame = page.locator("#activity")
    await expect(frame).not.toHaveAttribute("aria-busy")
    await page.clock.runFor(999)
    expect(requests).toBe(1)
    await frame.evaluate((element) => element.remove())
    await page.clock.runFor(5000)
    expect(requests).toBe(1)
  })

  test("data-lc-poll reloads it, and the answer replaces the last", async ({ page }) => {
    await reveal(page, "#status")
    await expect(page.locator("#status")).toContainText("Poll 1")
    await expect(page.locator("#status")).toContainText("Poll 2", { timeout: 6000 })
  })
})

test.describe("a polled frame whose answer redirects", () => {
  test("is left for the page it redirects to, as Turbo's frame-missing does", async ({
    page,
    request,
  }) => {
    await expect(page.locator("#done")).toContainText("Working")
    await request.get("/fx/frame/finish")
    await expect(page.locator("#arrived")).toHaveText("Next page", { timeout: 8000 })
    await expect(page).toHaveURL(/\/next\.html$/)
  })
})

test.describe("an infinite list", () => {
  const items = (page, id) => page.locator(`#${id} > [data-slot=infinite-scroll-items] > li`)

  test("adds each page's items as its link is revealed, says how many, and ends", async ({
    page,
  }) => {
    await page.evaluate(() => {
      window.loads = []
      document.addEventListener("lc-infinite-scroll:load", ({ detail }) =>
        window.loads.push(detail.count),
      )
    })
    await reveal(page, "#places-next")
    await expect(items(page, "places")).toHaveCount(5)
    await expect(items(page, "places")).toHaveText([
      "Cafe 1",
      "Cafe 2",
      "Cafe 3",
      "Cafe 4",
      "Cafe 5",
    ])
    await expect(page.locator("#places-next")).toHaveCount(0)
    await expect(page.locator("#places")).toHaveAttribute("data-lc-infinite-scroll-pages", "2")
    expect(await page.evaluate(() => window.loads)).toEqual([2, 1])
    await expect(page.locator("#places [data-slot=infinite-scroll-status]")).toHaveText(
      "1 more item loaded",
    )
  })

  test("start: manual waits for the press, which moves focus to the first new item", async ({
    page,
    request,
  }) => {
    await reveal(page, "#manual-next")
    await expect(page.locator("#manual-next")).toBeInViewport()
    expect((await seen(request))["/fx/frame/manual"]).toBeUndefined()

    await page.locator("#manual-next").getByRole("link", { name: "Load More" }).click()
    await expect(items(page, "manual").first()).toHaveText("Manual 1")
    await expect(page.locator("#manual-2")).toBeFocused()
    // Every page after the first loads by itself, once its link is revealed. The new link may already
    // be in view and gone, or sit just below the fold: the reader scrolls to the last item, which stays.
    await page.locator("#manual-3").evaluate((item) => item.scrollIntoView({ block: "start" }))
    await expect(page.locator("#manual-4")).toBeAttached()
    await expect(page.locator("#manual-next")).toHaveCount(0)
  })

  test("a failed page is tried again twice by itself, then says so and waits for a press", async ({
    page,
    request,
  }) => {
    await reveal(page, "#broken-next")
    await page.locator("#broken-next").getByRole("link", { name: "Load More" }).click()
    await expect(page.locator("#broken-next")).toHaveAttribute("data-state", "error", {
      timeout: 15_000,
    })
    expect((await seen(request))["/fx/frame/down-list"]).toBe(3)
    await expect(page.locator("#broken [data-slot=infinite-scroll-status]")).toHaveText(
      "More items couldn't load. Try again.",
    )
    await expect(toasts(page)).toHaveCount(0)
    await expect(items(page, "broken")).toHaveCount(1)
  })

  test("an answer with no content (204) ends the list", async ({ page }) => {
    await reveal(page, "#short-next")
    await page.locator("#short-next").getByRole("link", { name: "Load More" }).click()
    await expect(page.locator("#short-next")).toHaveCount(0)
    await expect(items(page, "short")).toHaveCount(1)
  })
})

test.describe("a modal frame", () => {
  test("the dialog opens as it arrives, and the frame is empty again once it has closed", async ({
    page,
    request,
  }) => {
    await page.locator("#open-dialog").click()
    const dialog = page.locator("#modal dialog#settings")
    await expect(dialog).toBeVisible()
    await expect(page.locator("#modal")).toHaveAttribute("data-lc-linked", "")
    await page.keyboard.press("Escape")
    await expect(page.locator("#settings")).toHaveCount(0)
    await expect(page.locator("#modal")).toBeEmpty()
    await expect(page.locator("#modal")).not.toHaveAttribute("data-lc-linked")

    await page.locator("#open-dialog").click()
    await expect(page.locator("#modal dialog#settings")).toBeVisible()
    expect((await seen(request))["/fx/frame/dialog"]).toBe(2)
  })

  test("hx-preload starts the link's request as it is pressed, and the press takes that answer", async ({
    page,
    request,
  }) => {
    // The press goes to the link itself, not to a point: the list above it loads its next page as the
    // page scrolls past, which moves the link down between a measure and a mouse press.
    const link = page.locator("#open-dialog")
    await link.dispatchEvent("mousedown")
    await expect.poll(async () => (await seen(request))["/fx/frame/dialog"]).toBe(1)
    await expect(page.locator("#modal dialog#settings")).toHaveCount(0)
    await link.click()
    await expect(page.locator("#modal dialog#settings")).toBeVisible()
    expect((await seen(request))["/fx/frame/dialog"]).toBe(1)
  })

  test("a swap that empties the frame closes the open dialog through its exit first", async ({
    page,
  }) => {
    await page.locator("#open-dialog").click()
    const dialog = page.locator("#modal dialog#settings")
    await expect(dialog).toBeVisible()
    await page.evaluate(() => {
      window.order = []
      const dialog = document.querySelector("#settings")
      dialog.addEventListener("close", () => window.order.push(["close", dialog.isConnected]))
    })
    // The dialog is open and holds focus, so a press reaches the button by script.
    await page.locator("#empty-modal").dispatchEvent("click")
    await expect(page.locator("#modal")).toBeEmpty()
    expect(await page.evaluate(() => window.order)).toEqual([["close", true]])
  })
})
