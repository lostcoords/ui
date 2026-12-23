import { spawnSync } from "node:child_process"
import { assertSharedLayout, assertStableLayout } from "../../lib/lostcoords/ui/test/testing.mjs"
import { expect, test } from "./support.js"

test("a transient jump after a click fails even when the final position matches @LCUI-162-transient-layout-shift", async ({
  page,
  browserName,
}) => {
  await page.setContent(`
    <div id="space"></div>
    <button id="change" type="button">Change</button>
    <h1 id="heading">Activity</h1>
    <script>
      const change = document.getElementById("change")
      const space = document.getElementById("space")
      window.recentInputShift = false
      if (PerformanceObserver.supportedEntryTypes.includes("layout-shift")) {
        new PerformanceObserver((list) => {
          if (list.getEntries().some((entry) => entry.hadRecentInput)) {
            window.recentInputShift = true
          }
        }).observe({ type: "layout-shift" })
      }
      change.addEventListener("click", () => {
        space.style.height = "36px"
        requestAnimationFrame(() => requestAnimationFrame(() => {
          space.style.height = "0"
          change.dataset.settled = "true"
        }))
      })
    </script>
  `)
  const position = () =>
    page.locator("#heading").evaluate((element) => element.getBoundingClientRect().y)
  const before = await position()
  await expect(
    assertStableLayout(page, () => page.getByRole("button", { name: "Change" }).click(), {
      elements: ["#heading"],
      settle: () => expect(page.locator("#change")).toHaveAttribute("data-settled", "true"),
    }),
  ).rejects.toThrow(/#heading.*36px/)
  expect(await position()).toBe(before)
  if (browserName === "chromium") {
    await expect.poll(() => page.evaluate(() => window.recentInputShift)).toBe(true)
  }
})

test("a held response fills a reserved lazy region while its neighbors keep their positions", async ({
  page,
}) => {
  const requested = Promise.withResolvers()
  const release = Promise.withResolvers()
  await page.route("**/layout-region", async (route) => {
    requested.resolve()
    await release.promise
    await route.fulfill({ contentType: "text/plain", body: "Activity is loaded" })
  })
  await page.route("**/layout-fixture", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `
        <h1 id="heading">Project</h1>
        <button id="load" type="button">Load activity</button>
        <div id="activity" style="min-block-size: 80px">Waiting for activity</div>
        <footer id="actions">Project actions</footer>
        <script>
          const activity = document.getElementById("activity")
          document.getElementById("load").addEventListener("click", async () => {
            activity.textContent = await (await fetch("/layout-region")).text()
          })
        </script>
      `,
    }),
  )
  await page.goto("/layout-fixture")
  try {
    await assertStableLayout(
      page,
      async () => {
        await page.getByRole("button", { name: "Load activity" }).click()
        await requested.promise
        await expect(page.locator("#activity")).toHaveText("Waiting for activity")
        release.resolve()
      },
      {
        elements: ["#heading", "#actions"],
        settle: () => expect(page.locator("#activity")).toHaveText("Activity is loaded"),
      },
    )
  } finally {
    release.resolve()
  }
})

test("insertion above a scrolled list can keep the visible row while scroll compensates", async ({
  page,
}) => {
  await page.setContent(`
    <style>
      #list { block-size: 100px; overflow: auto; overflow-anchor: none }
      #list > div { block-size: 40px }
    </style>
    <div id="list" aria-label="Expenses">
      <div>First</div><div>Second</div><div id="visible">Reading this row</div>
      <div>Fourth</div><div>Fifth</div><div>Sixth</div>
    </div>
  `)
  const list = page.locator("#list")
  await list.evaluate((element) => (element.scrollTop = 80))
  const prepend = () =>
    list.evaluate((element) => {
      const row = document.createElement("div")
      row.textContent = "New expense"
      element.prepend(row)
      element.scrollTop += row.offsetHeight
    })
  await assertStableLayout(page, prepend, { elements: ["#visible"], scroll: false })
  expect(await list.evaluate((element) => element.scrollTop)).toBe(120)
  await expect(
    assertStableLayout(page, prepend, { elements: ["#visible"], scroll: "#list" }),
  ).rejects.toThrow(/#list scroll.*40px/)
})

test("the Capybara assertion runs the same sampler", async ({ browserName }) => {
  test.skip(browserName !== "chromium", "the Ruby fixture launches its own Chromium")
  const run = spawnSync(
    "bundle",
    ["exec", "ruby", "-Ilib", "test/browser/interaction_layout/layout_assertions_run.rb"],
    { encoding: "utf8" },
  )
  expect(run.status, `${run.stdout}\n${run.stderr}`).toBe(0)
  expect(run.stdout).toMatch(/1 runs, \d+ assertions, 0 failures, 0 errors, 0 skips/)
})

test("sibling pages share selected edges even when content heights differ", async ({ page }) => {
  const anchors = { main: ["left", "right"], h1: ["top"] }
  await page.route("**/siblings/*", (route) => {
    const name = route.request().url().split("/").pop()
    const inset = { first: 8, second: 9, shifted: 13 }[name]
    return route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><main style="padding-top:${inset}px"><h1>${name}</h1>${"more ".repeat(inset)}</main>`,
    })
  })
  const visit = (name) => () => page.goto(`/siblings/${name}`)
  await visit("first")()
  await assertSharedLayout(page, visit("second"), { anchors })
  await expect(
    assertSharedLayout(page, visit("shifted"), { anchors, tolerance: 2 }),
  ).rejects.toThrow(/second .*shifted: h1 top changed by 4px .*tolerance 2px/)
})

test("shared layout rejects missing anchors and mismatched viewports", async ({ page }) => {
  const anchors = { main: ["left"], h1: ["top"] }
  await page.setContent("<main><h1>First</h1></main>")
  await expect(
    assertSharedLayout(page, () => page.setContent("<h1>Second</h1>"), { anchors }),
  ).rejects.toThrow(/expected one visible main, found 0/)
  await page.setViewportSize({ width: 390, height: 700 })
  await expect(
    assertSharedLayout(page, () => page.setViewportSize({ width: 320, height: 700 }), {
      anchors: { h1: ["top"] },
    }),
  ).rejects.toThrow(/different viewports .*390×700 .*320×700/)
})

test("the default page check allows wrapping and catches a shifted header", async ({ page }) => {
  const render = (top, title) =>
    page.setContent(
      `<main class="lc-page"><header style="padding:4px; margin-top:${top}px">${title}</header></main>`,
    )
  await render(12, "Directory")
  await assertSharedLayout(page, () => render(12, "Article<br>title"))
  await expect(assertSharedLayout(page, () => render(16, "Settings"))).rejects.toThrow(
    ".lc-page > header top changed by 4px",
  )
})

test("shared layout measures the one visible responsive header", async ({ page }) => {
  const render = (mobile) =>
    page.setContent(`<main class="lc-page">
    <header ${mobile ? "hidden" : ""}>Full header</header>
    <header ${mobile ? "" : "hidden"}>Compact header</header></main>`)
  await render(false)
  await assertSharedLayout(page, () => render(true))
  await expect(
    assertSharedLayout(page, () =>
      page
        .locator("header")
        .first()
        .evaluate((el) => {
          el.hidden = false
        }),
    ),
  ).rejects.toThrow(/found 2/)
})
