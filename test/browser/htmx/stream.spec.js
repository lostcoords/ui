import { expect, test, visit } from "./support.js"

// helpers/hosts/htmx/stream_sync with htmx's SSE extension, on the Errors guide's example as written:
// a stream source and a list that fetches again at each connection. The server (server.mjs) drops the
// connection and refuses the reconnects until it is let back.

test.describe.configure({ mode: "serial" })

test.beforeEach(async ({ page, request }) => {
  await request.get("/fx/stream/reset")
  await visit(page, "stream")
})

const feed = (page) => page.locator("#feed li")

test.describe("a stream source", () => {
  test("a connection that stays down for 3 s flags the page, and its return clears the flag", async ({
    page,
    request,
  }) => {
    await expect(feed(page)).toHaveText("Feed 1")
    await expect(page.locator("html")).not.toHaveAttribute("data-lc-stream-disconnected")

    await request.get("/fx/stream/down")
    await expect(page.locator("html")).toHaveAttribute("data-lc-stream-disconnected", "", {
      timeout: 10_000,
    })

    await request.get("/fx/stream/up")
    await expect(page.locator("html")).not.toHaveAttribute("data-lc-stream-disconnected", {
      timeout: 15_000,
    })
  })

  test("each connection fetches the list again, so a reconnect catches up", async ({
    page,
    request,
  }) => {
    await expect(feed(page)).toHaveText("Feed 1")
    await request.get("/fx/stream/down")
    await request.get("/fx/stream/up")
    await expect(feed(page)).toHaveText("Feed 2", { timeout: 15_000 })
  })

  test("a blip shorter than 3 s does not flag the page", async ({ page, request }) => {
    await expect(feed(page)).toHaveText("Feed 1")
    await request.get("/fx/stream/down")
    await request.get("/fx/stream/up")
    await expect(feed(page)).toHaveText("Feed 2", { timeout: 15_000 })
    await expect(page.locator("html")).not.toHaveAttribute("data-lc-stream-disconnected")
  })
})
