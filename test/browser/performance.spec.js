// Work budgets: how much of the page the browser restyles and lays out when something happens on
// it. A time depends on the machine and the run; these counts don't, so a change that makes a
// component cost more fails here in CI, on the first run, wherever it runs. Each budget is the kit's
// cost today, or a ceiling far under what the old cost was. Raise one only when the new cost buys
// something, and say what in the commit.
//
// Chromium's trace counts the work: a restyle names how many elements it recomputed, and a restyle
// or layout that a script forced by reading the page (getBoundingClientRect, offsetHeight,
// getComputedStyle after a write) carries that script's stack. Only forced work whose stack passes
// through a kit module counts against a component: Turbo and the docs site's own controllers force
// some too.
//
// The docs' Performance guide (/performance) explains each rule these hold. To see where a cost comes from, run one test
// with --trace on and open the trace, or use the perf-pass harness for times.
import { COMPONENT_PAGES, expect, ready, settled, test, visit } from "./support.js"

test.skip(({ browserName }) => browserName !== "chromium", "Chromium's trace counts the work")

const CATEGORIES = [
  "devtools.timeline",
  "disabled-by-default-devtools.timeline",
  "disabled-by-default-devtools.timeline.stack",
]
const KIT_MODULE = /\/assets\/lostcoords\/ui\//

// The restyles and layouts on the page's main thread while action runs.
async function work(page, action) {
  const browser = page.context().browser()
  await browser.startTracing(page, { categories: CATEGORIES })
  let trace
  try {
    await action()
  } finally {
    trace = await browser.stopTracing()
  }
  const events = JSON.parse(trace.toString()).traceEvents
  const frames = events.find((event) => event.name === "TracingStartedInBrowser").args.data.frames
  const pid = frames.find((frame) => frame.url === page.url())?.processId
  const thread = events.find(
    (event) =>
      event.ph === "M" &&
      event.name === "thread_name" &&
      event.args.name === "CrRendererMain" &&
      (pid === undefined || event.pid === pid),
  )
  const entry = (event) => {
    const stack = event.args.beginData?.stackTrace ?? []
    return {
      elements: event.args.elementCount ?? 0,
      forced: stack.length > 0,
      kit: stack.some((frame) => KIT_MODULE.test(frame.url)),
      where: stack.map(
        (frame) => `${frame.functionName || "(anonymous)"} ${frame.url.split("/").pop()}`,
      )[0],
    }
  }
  const mine = events.filter((event) => event.pid === thread.pid && event.tid === thread.tid)
  return {
    restyles: mine.filter((event) => event.name === "UpdateLayoutTree").map(entry),
    layouts: mine.filter((event) => event.name === "Layout").map(entry),
  }
}

const kitForced = (entries) => entries.filter((entry) => entry.forced && entry.kit)
const describe = (entries) =>
  JSON.stringify(entries.map(({ elements, where }) => ({ elements, where })))

// Waits until the page has drawn count frames.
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

// A node added to a page is restyled with its parent, and nothing else. A :has() on the root, an
// unkeyed rule over a sibling (#panel ~ *) or an inherited variable that a change resets reaches
// hundreds of elements instead (0.20.1 restyled 439 on the nav list page, which has a dock).
const NEW_NODE_BUDGET = 10
// Each adds its node, reads a style from it (the restyle that counts), and takes it away again.
const PROBES = {
  "an empty div in main": () => {
    const node = document.createElement("div")
    document.querySelector("main").append(node)
    getComputedStyle(node).color
    node.remove()
  },
  // What a Turbo stream appends: an element with classes.
  "a list item with classes in main": () => {
    const node = document.createElement("div")
    node.className = "probe-item flex gap-2"
    node.textContent = "Probe"
    document.querySelector("main").append(node)
    getComputedStyle(node).color
    node.remove()
  },
  "an element in main hidden and shown": () => {
    const node = document.querySelector("main > *")
    node.hidden = !node.hidden
    getComputedStyle(node).color
    node.hidden = !node.hidden
    getComputedStyle(node).color
  },
  "an empty div at the end of the body": () => {
    const node = document.createElement("div")
    document.body.append(node)
    getComputedStyle(node).color
    node.remove()
  },
  // The attributes the kit's own :has() rules ask about.
  "a current link and an open button in main": () => {
    const node = document.createElement("div")
    node.innerHTML =
      '<a href="#probe" data-slot="nav-link" aria-current="page">Probe</a><button type="button" data-slot="button" aria-expanded="true">Probe</button>'
    document.querySelector("main").append(node)
    getComputedStyle(node.lastChild).color
    node.remove()
  },
}

// A page at rest restyles only what it animates (a spinner, a skeleton), and with nothing animating
// it restyles in almost no frame. A requestAnimationFrame loop, a timer that writes a style or a
// variable that an animation sets on a container restyles more, in every frame.
const AT_REST_FRAMES = 30
const AT_REST_BUDGET = 5

test.describe("a component page", () => {
  for (const path of COMPONENT_PAGES) {
    test(`${path}: a node added restyles only itself, and the page at rest restyles nothing`, async ({
      page,
    }) => {
      await visit(page, path)
      // Spinners and skeletons never settle: their animations run as long as they're shown.
      await frames(page, 10)

      for (const [name, probe] of Object.entries(PROBES)) {
        const { restyles } = await work(page, () => page.evaluate(probe))
        const largest = Math.max(
          0,
          ...restyles.filter((entry) => entry.forced).map((entry) => entry.elements),
        )
        expect(largest, `${name} restyled ${largest} elements`).toBeLessThanOrEqual(NEW_NODE_BUDGET)
      }

      const animated = await page.evaluate(
        () =>
          new Set(
            document
              .getAnimations()
              .filter((animation) => animation.playState === "running")
              .filter(
                (animation) =>
                  !(window.ScrollTimeline && animation.timeline instanceof ScrollTimeline),
              )
              .map((animation) => animation.effect.target)
              .filter((target) => target.checkVisibility()),
          ).size,
      )
      const { restyles } = await work(page, () => frames(page, AT_REST_FRAMES))
      const busy = restyles.filter((entry) => entry.elements > animated)
      expect(
        busy.length,
        `${AT_REST_FRAMES} frames at rest, with ${animated} elements animating, restyled: ${describe(busy)}`,
      ).toBeLessThanOrEqual(animated ? 0 : AT_REST_BUDGET)
    })
  }
})

// Each interaction's budget: layouts the kit forces while it runs, and the most elements any one
// restyle reaches. A forced layout comes from a read after a write; reading everything first and
// computing the rest keeps an open at the one layout that showing the panel costs (0.20's menus
// forced eight). restyled is left out where the browser restyles the page by design: a modal dialog makes
// everything behind it inert.
const INTERACTIONS = [
  {
    name: "A menu opens",
    path: "components/menu",
    target: (page) => page.getByRole("button", { name: "Project actions", exact: true }),
    act: "click",
    shown: (page) => page.getByRole("menu"),
    layouts: 1,
    restyled: 50,
  },
  {
    name: "A popover opens",
    path: "components/popover",
    target: (page) => page.getByRole("button", { name: "Project details", exact: true }),
    act: "click",
    shown: (page) => page.getByRole("dialog", { name: "Design system" }),
    layouts: 1,
    restyled: 50,
  },
  {
    name: "A tooltip shows",
    path: "components/tooltip",
    target: (page) => page.locator("main .lc-tooltip").first(),
    act: "hover",
    shown: (page) => page.locator("main .lc-tooltip [popover]:popover-open").first(),
    layouts: 3,
    restyled: 50,
  },
  {
    name: "A dialog opens",
    path: "components/dialog",
    target: (page) => page.getByRole("button", { name: "New project", exact: true }),
    act: "click",
    shown: (page) => page.getByRole("dialog", { name: "Create project" }),
    layouts: 1,
  },
  {
    name: "A toast shows",
    path: "components/toast",
    target: (page) => page.getByRole("button", { name: "Save project" }),
    act: "click",
    shown: (page) => page.locator("#lc-toast-live-polite"),
    layouts: 1,
    restyled: 50,
  },
  {
    name: "A tab is chosen",
    path: "components/tabs",
    target: (page) => page.locator("#example-0 [role=tab]").nth(1),
    act: "click",
    shown: (page) =>
      page.locator("#example-0 [role=tab]").nth(1).and(page.locator("[aria-selected=true]")),
    layouts: 0,
    restyled: 50,
  },
  {
    name: "Arrow keys move between tabs",
    path: "components/tabs",
    target: (page) => page.locator("#example-0 [role=tab][aria-selected=true]"),
    act: "ArrowRight",
    shown: (page) => page.locator("#example-0 [role=tab]").nth(1).and(page.locator(":focus")),
    layouts: 0,
    restyled: 50,
  },
  {
    name: "A toggle is pressed",
    path: "components/toggle",
    target: (page) => page.locator("main [aria-pressed=false]").first(),
    act: "click",
    layouts: 0,
    restyled: 50,
  },
  {
    name: "A copy button copies",
    path: "components/copy_button",
    target: (page) => page.locator("#example-1 [data-example-preview] .lc-copy").first(),
    act: "click",
    // Headless Chromium asks before a page writes to the clipboard.
    prepare: (page) =>
      page.evaluate(() =>
        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value: { writeText: async () => {} },
        }),
      ),
    shown: (page) =>
      page.locator("#example-1 [data-example-preview] .lc-copy[data-state=copied]").first(),
    layouts: 0,
    restyled: 50,
  },
  {
    name: "A collapsible opens",
    path: "components/collapsible",
    target: (page) =>
      page.locator("[data-example-preview] details.lc-collapsible:not([open]) > summary").first(),
    act: "click",
    shown: (page) => page.locator("[data-example-preview] details.lc-collapsible[open]").first(),
    layouts: 0,
    restyled: 50,
  },
  // A selectable table of 500 rows: one row's checkbox restyles that row and the bar, never the
  // table; the controller writes only what differs and reads no layout.
  {
    name: "A row of a 500-row table is selected",
    path: "components/table",
    prepare: (page) => page.evaluate(growSelectableTable, 500),
    target: (page) =>
      page.locator("#example-2 [data-example-preview] tbody tr").nth(250).getByRole("checkbox"),
    act: "click",
    shown: (page) => page.locator("#example-2 [data-slot=table-bar]:not([hidden])"),
    layouts: 0,
    restyled: 50,
  },
  // Selecting all restyles each row's own eight elements and nothing past them: Chromium
  // restyles a row's cells whenever the row's style changes, even in a bare <table>. 4,100 is
  // 500 rows of eight, the header and the bar; a rule that reached the table's other rows, or the
  // page, would go past it.
  {
    name: "Every row of a 500-row table is selected",
    path: "components/table",
    prepare: (page) => page.evaluate(growSelectableTable, 500),
    target: (page) =>
      page.locator("#example-2 [data-example-preview]").getByRole("checkbox", {
        name: "Select all rows",
      }),
    act: "click",
    shown: (page) => page.locator("#example-2 [data-slot=table-bar]:not([hidden])"),
    layouts: 0,
    restyled: 4100,
  },
  // A new theme restyles every element by design; what it costs past that is a layout.
  {
    name: "The theme switches",
    path: "components/theme",
    target: (page) =>
      page.locator("main [data-lc-theme-switcher] label").filter({ hasText: "Dark" }).first(),
    act: "click",
    shown: (page) => page.locator("html[data-theme=dark]"),
    layouts: 0,
  },
  {
    name: "A combobox opens on its chosen option",
    path: "components/combobox",
    target: (page) => page.locator("input[role=combobox]").first(),
    act: "ArrowDown",
    shown: (page) => page.locator(".lc-combobox-panel:popover-open [data-highlighted]"),
    layouts: 1,
    restyled: 50,
  },
  // Opening the picker lays out its catalog's first sections to place the panel and the current
  // tab; ten is what it costs today, and a lower count is a welcome change to this number.
  {
    name: "The emoji picker opens",
    path: "components/emoji",
    target: (page) => page.locator("[data-slot=emoji-picker-trigger]").first(),
    act: "click",
    shown: (page) => page.locator("dialog.lc-picker-panel[open]:not([data-closing])"),
    layouts: 10,
  },
]

// Fills the row selection example's table to count rows, each with its own value, and resolves
// once the lc-table controller has counted them.
function growSelectableTable(count) {
  const body = document.querySelector("#example-2 [data-example-preview] tbody")
  const template = body.firstElementChild
  const rows = []
  for (let index = body.children.length; index < count; index++) {
    const row = template.cloneNode(true)
    row.querySelector("input").value = `row-${index}`
    rows.push(row)
  }
  body.append(...rows)
  return new Promise(requestAnimationFrame)
}

test.describe("an interaction", () => {
  for (const { name, path, target, act, prepare, shown, layouts, restyled } of INTERACTIONS) {
    test(`${name}: ${layouts} forced layout${layouts === 1 ? "" : "s"} at most${restyled ? `, no restyle past ${restyled} elements` : ""}`, async ({
      page,
    }) => {
      await visit(page, path)
      await prepare?.(page)
      const element = target(page)
      await element.scrollIntoViewIfNeeded()
      await settled(page)
      const box = await element.boundingBox()
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
      // The pointer arrives first, so its hover styles aren't counted as the interaction's.
      if (act === "hover") await page.mouse.move(1, 1)
      else if (act === "click") await page.mouse.move(x, y)
      else await element.focus()
      await settled(page)
      await frames(page, 2)

      const result = await work(page, async () => {
        if (act === "click") {
          await page.mouse.down()
          await page.mouse.up()
        } else if (act === "hover") {
          await page.mouse.move(x, y, { steps: 2 })
        } else {
          await page.keyboard.press(act)
        }
        if (shown) await expect(shown(page)).toBeVisible()
        await settled(page)
        await frames(page, 2)
      })

      const forced = kitForced(result.layouts)
      expect(forced.length, `forced layouts: ${describe(forced)}`).toBeLessThanOrEqual(layouts)
      if (restyled) {
        const largest = Math.max(0, ...result.restyles.map((entry) => entry.elements))
        expect(largest, `the largest restyle reached ${largest} elements`).toBeLessThanOrEqual(
          restyled,
        )
      }
    })
  }
})

// A phone sheet opens as a modal dialog, which restyles the whole page once: the browser makes
// everything behind it inert. Then lc-sheet pins it to the screen's height and measures it for its
// detent, and that read restyles the sheet alone. The height it pins is a variable on the sheet,
// and an inherited one restyled every element in it (wariwari's form: 565). The same holds as the
// sheet follows a resize.
const SHEET_RESTYLED = 5
test.describe("a sheet on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test(`opens and follows a resize with no restyle past ${SHEET_RESTYLED} elements after the page's`, async ({
    page,
  }) => {
    await visit(page, "components/dialog")
    const trigger = page.getByRole("button", { name: "Open notes" })
    await trigger.scrollIntoViewIfNeeded()
    await settled(page)
    const box = await trigger.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await frames(page, 2)

    const opening = await work(page, async () => {
      await page.mouse.down()
      await page.mouse.up()
      await expect(page.getByRole("dialog", { name: "Notes" })).toBeVisible()
      await settled(page)
      await frames(page, 2)
    })
    // The first is showModal's.
    const [, ...placing] = kitForced(opening.restyles)
    const largest = Math.max(0, ...placing.map((entry) => entry.elements))
    expect(largest, `placing the sheet restyled: ${describe(placing)}`).toBeLessThanOrEqual(
      SHEET_RESTYLED,
    )
    // showModal's, and the one measuring the sheet's height.
    const layouts = kitForced(opening.layouts)
    expect(layouts.length, `forced layouts: ${describe(layouts)}`).toBeLessThanOrEqual(2)

    const resizing = await work(page, async () => {
      await page.setViewportSize({ width: 390, height: 700 })
      await frames(page, 2)
    })
    const following = kitForced(resizing.restyles)
    expect(
      Math.max(0, ...following.map((entry) => entry.elements)),
      `following the resize restyled: ${describe(following)}`,
    ).toBeLessThanOrEqual(SHEET_RESTYLED)
  })
})

// A Turbo visit replaces the body, and the new one is restyled whole once: the first read pays for
// it. A docked nav list and an lc_dock keep the page's room in html[data-lc-dock], which sets an
// inherited variable, so a change to it restyles the whole page again. The old page's docks let go
// and the new page's take hold in one swap, so the root keeps its value: 0.21 removed it and set it
// twice on every visit and Back, and lc-nav's next read restyled the whole page a second time
// (wariwari: 908 elements).
test.describe("a Turbo visit to a page with a dock", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test(`restyles the page once, and leaves the root's dock room as it was`, async ({ page }) => {
    await visit(page, "blocks/section_tabs/preview")
    await page.evaluate(() => {
      window.dockRoomChanges = []
      new MutationObserver((records) => window.dockRoomChanges.push(...records)).observe(
        document.documentElement,
        { attributes: true, attributeFilter: ["data-lc-dock"] },
      )
    })
    await settled(page)

    const turbo = (go) =>
      work(page, async () => {
        await page.evaluate(
          (go) =>
            new Promise((done) => {
              document.addEventListener("turbo:load", done, { once: true })
              if (go === "back") history.back()
              else window.Turbo.visit(`${location.pathname}?again`)
            }),
          go,
        )
        await ready(page)
        await frames(page, 2)
      })
    for (const go of ["visit", "back"]) {
      const { restyles } = await turbo(go)
      const [, ...again] = kitForced(restyles).filter((entry) => entry.elements > NEW_NODE_BUDGET)
      expect(again, `${go}: the page restyled whole again in ${describe(again)}`).toEqual([])
    }
    expect(await page.evaluate(() => window.dockRoomChanges.length)).toBe(0)
  })
})

// Turbo writes the new page's lang and dir on <html> at every page render: a visit, Back from its
// cache and a page-refresh morph. Chromium restyles every element for a lang or dir write, even of
// the value the root has, and the next read or frame pays: as Turbo is about to swap the body,
// lc-scroll-keeper's read restyled the whole outgoing page once more on every visit and Back
// (0.21), and a morph of an unchanged page restyled all of it for nothing. The kit skips a write of
// the same value (helpers/root_language): a visit and Back restyle the whole page once, the new
// one, and a morph doesn't. Any restyle counts here, forced or in a frame: which one pays depends
// on whether a frame runs before the next read.
test.describe("Turbo writing the root's lang and dir", () => {
  const WHOLE_PAGE = { visit: 1, back: 1, morph: 0 }

  test("restyles nothing when they hold the new page's values", async ({ page }) => {
    await visit(page, "components/dialog")
    await page.evaluate(() => document.documentElement.setAttribute("dir", "ltr"))
    await settled(page)
    // More than half the page's elements is the page restyled whole.
    const half = (await page.evaluate(() => document.getElementsByTagName("*").length)) / 2
    const whole = (restyles) => restyles.filter((entry) => entry.elements > half)

    const same = await work(page, () =>
      page.evaluate(() => {
        const root = document.documentElement
        root.setAttribute("lang", root.lang)
        root.setAttribute("dir", root.dir)
        getComputedStyle(document.body).color
      }),
    )
    expect(whole(same.restyles), "the same lang and dir restyled the page").toEqual([])
    await page.evaluate(() => document.documentElement.removeAttribute("dir"))

    for (const go of Object.keys(WHOLE_PAGE)) {
      const { restyles } = await work(page, async () => {
        await page.evaluate(
          (go) =>
            new Promise((done) => {
              document.addEventListener(go === "morph" ? "turbo:morph" : "turbo:load", done, {
                once: true,
              })
              if (go === "back") history.back()
              else if (go === "morph") window.Turbo.session.refresh(location.href)
              else window.Turbo.visit(`${location.pathname}?again`)
            }),
          go,
        )
        await ready(page)
        await frames(page, 2)
      })
      expect(
        whole(restyles).length,
        `${go} restyled the whole page in ${describe(whole(restyles))}`,
      ).toBeLessThanOrEqual(WHOLE_PAGE[go])
    }
  })
})
