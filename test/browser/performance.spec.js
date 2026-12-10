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
import { readdirSync } from "node:fs"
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

// Each probe's node restyles only itself, and the page at rest only what it animates.
async function probeAndRest(page) {
  // Spinners and skeletons never settle: their animations run as long as they're shown. A main
  // thread animation (an off-screen skeleton's pulse) is restyled in each frame, and in a probe's
  // restyle when it falls due: the probes run with them held, and the page at rest counts them.
  await frames(page, 10)
  await page.evaluate(() => {
    window.lcHeld = document
      .getAnimations()
      .filter((animation) => animation.playState === "running")
      .filter(
        (animation) => !(window.ScrollTimeline && animation.timeline instanceof ScrollTimeline),
      )
    for (const animation of window.lcHeld) animation.pause()
  })
  await frames(page, 2)

  for (const [name, probe] of Object.entries(PROBES)) {
    const { restyles } = await work(page, () => page.evaluate(probe))
    const largest = Math.max(
      0,
      ...restyles.filter((entry) => entry.forced).map((entry) => entry.elements),
    )
    expect(largest, `${name} restyled ${largest} elements`).toBeLessThanOrEqual(NEW_NODE_BUDGET)
  }
  await page.evaluate(() => {
    for (const animation of window.lcHeld) animation.play()
  })
  await frames(page, 2)

  const animated = await page.evaluate(
    () =>
      new Set(
        document
          .getAnimations()
          .filter((animation) => animation.playState === "running")
          .filter(
            (animation) => !(window.ScrollTimeline && animation.timeline instanceof ScrollTimeline),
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
}

test.describe("a component page", () => {
  for (const path of COMPONENT_PAGES) {
    test(`${path}: a node added restyles only itself, and the page at rest restyles nothing`, async ({
      page,
    }) => {
      await visit(page, path)
      await probeAndRest(page)
    })
  }
})

// A page of 60 copies of one example (the docs' /stress/<unit>, a bare page with the kit's
// stylesheet and scripts): what a component costs where a page repeats it. A repeated component
// is a delegated listener or one observer for the page, not a Stimulus controller per copy, unless
// it holds state of its own that it can't keep in its markup: a carousel (its slide observer and
// the slide it shows) and a combobox (its listbox, its popover and what was typed) take one each,
// and the 60-row table one for the table, none per row. Each copy's node restyles only itself and
// the page at rest restyles only what animates, as on a component page.
const STRESS_PAGES = readdirSync(new URL("../../docs/stress/", import.meta.url))
  .filter((file) => file.endsWith(".html"))
  .map((file) => file.slice(0, -".html".length))
  .sort()
const STRESS_CONTROLLERS = { carousel: 60, combobox: 60, table_rows: 1 }

test.describe("a page of 60 copies", () => {
  for (const unit of STRESS_PAGES) {
    const controllers = STRESS_CONTROLLERS[unit] ?? 0
    test(`${unit}: ${controllers} controller${controllers === 1 ? "" : "s"}, a node added restyles only itself, and the page at rest restyles nothing`, async ({
      page,
    }) => {
      await visit(page, `stress/${unit}`)
      expect(
        await page.evaluate(() =>
          window.Stimulus.controllers
            .filter((controller) => document.getElementById("stress").contains(controller.element))
            .map((controller) => controller.identifier),
        ),
      ).toHaveLength(controllers)
      await probeAndRest(page)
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
  // One panel for a list of cards (lc_popover_trigger_attributes): it opens beside the card pressed,
  // filled for it in lc-popover:before-open, for the one layout of any popover.
  {
    name: "A popover a list of cards shares opens",
    path: "components/popover",
    target: (page) =>
      page.getByRole("button", { name: "Photo credit for Glitch Coffee", exact: true }),
    act: "click",
    shown: (page) => page.getByRole("dialog", { name: "Photo credit" }),
    layouts: 1,
    restyled: 50,
  },
  // lc_toggle_to flips its chip as its form submits; the stand-in saves it.
  {
    name: "A toggle the server keeps flips as it submits",
    path: "components/toggle",
    target: (page) => page.locator("#example-4").getByRole("button", { name: "Wants to go" }),
    act: "click",
    shown: (page) =>
      page.locator("#example-4").getByRole("button", { name: "Wants to go", pressed: true }),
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
  // 0.23's toggle: one press, the same restyle, and its pressed state written with the theme.
  {
    name: "The theme toggles",
    path: "components/theme",
    target: (page) => page.locator("main button[data-lc-theme-switcher=toggle]").first(),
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

  // 0.22's. Pagination has none: its pages are links.
  //
  // Live validation: the answer morphs the touched field's error in, and the form reads nothing.
  {
    name: "Live validation answers a field",
    path: "components/field",
    before: (page) => page.route("**/projects", answerValidation),
    prepare: (page) => validating(page).getByLabel("Email").fill("nope"),
    target: (page) => validating(page).getByLabel("Email"),
    act: (page) => validating(page).getByLabel("Name").focus(),
    via: "keyboard",
    shown: (page) => validating(page).locator("[data-slot=field-error]"),
    layouts: 0,
    restyled: 50,
  },
  {
    name: "A change marks a form with unsaved changes",
    path: "components/field",
    target: (page) => page.locator("form[data-lc-warn-unsaved][data-lc-draft]").getByLabel("Name"),
    act: "a",
    shown: (page) => page.locator("form[data-lc-warn-unsaved][data-lc-draft][data-lc-dirty]"),
    layouts: 0,
    restyled: 50,
  },
  // A hotkey reads one style, the matching button's (checkVisibility), and nothing else.
  {
    name: "A hotkey presses its button",
    path: "components/hotkeys",
    act: (page) => page.keyboard.press("b"),
    shown: (page) =>
      page.getByRole("button", { name: "Bold" }).and(page.locator("[aria-pressed=true]")),
    layouts: 0,
    restyled: 50,
  },
  // Selecting every matching row writes the toggle, the field and the count: no row changes.
  {
    name: "Every matching row is selected",
    path: "components/table",
    prepare: async (page) => {
      const example = page.locator("#example-3 [data-example-preview]")
      await example.getByRole("checkbox", { name: "Select all rows" }).click()
      await expect(example.getByRole("button", { name: "Select all 248" })).toBeVisible()
    },
    target: (page) =>
      page
        .locator("#example-3 [data-example-preview]")
        .getByRole("button", { name: "Select all 248" }),
    act: "click",
    shown: (page) => page.locator("#example-3 [data-slot=table-matching][aria-pressed=true]"),
    layouts: 0,
    restyled: 50,
  },
  // A modal dialog: the page behind it is restyled whole by design.
  {
    name: "? opens the hotkeys dialog",
    path: "components/hotkeys",
    act: (page) => page.keyboard.press("?"),
    shown: (page) => page.locator("dialog#lc-hotkeys"),
    layouts: 1,
  },
  {
    name: "A held row moves one place from the keyboard",
    path: "components/reorder",
    prepare: async (page) => {
      await page.locator("#example-0").getByRole("button", { name: "Move Aiko Tanaka" }).focus()
      await page.keyboard.press("Space")
      await expect(page.locator("#example-0 [data-grabbed]")).toHaveCount(1)
    },
    act: (page) => page.keyboard.press("ArrowDown"),
    shown: (page) => reorderStatus(page, "#example-0", "moved to position 2"),
    layouts: 0,
    restyled: 50,
  },
  // The drag reads every row's box once, as it starts, and then only writes transforms. Near the
  // edge of what scrolls the list it scrolls in a frame loop, whose first scroll lays out the rows
  // the drag just lifted: one layout a drag, never one a frame. data-dragging on the list restyles
  // its rows, twelve in the play queue.
  {
    name: "A row is dragged past two others",
    path: "components/reorder",
    target: (page) => page.locator("#example-0").getByRole("button", { name: "Move Aiko Tanaka" }),
    via: "pointer",
    act: async (page, { x }) => {
      const row = await page.locator("#example-0 [data-slot=reorder-item]").nth(2).boundingBox()
      await page.mouse.down()
      await page.mouse.move(x, row.y + row.height * 0.75, { steps: 12 })
      await page.mouse.up()
    },
    shown: (page) => reorderStatus(page, "#example-0", "dropped at position 3"),
    layouts: 1,
    restyled: 60,
  },
  {
    name: "A row held at the edge of its scroller scrolls the list",
    path: "components/reorder",
    target: (page) => page.locator("#example-1").getByRole("button", { name: "Move So What" }),
    via: "pointer",
    act: async (page, { x }) => {
      const scroller = page.locator("#example-1 .overflow-y-auto")
      const edge = await scroller.boundingBox()
      await page.mouse.down()
      await page.mouse.move(x, edge.y + edge.height - 4, { steps: 12 })
      await expect
        .poll(() => scroller.evaluate((element) => element.scrollTop))
        .toBeGreaterThan(200)
      await page.mouse.up()
    },
    layouts: 1,
    restyled: 120,
  },
  // A snap sheet's rest is its own (an uninherited custom property), so a step restyles the
  // sheet and its body, not the rows in it. The press is a drag that measures only once it moves.
  {
    name: "A snap sheet steps to its next rest from its handle",
    path: "components/snap_sheet",
    target: (page) => page.locator("#example-0-sheet [data-slot=snap-sheet-handle]"),
    act: "click",
    shown: (page) => page.locator("#example-0-sheet[data-snap=half]"),
    layouts: 0,
    restyled: 50,
  },
  // The drag reads every rest and where the sheet is in one layout on its first move, then only
  // writes a transform a move.
  {
    name: "A snap sheet is dragged to its next rest",
    path: "components/snap_sheet",
    target: (page) => page.locator("#example-0-sheet [data-slot=snap-sheet-handle]"),
    via: "pointer",
    act: async (page, { x, y }) => {
      await page.mouse.down()
      await page.mouse.move(x, y - 280, { steps: 10 })
      await page.mouse.up()
    },
    shown: (page) => page.locator("#example-0-sheet[data-snap=full]"),
    layouts: 1,
    restyled: 50,
  },
  // Along a line the drag reads every chip's box and the line's gap once, as it starts, and then
  // only writes transforms; it never scrolls.
  {
    name: "A chip is dragged along its line",
    path: "components/reorder",
    target: (page) =>
      page.locator('#example-2 [id$="-jitendex-languages"]').getByRole("button", {
        name: "Move English",
      }),
    via: "pointer",
    act: async (page, { y }) => {
      const chip = await page
        .locator('#example-2 [id$="-jitendex-languages"] [data-slot=reorder-item]')
        .nth(2)
        .boundingBox()
      await page.mouse.down()
      await page.mouse.move(chip.x + chip.width * 0.7, y, { steps: 12 })
      await page.mouse.up()
    },
    shown: (page) => reorderStatus(page, "#example-2", "English dropped"),
    layouts: 0,
    restyled: 50,
  },
  // Next reads where the next slide starts (offsetLeft) before it scrolls: the press's own focus
  // and :active styles are what that read lays out.
  {
    name: "A carousel moves to its next slide",
    path: "components/carousel",
    target: (page) => page.locator("#example-0").getByRole("button", { name: "Next slide" }),
    act: "click",
    shown: (page) => carouselStatus(page, "2 of 5"),
    layouts: 1,
    restyled: 50,
  },
  // An arrow key in the row: the same read before the scroll, and the slides that leave the view
  // turn inert as the observer says so.
  {
    name: "An arrow key moves a carousel to its next slide",
    path: "components/carousel",
    target: (page) => page.locator("#example-0 [data-slot=carousel-viewport]"),
    act: "ArrowRight",
    shown: (page) => carouselStatus(page, "2 of 5"),
    layouts: 1,
    restyled: 50,
  },
  // A thumbnail opens the dialog and its carousel at that photo. The row isn't laid out when the
  // press asks for the photo, so the carousel waits for its observer instead of measuring: the one
  // forced layout is the dialog's own, as for any dialog. The modal makes the page behind it inert.
  {
    name: "A thumbnail opens a photo viewer at its photo",
    path: "components/carousel",
    target: (page) =>
      page.locator("#example-2").getByRole("button", { name: "The quiet room upstairs" }),
    act: "click",
    shown: (page) =>
      page.locator("#example-2-photos [data-slot=carousel-counter]").getByText("4 / 5"),
    layouts: 1,
  },
  {
    name: "A carousel moves to its previous slide",
    path: "components/carousel",
    prepare: async (page) => {
      await page.locator("#example-0").getByRole("button", { name: "Next slide" }).click()
      await expect(carouselStatus(page, "2 of 5")).toBeVisible()
    },
    target: (page) => page.locator("#example-0").getByRole("button", { name: "Previous slide" }),
    act: "click",
    shown: (page) => carouselStatus(page, "1 of 5"),
    layouts: 1,
    restyled: 50,
  },
  {
    name: "A tag input adds a chip",
    path: "components/tag_input",
    prepare: (page) => page.getByRole("combobox", { name: "Tags" }).fill("Terrace"),
    target: (page) => page.getByRole("combobox", { name: "Tags" }),
    act: "Enter",
    shown: (page) => page.locator("#example-0 [data-slot=tag-input-text]").getByText("Terrace"),
    layouts: 0,
    restyled: 50,
  },
  {
    name: "A tag input removes a chip",
    path: "components/tag_input",
    target: (page) => page.getByRole("combobox", { name: "Tags" }),
    act: "Backspace",
    shown: (page) => page.locator("#example-0 [data-slot=tag-input-status]").getByText("Quiet"),
    layouts: 0,
    restyled: 50,
  },
  {
    name: "A rating's star is chosen",
    path: "components/rating",
    target: (page) => page.locator("#example-0 [data-slot=rating-star]").nth(1),
    act: "click",
    shown: (page) =>
      page
        .locator("#example-0")
        .getByRole("radio", { name: "2 stars", exact: true })
        .and(page.locator(":checked")),
    layouts: 0,
    restyled: 50,
  },
  // The page starts scrolled past the app header's threshold, whose flip restyles the header.
  {
    name: "An infinite list appends its next page",
    path: "components/infinite_scroll",
    before: (page) => page.setViewportSize({ width: 1024, height: 400 }),
    prepare: (page) => scrollPast(page),
    act: (page) =>
      page.locator("#changelog > [data-slot=infinite-scroll-next]").scrollIntoViewIfNeeded(),
    shown: (page) => page.locator("#changelog > [data-slot=infinite-scroll-items] > li").nth(15),
    layouts: 0,
    restyled: 50,
  },
  // start: :manual: the press loads the page, and focus moves to its first item. Focus scrolls that
  // item into view, which reads its place once, after the items are in.
  {
    name: "A manual infinite list's link loads its next page",
    path: "components/infinite_scroll",
    before: (page) => page.setViewportSize({ width: 1024, height: 400 }),
    prepare: (page) => page.locator("#release-notes-next").scrollIntoViewIfNeeded(),
    target: (page) => page.locator("#release-notes-next > a"),
    act: "click",
    shown: (page) =>
      page.locator("#release-notes > [data-slot=infinite-scroll-items] > li").nth(15),
    layouts: 1,
    restyled: 50,
  },
  // Its interval made 1s for the test, and 15s again once it has reloaded.
  {
    name: "A polled frame reloads",
    path: "components/lazy_frame",
    prepare: async (page) => {
      const status = page.locator("turbo-frame#build-status")
      await status.scrollIntoViewIfNeeded()
      await expect(status.getByText("Build #128 on main")).toBeVisible()
      await expect(status).not.toHaveAttribute("busy")
      await page.evaluate(() => {
        window.polls = 0
        const frame = document.getElementById("build-status")
        frame.addEventListener("turbo:frame-load", () => {
          window.polls++
          frame.dataset.lcPoll = "15s"
        })
        frame.dataset.lcPoll = "1s"
        // The poller looks at its frames again on any of the events it follows.
        document.dispatchEvent(new Event("visibilitychange"))
      })
    },
    act: async (page) => {
      await expect.poll(() => page.evaluate(() => window.polls)).toBe(1)
      await expect(page.locator("turbo-frame#build-status")).not.toHaveAttribute("busy")
    },
    settle: "[data-slot=app-header]",
    layouts: 0,
    restyled: 50,
  },
  // The docs' stand-in answers after 800ms; the form is pending until then.
  {
    name: "A form saves itself as a switch changes",
    path: "components/field",
    target: (page) => page.locator("#example-8").getByRole("switch"),
    act: async (page) => {
      await page.mouse.down()
      await page.mouse.up()
      await expect(page.locator("#example-8 form[data-lc-pending]")).toBeVisible()
      await expect(page.locator("#example-8 form[data-lc-pending]")).toHaveCount(0)
    },
    via: "pointer",
    layouts: 0,
    restyled: 50,
  },
  // Leaving the field sends it; typing sent nothing.
  {
    name: "A form saves itself as a field is left",
    path: "components/field",
    prepare: (page) => savedOnChange(page).getByLabel("City").fill("Osaka"),
    target: (page) => savedOnChange(page).getByLabel("City"),
    act: async (page) => {
      await page.keyboard.press("Tab")
      await expect(savedOnChange(page).and(page.locator("[data-lc-pending]"))).toBeVisible()
      await expect(savedOnChange(page).and(page.locator("[data-lc-pending]"))).toHaveCount(0)
    },
    via: "keyboard",
    layouts: 0,
    restyled: 50,
  },
  // Cancel in a dialog whose form has changes opens lc_confirm_dialog over it, a modal, which
  // restyles the page behind it by design.
  {
    name: "A dialog with unsaved changes asks before it closes",
    path: "components/field",
    prepare: async (page) => {
      await page.getByRole("button", { name: "Rename project" }).click()
      await renameDialog(page).getByLabel("Project name").fill("Atlas 2")
    },
    target: (page) => renameDialog(page).getByRole("button", { name: "Cancel" }),
    act: "click",
    shown: (page) => page.locator("#lc-confirm"),
    layouts: 1,
  },
  // The stand-in answers with a 503: the note is put back, and the request toast that says so is
  // the one layout (A toast shows).
  {
    name: "An optimistic form sets its attributes and puts them back",
    path: "components/field",
    target: (page) => page.locator("#example-9").getByRole("button", { name: "Archive" }),
    act: async (page) => {
      await page.mouse.down()
      await page.mouse.up()
      await expect(page.locator("#example-9-note[data-archived]")).toBeVisible()
      await expect(page.locator("#example-9-note[data-archived]")).toHaveCount(0)
    },
    via: "pointer",
    layouts: 1,
    restyled: 50,
  },
  // The crop moves its photo with a transform, and reads the stage's size only as it opens.
  {
    name: "The avatar crop pans its photo",
    path: "components/avatar_upload",
    prepare: async (page) => {
      await pickPhoto(page)
      await page.keyboard.press("+")
    },
    target: (page) => cropStage(page),
    via: "pointer",
    act: async (page, { x, y }) => {
      await page.mouse.down()
      await page.mouse.move(x + 40, y, { steps: 4 })
      await page.mouse.up()
    },
    layouts: 0,
    restyled: 50,
  },
  {
    name: "The avatar crop zooms with the wheel",
    path: "components/avatar_upload",
    prepare: pickPhoto,
    target: (page) => cropStage(page),
    via: "pointer",
    act: async (page) => {
      await page.mouse.wheel(0, -300)
      await expect(page.locator("#example-0 dialog").getByRole("slider")).not.toHaveValue("1")
    },
    layouts: 0,
    restyled: 50,
  },
  // A quarter turn is a transform as well.
  {
    name: "The avatar crop turns its photo",
    path: "components/avatar_upload",
    prepare: (page) => pickPhoto(page, 4),
    target: (page) =>
      cropStage(page, 4)
        .locator("xpath=ancestor::dialog")
        .getByRole("button", { name: "Rotate right" }),
    act: async (page) => {
      await page.mouse.down()
      await page.mouse.up()
      await expect(cropStage(page, 4).locator("img")).toHaveAttribute("style", /rotate\(90deg\)/)
    },
    via: "pointer",
    layouts: 0,
    restyled: 50,
  },
  // Next shows the next step and focuses it: the focus lays out the step it just showed.
  {
    name: "Form steps go to the next step",
    path: "components/stepper",
    prepare: async (page) => {
      await page.getByLabel("Email").fill("ana@example.com")
      await page.getByLabel("Password").fill("correct horse")
    },
    target: (page) => formStep(page, 0).getByRole("button", { name: "Next" }),
    act: "click",
    shown: (page) => formStep(page, 1),
    layouts: 1,
    restyled: 50,
  },
  // Next passes over the Address step while Pickup is chosen, and the Confirm step echoes the
  // answers: the focus lays out the step it showed.
  {
    name: "Form steps pass over a skipped step and echo the answers",
    path: "components/stepper",
    prepare: (page) => page.locator("#example-2").getByLabel("Pick up at the cafe").check(),
    target: (page) => orderStep(page, 0).getByRole("button", { name: "Next" }),
    act: "click",
    shown: (page) => orderStep(page, 2).getByText("None: you pick it up"),
    layouts: 1,
    restyled: 50,
  },
  {
    name: "The stepper goes back a step",
    path: "components/stepper",
    prepare: async (page) => {
      await page.getByLabel("Email").fill("ana@example.com")
      await page.getByLabel("Password").fill("correct horse")
      await page.getByLabel("Password").press("Enter")
      await expect(formStep(page, 1)).toBeVisible()
    },
    target: (page) =>
      page.locator("#example-1 .lc-form-steps").getByRole("link", { name: /Account/ }),
    act: "click",
    shown: (page) => formStep(page, 0),
    layouts: 1,
    restyled: 50,
  },
  {
    name: "A reveal rises in",
    path: "components/reveal",
    before: (page) => page.setViewportSize({ width: 1200, height: 700 }),
    prepare: (page) => scrollPast(page),
    act: (page) => page.locator("#example-0 .lc-reveal").last().scrollIntoViewIfNeeded(),
    shown: (page) => page.locator("#example-0 .lc-reveal[data-lc-in-view]").last(),
    layouts: 0,
    restyled: 50,
  },
  // A second's tick writes the label's text node, which lays out its line and restyles nothing.
  {
    name: "A resend button counts down a second",
    path: "components/button",
    prepare: async (page) => {
      const button = page.locator("[data-controller~=cooldown-demo]")
      await button.click()
      await expect(button.locator("[data-slot=button-wait]")).toBeVisible()
      await page.evaluate(() => {
        window.waitLabel = document.querySelector("[data-slot=button-wait]").textContent
      })
    },
    act: (page) =>
      page.waitForFunction(
        () => document.querySelector("[data-slot=button-wait]").textContent !== window.waitLabel,
      ),
    settle: "#example-16",
    layouts: 0,
    restyled: 50,
  },
  {
    name: "A lazy frame loads as it reaches the screen",
    path: "components/lazy_frame",
    before: (page) => page.setViewportSize({ width: 1024, height: 400 }),
    prepare: (page) => scrollPast(page),
    act: (page) => page.locator("turbo-frame#project-activity").scrollIntoViewIfNeeded(),
    shown: (page) =>
      page.locator("turbo-frame#project-activity").getByText("added 3 photos to Kyoto"),
    settle: "[data-slot=app-header]",
    layouts: 0,
    restyled: 50,
  },
  // The anchored search reads its box before it shows the dialog and measures nothing after: the
  // one forced layout is the field's focus in the dialog just shown. (The full-screen search forces
  // a second, measuring the trigger and the bar for its morph.)
  {
    name: "An anchored search opens from its box",
    path: "components/search",
    target: (page) => page.getByRole("button", { name: "Station, area or cafe…" }),
    act: "click",
    shown: (page) => page.getByRole("dialog", { name: "Search cafes", exact: true }),
    layouts: 1,
  },
  // A toc with root: follows a panel's sections from its observers: the panel's scroll measures
  // nothing, and the mark and its bar move as they do on the page.
  {
    name: "A toc in a panel marks the section the panel scrolls to",
    path: "components/toc",
    act: (page) =>
      tocPanel(page).evaluate((box) => {
        box.style.scrollBehavior = "auto"
        const top = box.querySelector("#example-2-lunch").getBoundingClientRect().top
        box.scrollTop += top - box.getBoundingClientRect().top + 10
      }),
    shown: (page) => tocPanel(page).locator("a[aria-current=location][href$='-lunch']"),
    settle: "#example-2",
    layouts: 0,
    restyled: 50,
  },
  // A link moves focus to its section without a scroll of its own: the browser's scroll to the
  // anchor is the only one.
  {
    name: "A toc link moves focus to its section",
    path: "components/toc",
    target: (page) => tocPanel(page).getByRole("link", { name: "Afternoon" }),
    act: "click",
    shown: (page) => page.locator("#example-2-afternoon:focus"),
    settle: "#example-2",
    layouts: 0,
    restyled: 50,
  },
  {
    name: "A search shows its recent queries",
    path: "components/search",
    before: (page) =>
      page.addInitScript(() =>
        localStorage.setItem("lc-search:example-1-search", JSON.stringify(["sam", "ana"])),
      ),
    prepare: async (page) => {
      await page.getByRole("button", { name: "Search people…" }).click()
      await expect(recentSearch(page).getByRole("searchbox")).toBeFocused()
      await recentSearch(page).getByRole("searchbox").fill("a")
    },
    act: (page) => page.keyboard.press("Backspace"),
    shown: (page) => recentSearch(page).getByRole("region", { name: "Recent searches" }),
    layouts: 0,
    restyled: 50,
  },
  // The press starts the load, the frame takes its answer, and the dialog in it opens as it
  // arrives: showModal's layout and no other.
  {
    name: "A link into the modal frame opens its dialog",
    path: "components/dialog",
    target: (page) => page.getByRole("link", { name: "Edit project" }),
    act: "click",
    shown: (page) => page.getByRole("dialog", { name: "Edit project" }),
    layouts: 1,
  },
  {
    name: "A side drawer opens",
    path: "components/dialog",
    target: (page) => page.getByRole("button", { name: "Menu", exact: true }),
    act: "click",
    shown: (page) => page.getByRole("dialog", { name: "Atlas" }),
    layouts: 1,
  },
]

const validating = (page) => page.locator("form[data-lc-validate]")

// Stands in for the live validation example's server: the form as the page rendered it, its email
// marked invalid as the kit's form builder marks it.
async function answerValidation(route) {
  const page = route.request().frame().page()
  const html = await page.evaluate(() => {
    window.firstForm ??= document.querySelector("form[data-lc-validate]").cloneNode(true)
    const form = window.firstForm.cloneNode(true)
    const control = form.querySelector("input[type=email]")
    const field = control.closest(".lc-field")
    control.setAttribute("aria-invalid", "true")
    control.setAttribute("aria-describedby", `${control.id}-error`)
    field.dataset.invalid = "true"
    const error = document.createElement("p")
    error.id = `${control.id}-error`
    error.dataset.slot = "field-error"
    error.textContent = "Email is not an email address"
    field.append(error)
    return `<!DOCTYPE html><html><body>${form.outerHTML}</body></html>`
  })
  await route.fulfill({ status: 422, contentType: "text/html", body: html })
}

const reorderStatus = (page, example, text) =>
  page.locator(`${example} .lc-reorder [role=status]`).getByText(text)
const carouselStatus = (page, text) =>
  page.locator("#example-0 [data-slot=carousel-status]").getByText(text)
const formStep = (page, index) =>
  page.locator("#example-1 .lc-form-steps > fieldset[data-slot=form-step]").nth(index)
const orderStep = (page, index) =>
  page.locator("#example-2 .lc-form-steps > fieldset[data-slot=form-step]").nth(index)
const savedOnChange = (page) => page.locator('form[data-lc-autosubmit="change"]')
const renameDialog = (page) => page.getByRole("dialog", { name: "Rename project" })
const cropStage = (page, example = 0) =>
  page.locator(`#example-${example} dialog`).getByRole("application")
const recentSearch = (page) => page.getByRole("dialog", { name: "Search the team", exact: true })
const tocPanel = (page) => page.locator("#example-2-panel")

// Past the app header's scroll threshold, whose flip restyles the header once.
const scrollPast = (page) => page.evaluate(() => window.scrollTo({ top: 40, behavior: "instant" }))

// Opens the avatar upload's crop on an 800 × 600 photo the browser draws.
async function pickPhoto(page, example = 0) {
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas")
    canvas.width = 800
    canvas.height = 600
    const context = canvas.getContext("2d")
    context.fillStyle = "rgb(255, 0, 0)"
    context.fillRect(0, 0, 800, 600)
    return canvas.toDataURL("image/png").split(",")[1]
  })
  await page.locator(`#example-${example} input[type=file]`).setInputFiles({
    name: "photo.png",
    mimeType: "image/png",
    buffer: Buffer.from(data, "base64"),
  })
  await expect(cropStage(page, example)).toBeFocused()
}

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

// An interaction: path, then before(page) ahead of the visit (a route, a viewport, a stored
// value) and prepare(page) after it; target(page), the element it starts from; act, "click",
// "hover", a key the focused target gets, or act(page, { x, y }) for anything else, with via:
// "pointer" when the pointer starts on the target and "keyboard" when the target has the focus;
// shown(page), what it ends with; and settle, the part of the page whose animations end before and
// after it (all of it by default; a skeleton on screen never ends).
test.describe("an interaction", () => {
  for (const interaction of INTERACTIONS) {
    const { name, path, before, prepare, target, act, via, shown, settle, layouts, restyled } =
      interaction
    test(`${name}: ${layouts} forced layout${layouts === 1 ? "" : "s"} at most${restyled ? `, no restyle past ${restyled} elements` : ""}`, async ({
      page,
    }) => {
      await before?.(page)
      await visit(page, path)
      await prepare?.(page)
      let x
      let y
      if (target) {
        const element = target(page)
        await element.scrollIntoViewIfNeeded()
        await settled(page, settle)
        const box = await element.boundingBox()
        ;[x, y] = [box.x + box.width / 2, box.y + box.height / 2]
        // The pointer arrives first, so its hover styles aren't counted as the interaction's.
        if (act === "hover") await page.mouse.move(1, 1)
        else if (act === "click" || via === "pointer") await page.mouse.move(x, y)
        else await element.focus()
      }
      await settled(page, settle)
      await frames(page, 2)

      const result = await work(page, async () => {
        if (typeof act === "function") {
          await act(page, { x, y })
        } else if (act === "click") {
          await page.mouse.down()
          await page.mouse.up()
        } else if (act === "hover") {
          await page.mouse.move(x, y, { steps: 2 })
        } else {
          await page.keyboard.press(act)
        }
        if (shown) await expect(shown(page)).toBeVisible()
        await settled(page, settle)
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
    // Several Turbo visits, each traced: under a full suite's load it needs more than 30 seconds.
    test.slow()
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
