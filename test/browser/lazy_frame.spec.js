import {
  expect,
  ready,
  reportRequests,
  requestFailures,
  requestToasts,
  tab,
  test,
  visit,
} from "./support.js"

// lc_lazy_frame, lc_infinite_scroll and data-lc-poll, against the docs' own static pages: the
// lazy frame's content at /examples/lazy-frame, the polled frame's at /examples/build-status and
// the changelog's pages at /examples/changelog/<n>.

// Answers a request for url only once release() is called, so a test can look at the page while
// the request is in flight.
async function hold(page, url) {
  let release
  const released = new Promise((resolve) => {
    release = resolve
  })
  await page.route(url, async (route) => {
    await released
    await route.continue()
  })
  return release
}

// Waits until the page has drawn count frames, so an IntersectionObserver has had its say.
const frames = (page, count) =>
  page.evaluate(
    (count) =>
      new Promise((done) => {
        let left = count
        const tick = () => (--left ? requestAnimationFrame(tick) : done())
        requestAnimationFrame(tick)
      }),
    count,
  )

// How many requests for url the page has sent since this was called.
function counter(page, pattern) {
  const counted = { count: 0 }
  page.on("request", (request) => {
    if (pattern.test(new URL(request.url()).pathname)) counted.count++
  })
  return counted
}

test.describe("lazy frame", () => {
  const frame = (page) => page.locator("turbo-frame#project-activity")

  test("It shows a skeleton and is busy until its content arrives", async ({ page }) => {
    const release = await hold(page, "**/examples/lazy-frame")
    await visit(page, "components/lazy_frame")
    await frame(page).scrollIntoViewIfNeeded()

    await expect(frame(page)).toHaveAttribute("aria-busy", "true")
    await expect(frame(page).locator("[data-slot=skeleton]").first()).toBeVisible()
    expect(await frame(page).evaluate((element) => getComputedStyle(element).display)).toBe("block")

    release()
    await expect(frame(page).getByText("added 3 photos to Kyoto")).toBeVisible()
    await expect(frame(page)).not.toHaveAttribute("aria-busy")
    await expect(frame(page).locator("[data-slot=skeleton]")).toHaveCount(0)
  })

  test("Its last skeleton line stops short, as a paragraph's last line does", async ({ page }) => {
    const release = await hold(page, "**/examples/lazy-frame")
    await visit(page, "components/lazy_frame")
    await frame(page).scrollIntoViewIfNeeded()

    const widths = await frame(page)
      .locator("[data-slot=skeleton]")
      .evaluateAll((lines) => lines.map((line) => line.getBoundingClientRect().width))
    expect(widths).toHaveLength(3)
    expect(widths[1]).toBe(widths[0])
    expect(widths[2] / widths[0]).toBeCloseTo(0.6, 2)
    release()
  })

  test("A request cut off on its way leaves no unhandled rejection", async ({ page }) => {
    // Turbo rejects the frame request's promise with the fetch error ("Failed to fetch") and
    // nothing handles it. Each rejection the page reports, and whether a listener handled it.
    await page.addInitScript(() => {
      window.rejections = []
      window.addEventListener("unhandledrejection", (event) => window.rejections.push(event))
    })
    const errors = []
    page.on("pageerror", (error) => errors.push(error.message))
    await page.route("**/examples/lazy-frame", (route) => route.abort("failed"))
    await visit(page, "components/lazy_frame")
    await frame(page).scrollIntoViewIfNeeded()

    await expect(frame(page)).toHaveAttribute("data-state", "error")
    // Read once every listener has had the event.
    await page.waitForFunction(() => window.rejections.length > 0)
    const rejections = await page.evaluate(() =>
      window.rejections.map(({ reason, defaultPrevented }) => ({
        message: reason?.message,
        handled: defaultPrevented,
      })),
    )
    expect(
      rejections.every(({ handled }) => handled),
      JSON.stringify(rejections),
    ).toBe(true)
    expect(errors).toEqual([])
  })

  test("A load with no answer is tried twice more, then shows its message", async ({ page }) => {
    await page.route("**/examples/lazy-frame", (route) => route.abort("failed"))
    const requests = counter(page, /\/examples\/lazy-frame$/)
    await visit(page, "components/lazy_frame")
    await frame(page).scrollIntoViewIfNeeded()

    // No check that it is not yet in error: the tries and their backoff can all pass before a loaded
    // runner makes that check. Three requests by the time it shows the error is the same fact.
    await expect(frame(page)).toHaveAttribute("data-state", "error", { timeout: 10_000 })
    expect(requests.count).toBe(3)
  })

  test("A load tried again reports once, when it gives up, with its attempts", async ({ page }) => {
    // The first load waits for the region, which the page adds once it has loaded.
    let release
    const ready = new Promise((resolve) => {
      release = resolve
    })
    await page.route("**/examples/lazy-frame", async (route) => {
      await ready
      await route.abort("failed")
    })
    await visit(page, "components/lazy_frame")
    await page.evaluate(() => {
      window.reports = []
      document.addEventListener("lc-request:failed", ({ detail }) =>
        window.reports.push({ kind: detail.kind, attempts: detail.attempts }),
      )
    })
    await reportRequests(page)
    await frame(page).scrollIntoViewIfNeeded()
    release()
    await expect(frame(page)).toHaveAttribute("data-state", "error", { timeout: 10_000 })
    await expect
      .poll(() => page.evaluate(() => window.reports))
      .toEqual([{ kind: "network", attempts: 3 }])
  })

  test("A 503 that clears on the second try reports nothing", async ({ page }) => {
    let n = 0
    await page.route("**/examples/lazy-frame", (route) =>
      n++ === 0
        ? route.fulfill({ status: 503, contentType: "text/html", body: "Down" })
        : route.continue(),
    )
    await visit(page, "components/lazy_frame")
    await page.evaluate(() => {
      window.reports = 0
      document.addEventListener("lc-request:failed", () => window.reports++)
    })
    await reportRequests(page)
    await frame(page).scrollIntoViewIfNeeded()
    await expect(frame(page).getByText("added 3 photos to Kyoto")).toBeVisible()
    expect(await page.evaluate(() => window.reports)).toBe(0)
  })

  test("A retry that comes before Turbo has finished the failed load still loads it", async ({
    page,
  }) => {
    // Every wait is drawn at 0 ms, so the retry comes while Turbo is still on the 503.
    await page.addInitScript(() => {
      Math.random = () => 0
    })
    let n = 0
    await page.route("**/examples/lazy-frame", (route) =>
      n++ === 0
        ? route.fulfill({ status: 503, contentType: "text/html", body: "Down" })
        : route.continue(),
    )
    await visit(page, "components/lazy_frame")
    await reportRequests(page)
    await frame(page).scrollIntoViewIfNeeded()
    await expect(frame(page).getByText("added 3 photos to Kyoto")).toBeVisible()
  })

  test("A lazy frame waits for Retry-After on both retries, then offers a manual retry", async ({
    page,
  }) => {
    await page.clock.install()
    const release = Promise.withResolvers()
    let requests = 0
    await page.route("**/examples/lazy-frame", async (route) => {
      await release.promise
      if (++requests > 3) return route.continue()
      await route.fulfill({ status: 503, headers: { "Retry-After": "1" }, body: "Busy" })
    })
    await visit(page, "components/lazy_frame")
    await frame(page).scrollIntoViewIfNeeded()
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    await page.evaluate(() => {
      Math.random = () => 0
    })
    release.resolve()

    for (const count of [1, 2]) {
      await expect.poll(() => requests).toBe(count)
      await expect(frame(page)).not.toHaveAttribute("aria-busy")
      await page.clock.runFor(999)
      expect(requests).toBe(count)
      await page.clock.runFor(1)
    }
    await expect(frame(page)).toHaveAttribute("data-state", "error")
    await page.clock.runFor(5000)
    expect(requests).toBe(3)
    await page.clock.resume()
    // WebKit leaves focus on the page when clicking a button. Exercise the
    // keyboard path where replacing the retry control needs to restore focus.
    await frame(page).getByRole("button", { name: "Try again" }).focus()
    await page.keyboard.press("Enter")
    await expect(frame(page).getByText("added 3 photos to Kyoto")).toBeVisible()
    await expect(frame(page)).toBeFocused()
  })

  test("A frame that keeps failing with a 503 asks three times, once for each attempt", async ({
    page,
  }) => {
    let n = 0
    await page.route("**/examples/lazy-frame", (route) => {
      n++
      return route.fulfill({ status: 503, contentType: "text/html", body: "Down" })
    })
    await visit(page, "components/lazy_frame")
    await reportRequests(page)
    await frame(page).scrollIntoViewIfNeeded()
    await expect(frame(page)).toHaveAttribute("data-state", "error", { timeout: 10_000 })
    expect(n).toBe(3)
  })

  test("A 503 that clears on the second try shows the content, never the message", async ({
    page,
  }) => {
    let n = 0
    await page.route("**/examples/lazy-frame", (route) =>
      n++ === 0
        ? route.fulfill({ status: 503, contentType: "text/html", body: "Down" })
        : route.continue(),
    )
    await visit(page, "components/lazy_frame")
    await frame(page).scrollIntoViewIfNeeded()

    await expect(frame(page)).not.toHaveAttribute("data-state", "error")
    await expect(frame(page).getByText("added 3 photos to Kyoto")).toBeVisible()
    expect(n).toBe(2)
  })

  test("A 404 isn't tried again", async ({ page }) => {
    await page.route("**/examples/lazy-frame", (route) =>
      route.fulfill({ status: 404, contentType: "text/html", body: "<p>No</p>" }),
    )
    const requests = counter(page, /\/examples\/lazy-frame$/)
    await visit(page, "components/lazy_frame")
    await frame(page).scrollIntoViewIfNeeded()

    await expect(frame(page)).toHaveAttribute("data-state", "error")
    await frames(page, 3)
    expect(requests.count).toBe(1)
  })

  test("A frame that failed loads again once the browser is back online", async ({ page }) => {
    let up = false
    await page.route("**/examples/lazy-frame", (route) =>
      up ? route.continue() : route.abort("failed"),
    )
    await visit(page, "components/lazy_frame")
    await frame(page).scrollIntoViewIfNeeded()
    await expect(frame(page)).toHaveAttribute("data-state", "error", { timeout: 10_000 })

    up = true
    await page.evaluate(() => dispatchEvent(new Event("online")))
    await expect(frame(page).getByText("added 3 photos to Kyoto")).toBeVisible()
    await expect(frame(page)).not.toHaveAttribute("data-state")
  })

  test("It loads only once it reaches the screen", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 400 })
    const requests = counter(page, /\/examples\/build-status$/)
    await visit(page, "components/lazy_frame")
    const status = page.locator("turbo-frame#build-status")

    await frames(page, 3)
    expect(requests.count).toBe(0)
    await expect(status).toHaveAttribute("aria-busy", "true")

    await status.scrollIntoViewIfNeeded()
    await expect(status.getByText("Build #128 on main")).toBeVisible()
    expect(requests.count).toBe(1)
  })

  test("A page without its frame shows the message and a retry, which loads it", async ({
    page,
  }) => {
    await visit(page, "components/lazy_frame")
    const failed = page.locator("turbo-frame#team-activity")
    await failed.scrollIntoViewIfNeeded()

    await expect(failed).toHaveAttribute("data-state", "error")
    await expect(failed.getByRole("alert")).toHaveText("This couldn't load.")
    await expect(failed.locator("[data-slot=skeleton]").first()).toBeHidden()
    await expect(failed).not.toHaveAttribute("aria-busy")
    await expect(failed).not.toContainText("Content missing")

    await page.route("**/examples/team-activity", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<html><body><turbo-frame id="team-activity"><p>Ren joined the trip</p></turbo-frame></body></html>',
      }),
    )
    const retry = failed.getByRole("button", { name: "Try again" })
    await retry.focus()
    await page.keyboard.press("Enter")

    await expect(failed.getByText("Ren joined the trip")).toBeVisible()
    await expect(failed).not.toHaveAttribute("data-state")
    // The button left with the placeholder, so the frame holds focus instead of the body.
    await expect(failed).toBeFocused()
  })

  test("A request that never reaches the server shows the message", async ({ page }) => {
    await page.route("**/examples/lazy-frame", (route) => route.abort("internetdisconnected"))
    await visit(page, "components/lazy_frame")
    await frame(page).scrollIntoViewIfNeeded()

    await expect(frame(page)).toHaveAttribute("data-state", "error")
    await expect(frame(page).getByRole("alert")).toHaveText("This couldn't load.")
    await expect(frame(page).getByRole("button", { name: "Try again" })).toBeVisible()
  })

  test("A failed load shows its own message and keeps the request toast away", async ({ page }) => {
    let answer = (route) => route.fulfill({ status: 503, contentType: "text/html", body: "Down" })
    await page.route("**/examples/lazy-frame", (route) => answer(route))
    await visit(page, "components/lazy_frame")
    await reportRequests(page)
    await frame(page).scrollIntoViewIfNeeded()
    await expect(frame(page)).toHaveAttribute("data-state", "error")

    // The frame may have failed before the region was there: a retry fails with it.
    const before = (await requestFailures(page)).length
    await frame(page).getByRole("button", { name: "Try again" }).click()
    // Each press is one report, however many loads the frame tried by itself.
    await expect
      .poll(async () => (await requestFailures(page)).length, { timeout: 10_000 })
      .toBe(before + 1)
    answer = (route) => route.abort("internetdisconnected")
    await frame(page).getByRole("button", { name: "Try again" }).click()
    await expect
      .poll(async () => (await requestFailures(page)).length, { timeout: 10_000 })
      .toBe(before + 2)

    expect(await requestFailures(page)).not.toContain(false)
    await expect(frame(page)).toHaveAttribute("data-state", "error")
    await expect(frame(page).getByRole("alert")).toHaveText("This couldn't load.")
    await expect(requestToasts(page)).toHaveCount(0)
  })

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false })

    test("It shows a link to its page instead of the skeleton", async ({ page }) => {
      await page.goto("/components/lazy_frame.html")
      await expect(frame(page).locator("[data-slot=skeleton]").first()).toBeHidden()
      const link = frame(page).getByRole("link", { name: "Open this section" })
      await link.click()
      await page.waitForURL(/\/examples\/lazy-frame$/)
      await expect(page.getByText("added 3 photos to Kyoto")).toBeVisible()
    })
  })

  test("With JavaScript its link stays hidden", async ({ page }) => {
    await visit(page, "components/lazy_frame")
    await expect(
      page.locator("turbo-frame#team-activity [data-slot=lazy-frame-fallback]"),
    ).toBeHidden()
  })
})

test.describe("infinite scroll", () => {
  // Short enough that a page of items pushes the next page's frame off the screen.
  test.use({ viewport: { width: 1024, height: 400 } })
  const list = (page) => page.locator("#changelog")
  const items = (page) => page.locator("#changelog > [data-slot=infinite-scroll-items] > li")
  const status = (page) => page.locator("#changelog > [data-slot=infinite-scroll-status]")
  const more = (page) => page.locator("#changelog [data-slot=infinite-scroll-next] > a")
  // Scrolls the list's end, where the next page's frame is, onto the screen.
  const toEnd = (page) =>
    page.locator("#changelog > [data-slot=infinite-scroll-next]").scrollIntoViewIfNeeded()

  test("Reaching the end appends the next pages in place, and says how many arrived", async ({
    page,
  }) => {
    await visit(page, "components/infinite_scroll")
    await page.evaluate(() => {
      window.loads = []
      document.addEventListener("lc-infinite-scroll:load", ({ detail }) =>
        window.loads.push(detail.count),
      )
    })
    await expect(items(page)).toHaveCount(8)
    const url = page.url()

    await toEnd(page)
    await expect(items(page)).toHaveCount(16)
    await expect(status(page)).toHaveText("8 more items loaded")
    await toEnd(page)
    await expect(items(page)).toHaveCount(20)
    await expect(status(page)).toHaveText("4 more items loaded")

    await expect(more(page)).toHaveCount(0)
    await expect(items(page).last()).toHaveText(/The first release/)
    expect(await page.evaluate(() => window.loads)).toEqual([8, 4])
    expect(page.url()).toBe(url)
    // One list, its items its own children, and one frame at most on the page.
    await expect(list(page).locator("turbo-frame")).toHaveCount(0)
    await expect(list(page).locator("ul")).toHaveCount(1)
    await expect(list(page)).toHaveAttribute("data-lc-infinite-scroll-pages", "2")
  })

  test("A failed page says so, and its link loads it in place and moves focus to it", async ({
    page,
  }) => {
    await page.route("**/examples/changelog/2", (route) => route.abort("internetdisconnected"))
    await visit(page, "components/infinite_scroll")
    await toEnd(page)
    await expect(status(page)).toHaveText("More items couldn't load. Try again.")
    await expect(items(page)).toHaveCount(8)

    await page.unroute("**/examples/changelog/2")
    const url = page.url()
    await more(page).focus()
    await page.keyboard.press("Enter")

    await expect(items(page)).toHaveCount(16)
    await expect(items(page).nth(8)).toBeFocused()
    await expect(items(page).nth(8)).toHaveText(/Photos keep their place on the map/)
    expect(page.url()).toBe(url)
  })

  // Counts the times focus drops to nothing, as when the element holding it is removed.
  const watchFocus = (page) =>
    page.evaluate(() => {
      window.focusLost = 0
      document.addEventListener(
        "focusout",
        ({ relatedTarget }) => {
          if (!relatedTarget) window.focusLost++
        },
        true,
      )
    })

  test("A page that loads under the focused link keeps focus on the link, now to the page after", async ({
    page,
  }) => {
    const release = await hold(page, "**/examples/changelog/2")
    await visit(page, "components/infinite_scroll")
    await watchFocus(page)
    // Focus scrolls the link onto the screen, which loads the next page.
    await more(page).focus()
    await expect(page.locator("#changelog-next")).toHaveAttribute("busy", "")
    const scroll = await page.evaluate(() => window.scrollY)

    release()
    await expect(items(page)).toHaveCount(16)
    await expect(more(page)).toBeFocused()
    await expect(more(page)).toHaveAttribute("href", "/examples/changelog/3")
    // Within a pixel: Firefox keeps a fractional scroll position and rounds it differently once the
    // page has grown (848 before, 847 after, with the link still in place).
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - scroll)).toBeLessThanOrEqual(1)
    expect(await page.evaluate(() => window.focusLost)).toBe(0)
    // The link stays below the screen, so the page after waits for the reader.
    await frames(page, 3)
    await expect(items(page)).toHaveCount(16)

    // The next Tab goes on past the list.
    await tab(page)
    await expect
      .poll(() =>
        page.evaluate(() => {
          const active = document.activeElement
          return active !== document.body && !document.getElementById("changelog").contains(active)
        }),
      )
      .toBe(true)
    expect(await page.evaluate(() => window.focusLost)).toBe(0)
  })

  test("The last page loading under the focused link moves focus to its first item", async ({
    page,
  }) => {
    await visit(page, "components/infinite_scroll")
    await toEnd(page)
    await expect(items(page)).toHaveCount(16)
    const release = await hold(page, "**/examples/changelog/3")
    await watchFocus(page)
    await more(page).focus()
    await expect(page.locator("#changelog-next")).toHaveAttribute("busy", "")

    release()
    await expect(items(page)).toHaveCount(20)
    await expect(items(page).nth(16)).toBeFocused()
    expect(await page.evaluate(() => window.focusLost)).toBe(0)
  })

  test("A failed page says so in the list and keeps the request toast away", async ({ page }) => {
    let answer = (route) => route.fulfill({ status: 503, contentType: "text/html", body: "Down" })
    await page.route("**/examples/changelog/2", (route) => answer(route))
    await visit(page, "components/infinite_scroll")
    await reportRequests(page)
    await toEnd(page)
    await expect(status(page)).toHaveText("More items couldn't load. Try again.")
    // One report, once the page has given up.
    await expect.poll(() => requestFailures(page)).toEqual([true])

    answer = (route) => route.abort("internetdisconnected")
    await more(page).click()
    await expect.poll(() => requestFailures(page)).toHaveLength(2)
    await expect(requestToasts(page)).toHaveCount(0)
    await expect(items(page)).toHaveCount(8)

    // A failed answer marked the frame complete; the link still loads the page.
    answer = (route) => route.continue()
    await more(page).click()
    await expect(items(page)).toHaveCount(16)
  })

  test("Back from another page brings back every page loaded", async ({ page }) => {
    await visit(page, "components/infinite_scroll")
    await toEnd(page)
    await expect(items(page)).toHaveCount(16)

    await page.locator('a[href="/components/button"]:visible').first().click()
    await page.waitForURL(/\/components\/button$/)
    await page.goBack()
    await page.waitForURL(/\/components\/infinite_scroll$/)
    await ready(page)
    await expect(items(page)).toHaveCount(16)
    await expect(status(page)).toHaveText("")
  })

  test("A refresh's morph keeps the pages loaded", async ({ page }) => {
    await visit(page, "components/infinite_scroll")
    await toEnd(page)
    await expect(items(page)).toHaveCount(16)

    await page.evaluate(
      () =>
        new Promise((resolve) => {
          document.addEventListener("turbo:morph", resolve, { once: true })
          window.Turbo.session.refresh(location.href)
        }),
    )
    await expect(items(page)).toHaveCount(16)
    await expect(more(page)).toHaveAttribute("href", "/examples/changelog/3")
  })

  // Answers the next refresh of the docs page with a new item, title, leading the first page, its
  // last item pushed onto the second, as the server would after a write, and waits for the morph.
  async function refreshWith(page, id, title) {
    await page.route("**/components/infinite_scroll*", async (route) => {
      const response = await route.fetch()
      const body = await page.evaluate(
        ([html, id, title]) => {
          const parsed = new DOMParser().parseFromString(html, "text/html")
          const list = parsed.querySelector("#changelog > [data-slot=infinite-scroll-items]")
          const added = list.firstElementChild.cloneNode(true)
          added.id = id
          added.firstElementChild.textContent = title
          list.prepend(added)
          list.lastElementChild.remove()
          return `<!DOCTYPE html>${parsed.documentElement.outerHTML}`
        },
        [await response.text(), id, title],
      )
      await route.fulfill({ response, body })
    })
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          document.addEventListener("turbo:morph", resolve, { once: true })
          window.Turbo.session.refresh(location.href)
        }),
    )
  }

  test("A refresh after an item is added shows it first and keeps the pages loaded", async ({
    page,
  }) => {
    await visit(page, "components/infinite_scroll")
    await toEnd(page)
    await expect(items(page)).toHaveCount(16)
    const kept = await items(page).nth(12).elementHandle()

    await refreshWith(page, "entry-pack-list-for-each-trip", "Pack list for each trip")

    await expect(items(page)).toHaveCount(17)
    await expect(items(page).first()).toHaveText(/Pack list for each trip/)
    // The item pushed off the first page stays where it was, before the second page's.
    await expect(items(page).nth(8)).toHaveText(/Export a trip as a PDF/)
    await expect(items(page).nth(9)).toHaveText(/Photos keep their place on the map/)
    await expect(items(page).last()).toHaveText(/Archive past trips/)
    expect(await kept.evaluate((element) => element.isConnected)).toBe(true)
    await expect(more(page)).toHaveAttribute("href", "/examples/changelog/3")
    await expect(list(page)).toHaveAttribute("data-lc-infinite-scroll-pages", "1")

    await toEnd(page)
    await expect(items(page)).toHaveCount(21)
    await expect(items(page).last()).toHaveText(/The first release/)
  })

  test("A refresh that moves a loaded item onto the first page shows it once", async ({ page }) => {
    await visit(page, "components/infinite_scroll")
    await toEnd(page)
    await expect(items(page)).toHaveCount(16)

    // "Notes on any stop", on the second page, was edited and sorts first now.
    await refreshWith(page, "entry-notes-on-any-stop", "Notes on any stop")

    await expect(items(page)).toHaveCount(16)
    await expect(items(page).first()).toHaveText(/Notes on any stop/)
    await expect(items(page).filter({ hasText: "Notes on any stop" })).toHaveCount(1)
    await expect(items(page).filter({ hasText: "Export a trip as a PDF" })).toHaveCount(1)
    const ids = await items(page).evaluateAll((all) => all.map((item) => item.id))
    expect(new Set(ids).size).toBe(16)
  })

  test("An answer of only the list, with stream actions, appends its items and runs the actions", async ({
    page,
  }) => {
    await page.route("**/examples/changelog/2", async (route) => {
      const response = await route.fetch()
      const body = await page.evaluate(
        (html) => {
          const parsed = new DOMParser().parseFromString(html, "text/html")
          return `${parsed.getElementById("changelog").outerHTML}<turbo-stream action="append" target="changelog-extra"><template><p>Loaded by a stream</p></template></turbo-stream>`
        },
        await response.text(),
      )
      await route.fulfill({ response, body })
    })
    await visit(page, "components/infinite_scroll")
    await page.evaluate(() => {
      const extra = document.createElement("div")
      extra.id = "changelog-extra"
      document.getElementById("changelog").after(extra)
    })
    await toEnd(page)

    await expect(items(page)).toHaveCount(16)
    await expect(page.locator("#changelog-extra")).toHaveText("Loaded by a stream")
    await expect(more(page)).toHaveAttribute("href", "/examples/changelog/3")
    await expect(page.locator("turbo-stream")).toHaveCount(0)
  })

  test("An answer with no content ends the list", async ({ page }) => {
    await page.route("**/examples/changelog/2", (route) => route.fulfill({ status: 204 }))
    await visit(page, "components/infinite_scroll")
    await more(page).focus()

    await expect(page.locator("#changelog-next")).toHaveCount(0)
    await expect(items(page)).toHaveCount(8)
    await expect(items(page).last()).toBeFocused()
    await expect(status(page)).toHaveText("")
  })

  test.describe("start: :manual", () => {
    const manual = (page) => page.locator("#release-notes > [data-slot=infinite-scroll-items] > li")
    const link = (page) => page.locator("#release-notes [data-slot=infinite-scroll-next] > a")
    const shown = (page) => page.locator("#release-notes-shown")

    test("The first page after waits for a press; the pages after it load as they come into view", async ({
      page,
    }) => {
      const requests = counter(page, /\/examples\/changelog\/\d$/)
      await visit(page, "components/infinite_scroll")
      await link(page).scrollIntoViewIfNeeded()
      await frames(page, 3)
      expect(requests.count).toBe(0)
      await expect(manual(page)).toHaveCount(8)
      await expect(shown(page)).toHaveText("Showing 8 of 20")

      await link(page).focus()
      await page.keyboard.press("Enter")
      await expect(manual(page)).toHaveCount(16)
      await expect(manual(page).nth(8)).toBeFocused()
      await expect(shown(page)).toHaveText("Showing 16 of 20")
      await expect(page.locator("#release-notes-next")).not.toHaveAttribute("disabled")

      await page.locator("#release-notes-next").scrollIntoViewIfNeeded()
      await expect(manual(page)).toHaveCount(20)
      await expect(shown(page)).toHaveText("Showing 20 of 20")
      expect(requests.count).toBe(2)
    })
  })

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false })

    test("The link opens the next page", async ({ page }) => {
      await page.goto("/components/infinite_scroll.html")
      await more(page).click()
      await page.waitForURL(/\/examples\/changelog\/2$/)
      await expect(items(page)).toHaveCount(8)
      await expect(items(page).first()).toHaveText(/Photos keep their place on the map/)
      await expect(more(page)).toHaveAttribute("href", "/examples/changelog/3")
    })
  })
})

test.describe("polling", () => {
  const POLL = 15_000
  const status = (page) => page.locator("turbo-frame#build-status")

  // Opens the page on a fake clock, with the polled frame loaded once. The count is of the frame's
  // requests as Turbo starts them, in the page, so a reload a tick fires is counted before the next
  // look at it.
  async function open(page) {
    await page.addInitScript(() => {
      window.polls = 0
      document.addEventListener("turbo:before-fetch-request", ({ target }) => {
        if (target.id === "build-status") window.polls++
      })
    })
    await page.clock.install()
    await visit(page, "components/lazy_frame")
    await status(page).scrollIntoViewIfNeeded()
    await expect(status(page).getByText("Build #128 on main")).toBeVisible()
    await expect(status(page)).not.toHaveAttribute("busy")
    expect(await polls(page)).toBe(1)
  }

  const polls = (page) => page.evaluate(() => window.polls)

  // The reload that follows, settled.
  async function reloaded(page, count) {
    await expect.poll(() => polls(page)).toBe(count)
    await expect(status(page)).toHaveAttribute("complete")
    await expect(status(page)).not.toHaveAttribute("busy")
  }

  test("A frame reloads every interval, and morphs what it holds", async ({ page }) => {
    await open(page)
    const badge = await status(page).locator("[data-slot=badge]").elementHandle()

    await page.clock.runFor(POLL)
    await reloaded(page, 2)
    await page.clock.runFor(POLL)
    await reloaded(page, 3)
    // refresh="morph" kept the element rather than replacing it.
    expect(await badge.evaluate((element) => element.isConnected)).toBe(true)
  })

  test("A failed reload keeps what it showed and raises no request toast", async ({ page }) => {
    await open(page)
    await reportRequests(page)
    await page.route("**/examples/build-status", (route) =>
      route.fulfill({ status: 503, contentType: "text/html", body: "Down" }),
    )

    await page.clock.runFor(POLL)
    await expect.poll(() => requestFailures(page)).toEqual([true])
    await expect(status(page).getByText("Build #128 on main")).toBeVisible()
    await expect(requestToasts(page)).toHaveCount(0)
  })

  test("A hidden tab doesn't reload it, and showing the tab catches up once", async ({ page }) => {
    await open(page)
    const visibility = (hidden) =>
      page.evaluate((hidden) => {
        Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden })
        document.dispatchEvent(new Event("visibilitychange"))
      }, hidden)

    await visibility(true)
    await page.clock.runFor(POLL * 3)
    expect(await polls(page)).toBe(1)

    await visibility(false)
    await page.clock.runFor(10)
    await reloaded(page, 2)
    await page.clock.runFor(POLL - 1000)
    expect(await polls(page)).toBe(2)
  })

  test("Offline doesn't reload it, and coming back online catches up once", async ({
    page,
    context,
  }) => {
    await open(page)

    await context.setOffline(true)
    await page.clock.runFor(POLL * 2)
    expect(await polls(page)).toBe(1)

    await context.setOffline(false)
    await page.clock.runFor(10)
    await reloaded(page, 2)
  })

  test("An open modal dialog holds it until it closes", async ({ page }) => {
    await open(page)
    await page.evaluate(() => {
      const dialog = document.createElement("dialog")
      dialog.id = "poll-modal"
      dialog.textContent = "Edit"
      document.body.append(dialog)
      dialog.showModal()
    })

    await page.clock.runFor(POLL * 2)
    expect(await polls(page)).toBe(1)

    await page.evaluate(() => document.getElementById("poll-modal").close())
    await page.clock.runFor(10)
    await reloaded(page, 2)
  })

  test("Failures in a row each double the longest wait, and an answer brings back the interval", async ({
    page,
  }) => {
    await open(page)
    // The wait is drawn between the interval and the longest: the draw is made the highest.
    await page.evaluate(() => {
      Math.random = () => 0.999999
    })
    await reportRequests(page)
    let answer = (route) => route.fulfill({ status: 503, contentType: "text/html", body: "Down" })
    await page.route("**/examples/build-status", (route) => answer(route))

    // Turbo needs animation frames for rendering. Freeze only the failure
    // sequence so time spent waiting for route replies cannot shorten a backoff.
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    await page.clock.runFor(POLL)
    await expect.poll(() => requestFailures(page)).toEqual([true])
    await expect.poll(() => polls(page)).toBe(2)
    // One failure: twice the interval.
    await page.clock.runFor(POLL * 2 - 1000)
    expect(await polls(page)).toBe(2)
    await page.clock.runFor(1000)
    await expect.poll(() => polls(page)).toBe(3)
    await expect.poll(() => requestFailures(page)).toEqual([true, true])
    // Two: four times.
    await page.clock.runFor(POLL * 4 - 1000)
    expect(await polls(page)).toBe(3)

    answer = (route) => route.continue()
    await page.clock.resume()
    await page.clock.runFor(1000)
    await reloaded(page, 4)
    await page.clock.runFor(POLL)
    await reloaded(page, 5)
    await expect(status(page).getByText("Build #128 on main")).toBeVisible()
  })

  test("A failure's wait is drawn at random, full jitter, from the interval up", async ({
    page,
  }) => {
    await open(page)
    await page.evaluate(() => {
      Math.random = () => 0
    })
    await page.route("**/examples/build-status", (route) =>
      route.fulfill({ status: 503, contentType: "text/html", body: "Down" }),
    )
    await page.clock.runFor(POLL)
    await expect.poll(() => polls(page)).toBe(2)
    // The lowest draw is the interval itself.
    await page.clock.runFor(POLL)
    await expect.poll(() => polls(page)).toBe(3)
  })

  test("A 503 with Retry-After holds the next reload at least that long", async ({ page }) => {
    await open(page)
    await page.evaluate(() => {
      Math.random = () => 0
    })
    await page.route("**/examples/build-status", (route) =>
      route.fulfill({
        status: 503,
        headers: { "retry-after": "60" },
        contentType: "text/html",
        body: "Down",
      }),
    )
    await page.clock.runFor(POLL)
    await expect.poll(() => polls(page)).toBe(2)
    await page.clock.runFor(59_000)
    expect(await polls(page)).toBe(2)
    await page.clock.runFor(2000)
    await expect.poll(() => polls(page)).toBe(3)
  })

  test("A reload redirected to a page without the frame visits that page", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", "WebKit's routes can't answer with a redirect")
    await open(page)
    await page.route("**/examples/build-status", (route) =>
      route.fulfill({ status: 303, headers: { location: "/components/button" } }),
    )

    await page.clock.runFor(POLL)
    await page.waitForURL(/\/components\/button$/)
    await expect(page.getByRole("heading", { name: "Button", level: 1 })).toBeVisible()
  })

  test("A marker inside the frame polls it until an answer leaves the marker out", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.importPolls = 0
      document.addEventListener("turbo:before-fetch-request", ({ target }) => {
        if (target.id === "import-status") window.importPolls++
      })
    })
    await page.clock.install()
    await visit(page, "components/lazy_frame")
    const frame = page.locator("turbo-frame#import-status")
    await frame.scrollIntoViewIfNeeded()
    await expect(frame.getByRole("status")).toHaveText(/Importing Core 2k/)
    const importPolls = () => page.evaluate(() => window.importPolls)
    expect(await importPolls()).toBe(0)

    // The frame reloads the page it is on, which now renders it done, without the marker.
    await page.route("**/components/lazy_frame*", async (route) => {
      const response = await route.fetch()
      const body = (await response.text()).replace(
        /<p([^>]*) role="status" data-lc-poll="30s">[\s\S]*?<\/p>/,
        "<p$1>Imported 1,204 cards from Core 2k</p>",
      )
      await route.fulfill({ response, body })
    })
    await page.clock.runFor(30_000)
    await expect(frame.getByText("Imported 1,204 cards from Core 2k")).toBeVisible()
    await expect(frame).not.toHaveAttribute("busy")
    expect(await importPolls()).toBe(1)

    await page.clock.runFor(120_000)
    expect(await importPolls()).toBe(1)
  })

  test("An answer without the frame is visited when the marker has data-lc-poll-visit, and fails without it", async ({
    page,
  }) => {
    await open(page)
    await page.route("**/examples/build-status", (route) =>
      route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<!DOCTYPE html><html><head><title>Build moved</title></head><body><p>Moved</p></body></html>",
      }),
    )

    // Without the opt-in an answer that didn't redirect counts as a failure; the frame stays.
    await page.clock.runFor(POLL)
    await expect.poll(() => polls(page)).toBe(2)
    await expect(status(page)).not.toHaveAttribute("busy")
    expect(await page.title()).not.toBe("Build moved")

    await status(page).evaluate((frame) => frame.setAttribute("data-lc-poll-visit", ""))
    await page.clock.runFor(POLL * 2)
    await page.waitForFunction(() => document.title === "Build moved")
  })

  test("A reload still in flight when the frame leaves the page is aborted", async ({ page }) => {
    await open(page)
    const aborted = new Promise((resolve) =>
      page.on("requestfailed", (request) => {
        if (request.url().endsWith("/examples/build-status")) resolve(request.failure().errorText)
      }),
    )
    // The answer never comes.
    await page.route("**/examples/build-status", () => {})

    await page.clock.runFor(POLL)
    await expect.poll(() => polls(page)).toBe(2)
    await expect(status(page)).toHaveAttribute("busy")
    // A visit takes the frame away while it is loading.
    await page.evaluate(() => window.Turbo.visit("/components/button"))
    await page.waitForURL(/\/components\/button$/)
    // Chromium and Firefox name an aborted request ABORTED, WebKit "cancelled".
    expect(await aborted).toMatch(/ABORTED|cancelled/i)
  })

  test("Typing in a field inside it holds it until focus leaves", async ({ page }) => {
    await open(page)
    await page.evaluate(() => {
      const input = document.createElement("input")
      input.setAttribute("aria-label", "Note")
      document.getElementById("build-status").append(input)
    })
    await status(page).getByRole("textbox", { name: "Note" }).focus()

    await page.clock.runFor(POLL * 2)
    expect(await polls(page)).toBe(1)

    await page.evaluate(() => document.activeElement.blur())
    await page.clock.runFor(10)
    await reloaded(page, 2)
  })
})
