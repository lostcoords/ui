// Work budgets for an app's own pages: how much of the page Chromium restyles and lays out, read
// from its trace. A time depends on the machine and the run; these counts don't, so a budget fails
// on the first run, wherever it runs. The kit holds its own components to these same checks
// (test/browser/performance.spec.js); an app's Playwright tests import this file from the gem:
//
//   import { execFileSync } from "node:child_process"
//   const gem = execFileSync("bundle", ["info", "--path", "lostcoords-ui"]).toString().trim()
//   const { assertPageWork, assertWork } = await import(`${gem}/lib/lostcoords/ui/test/work_budget.mjs`)
//
//   await assertPageWork(page)                       // an added node, and the page at rest
//   await assertWork(page, () => page.getByRole("button", { name: "Filter" }).click(), { layouts: 0 })
//
// A restyle names how many elements it recomputed. A restyle or layout that a script forced, by
// reading the page after a write, carries the script's stack, and each one is laid at the app's
// door or the kit's: a stack through one of the kit's modules is the kit's, one through another script of
// the page the app's, and Turbo's and Stimulus's own are neither's. Chromium also records what
// made each restyle and layout due (an attribute written on an element, a :has() it matched, an
// inline style a script set), and a failure names that too. Each check throws an Error with one
// line per cause; it needs Chromium, and no package: it uses only the page it's given.

import { readdirSync } from "node:fs"

const CATEGORIES = [
  "devtools.timeline",
  "disabled-by-default-devtools.timeline",
  "disabled-by-default-devtools.timeline.stack",
  "disabled-by-default-devtools.timeline.invalidationTracking",
]
// The kit's modules, as a page serves them: /assets/<module>-<digest>.js, from the gem's packages/ui/js.
const modules = (directory, prefix = "") =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? modules(new URL(`${entry.name}/`, directory), `${prefix}${entry.name}/`)
      : entry.name.endsWith(".js")
        ? [`${prefix}${entry.name.slice(0, -3)}`]
        : [],
  )
const KIT = new RegExp(
  `/lostcoords/ui/|/assets/(?:${modules(new URL("../../../../packages/ui/js/", import.meta.url)).join("|")})-[0-9a-f]+\\.js`,
)
const LIBRARY = /(?:^|\/)(?:turbo|stimulus)[\w.-]*\.js(?:[?#]|$)|\/@hotwired\//
// What a page's own script is, unless options.app says: any script of the page but the kit's, Turbo
// and Stimulus. An inline <script> is the page's address.
const appScript = (url) => /^https?:/.test(url) && !KIT.test(url) && !LIBRARY.test(url)

// The restyles and layouts on the page's main thread while action runs. Each is { elements,
// forced, kit, app, where, by, causes }: forced when a script's read made it happen at once, kit
// and app when that script's stack passes through the kit or the app, where its innermost frame,
// by the kit's or app's frames that forced it, in words, and causes what made it due.
export async function traceWork(page, action, { app = appScript, boundaries } = {}) {
  const ownScript = app instanceof RegExp ? (url) => app.test(url) : app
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
  const mine = events
    .filter((event) => event.pid === thread.pid && event.tid === thread.tid)
    .sort((a, b) => a.ts - b.ts)

  const owner = (url) => (KIT.test(url) ? "kit" : ownScript(url) ? "app" : null)
  const describe = (frame) =>
    `${frame.functionName || "(anonymous)"} (${shortUrl(frame.url)}:${frame.lineNumber})`
  // The kit's and the app's frames, innermost first: "the kit's place (…), called from the app's open (…)".
  const by = (stack) => {
    const owned = []
    for (const frame of stack) {
      const who = owner(frame.url)
      if (who && owned.at(-1)?.who !== who) owned.push({ who, frame })
    }
    if (owned.length === 0) return stack[0] ? `a script's ${describe(stack[0])}` : null
    return owned.map(({ who, frame }) => `the ${who}'s ${describe(frame)}`).join(", called from ")
  }
  const cause = (event) => {
    const { nodeName, reason, stackTrace = [], subtree } = event.args.data
    const writer = by(stackTrace.filter((frame) => owner(frame.url)))
    return { node: `${element(nodeName)}${subtree ? " and everything in it" : ""}`, reason, writer }
  }

  const restyles = []
  const layouts = []
  // What made the next restyle and layout due. A layout that a style change made due owes it to
  // what made that restyle due: the write, not the read that forced it.
  const due = { restyle: [], layout: [] }
  let restyledSinceLayout = []
  const open = []
  // A callback can force several restyles before our own rAF callback fires.
  // Start the sample at the enclosing render, and ignore trace startup and teardown.
  let renderStart
  for (const event of mine) {
    if (boundaries && event.name === "AnimationFrame::Render") {
      renderStart = event.ph === "b" ? restyles.length : undefined
    }
    if (
      boundaries &&
      renderStart !== undefined &&
      event.name === "TimeStamp" &&
      event.args.data?.message === "lc-work-frame"
    ) {
      boundaries.push(renderStart)
    }
    if (event.name === "StyleRecalcInvalidationTracking") {
      due.restyle.push(cause(event))
    } else if (event.name === "LayoutInvalidationTracking") {
      if (event.args.data.reason !== "Style changed") due.layout.push(cause(event))
    }
    if (event.name !== "UpdateLayoutTree" && event.name !== "Layout") continue
    const kind = event.name === "Layout" ? "layout" : "restyle"
    if (event.ph === "E") {
      const begun = open.findLast((entry) => entry.name === event.name)
      if (begun) {
        begun.entry.elements ||= event.args?.elementCount ?? 0
        open.splice(open.indexOf(begun), 1)
      }
      continue
    }
    const stack = event.args.beginData?.stackTrace ?? []
    const entry = {
      elements: event.args.elementCount ?? 0,
      forced: stack.length > 0,
      kit: stack.some((frame) => KIT.test(frame.url)),
      app: stack.some((frame) => ownScript(frame.url)),
      where: stack[0] && describe(stack[0]),
      by: by(stack),
      causes: ordered(kind === "layout" ? [...due.layout, ...restyledSinceLayout] : due.restyle),
    }
    if (kind === "layout") restyledSinceLayout = []
    else restyledSinceLayout.push(...due.restyle)
    due[kind] = []
    if (event.ph === "B") open.push({ name: event.name, entry })
    ;(kind === "layout" ? layouts : restyles).push(entry)
  }
  return { restyles, layouts }
}

// An added node is restyled with its parent, and nothing else. A :has() on the root, an unkeyed
// rule over a sibling (#panel ~ *) or an inherited variable that the change resets reaches hundreds
// of elements instead. Each probe adds its node to the page's <main> (or <body>), reads a style
// from it (the restyle that counts) and takes it away again. A probe that changes a node already
// on the page returns the elements that node holds, itself among them, which its restyle reaches
// by right: only what it reaches past them counts.
const PROBES = {
  "an empty div in main": () => {
    const node = document.createElement("div")
    ;(document.querySelector("main") ?? document.body).append(node)
    getComputedStyle(node).color
    node.remove()
  },
  // What a Turbo stream appends: an element with classes.
  "a list item with classes in main": () => {
    const node = document.createElement("div")
    node.className = "probe-item flex gap-2"
    node.textContent = "Probe"
    ;(document.querySelector("main") ?? document.body).append(node)
    getComputedStyle(node).color
    node.remove()
  },
  "an empty div at the end of the body": () => {
    const node = document.createElement("div")
    document.body.append(node)
    getComputedStyle(node).color
    node.remove()
  },
  // The attributes the kit's own :has() rules ask about, and an app's often do.
  "a current link and an open button in main": () => {
    const node = document.createElement("div")
    node.innerHTML =
      '<a href="#probe" data-slot="nav-list-link" aria-current="page">Probe</a><button type="button" data-slot="button" aria-expanded="true">Probe</button>'
    ;(document.querySelector("main") ?? document.body).append(node)
    getComputedStyle(node.lastChild).color
    node.remove()
  },
  // Hiding and showing can restart animations, so do it after the insertion probes.
  "an element in main hidden and shown": () => {
    const node = document.querySelector("main > *") ?? document.body.firstElementChild
    if (!node) return
    node.hidden = !node.hidden
    getComputedStyle(node).color
    node.hidden = !node.hidden
    getComputedStyle(node).color
    // The element, what is inside it, and the ::before and ::after boxes they draw: a pseudo-element
    // is restyled with its element, so a segmented track's thumb is part of what hiding it costs.
    const own = [node, ...node.getElementsByTagName("*")]
    const pseudos = own.flatMap((element) =>
      ["::before", "::after"].filter((name) => getComputedStyle(element, name).content !== "none"),
    )
    return own.length + pseudos.length
  },
}

// A page at rest restyles only what it animates (a spinner, a skeleton), and with nothing
// animating it restyles in almost no frame. A requestAnimationFrame loop, a timer that writes a
// style, or a variable an animation sets on a container restyles more, in every frame.
//
// newNode: the most elements a probe's node may restyle. atRest: the frames, of frames, that may
// restyle anything when nothing animates; with something animating, none may restyle more than it.
// animating: a selector for what a script of the page animates itself (a Lottie, a canvas loop, a
// requestAnimationFrame that writes styles), which the page's own CSS animations cannot tell
// the budget about: its elements and what is inside them count as animating while visible.
export async function assertPageWork(
  page,
  { newNode = 10, atRest = 5, frames = 30, app, animating } = {},
) {
  const problems = []
  // The kit's features load when their markup appears; a page whose scripts are still arriving
  // is still at work.
  await page.evaluate(() =>
    import("lostcoords/ui").then(
      (ui) => ui.started?.(),
      () => {},
    ),
  )
  await waitForFrames(page, 10)
  // Spinners and skeletons never settle. A main-thread animation is restyled in each frame, and
  // in a probe's restyle when it falls due: the probes run with them held, and the page at rest
  // counts them.
  await page.evaluate(() => {
    window.lcWorkHeld = document
      .getAnimations()
      .filter((animation) => animation.playState === "running")
      .filter(
        (animation) => !(window.ScrollTimeline && animation.timeline instanceof ScrollTimeline),
      )
    for (const animation of window.lcWorkHeld) animation.pause()
  })
  await waitForFrames(page, 2)
  try {
    for (const [name, probe] of Object.entries(PROBES)) {
      let own = 0
      const { restyles } = await traceWork(
        page,
        async () => {
          own = (await page.evaluate(probe)) ?? 0
        },
        { app },
      )
      const largest = restyles
        .filter((entry) => entry.forced)
        .reduce((most, entry) => (entry.elements > (most?.elements ?? 0) ? entry : most), null)
      if (largest && largest.elements - own > newNode) {
        const past = own ? ` past its own ${own}` : ""
        problems.push(
          `${name} restyled ${largest.elements - own} elements${past}, over the budget of ${newNode}${because(largest.causes)}`,
        )
      }
    }
  } finally {
    await page.evaluate(async () => {
      const held = window.lcWorkHeld
      // Hiding and showing the probe can start a fresh finite CSS animation.
      const restarted = document
        .getAnimations()
        .filter(
          (animation) =>
            !held.includes(animation) &&
            animation.playState === "running" &&
            Number.isFinite(animation.effect?.getComputedTiming().endTime),
        )
      await Promise.allSettled(restarted.map((animation) => animation.finished))
      for (const animation of held) {
        if (animation.playState === "paused") animation.play()
      }
    })
  }
  await waitForFrames(page, 2)

  const animated =
    (await animatingElements(page, animating)) +
    (await page.evaluate(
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
            .filter((target) => target?.checkVisibility()),
        ).size,
    ))
  const boundaries = []
  const { restyles } = await traceWork(page, () => page.evaluate(sampleFrames, frames), {
    app,
    boundaries,
  })
  if (boundaries.length !== frames + 1) throw new Error("Incomplete page work sample")
  const busy = boundaries
    .slice(1)
    .map((end, i) =>
      restyles.slice(boundaries[i], end).filter((entry) => entry.elements > animated),
    )
    .filter((frame) => frame.length)
  const allowed = animated ? 0 : atRest
  if (busy.length > allowed) {
    const entries = busy.flat()
    const largest = Math.max(...entries.map((entry) => entry.elements))
    problems.push(
      `the page at rest restyled in ${busy.length} of ${frames} frames, over the budget of ${allowed}` +
        `${animated ? ` with ${animated} elements animating` : ""}, up to ${largest} elements at once` +
        because(
          entries.flatMap((entry) => (entry.forced ? [`forced by ${entry.by}`] : entry.causes)),
        ),
    )
  }
  fail(page, problems)
}

// The work action does: at most layouts forced by the app's or the kit's scripts, and, given
// restyled, no restyle past that many elements, forced or in a frame. action should end when what
// it shows has settled; the trace runs two frames past it.
// animating: as in assertPageWork; a restyle may reach that many elements more.
export async function assertWork(page, action, { layouts = 0, restyled, app, animating } = {}) {
  const animated = await animatingElements(page, animating)
  const work = await traceWork(
    page,
    async () => {
      await action()
      await waitForFrames(page, 2)
    },
    { app },
  )
  const problems = []
  const forced = work.layouts.filter((entry) => entry.forced && (entry.kit || entry.app))
  if (forced.length > layouts) {
    problems.push(
      `forced ${forced.length} layout${forced.length === 1 ? "" : "s"}, over the budget of ${layouts}:` +
        forced
          .map((entry) => `\n  - ${entry.by} read the layout${because(entry.causes, " after ")}`)
          .join(""),
    )
  }
  if (restyled !== undefined) {
    const largest = work.restyles.reduce(
      (most, entry) => (entry.elements > (most?.elements ?? 0) ? entry : most),
      null,
    )
    if (largest && largest.elements > restyled + animated) {
      problems.push(
        `the largest restyle reached ${largest.elements} elements, over the budget of ${restyled}${animated ? ` and the ${animated} animating` : ""}` +
          (largest.forced ? `, forced by ${largest.by}` : ", in a frame") +
          because(largest.causes),
      )
    }
  }
  fail(page, problems)
  return work
}

// The elements a selector names that are on screen, and everything inside them: what a Lottie or a
// canvas loop restyles in each frame.
function animatingElements(page, selector) {
  if (!selector) return 0
  return page.evaluate(
    (selector) =>
      new Set(
        [...document.querySelectorAll(selector)]
          .filter((element) => element.checkVisibility())
          .flatMap((element) => [element, ...element.getElementsByTagName("*")]),
      ).size,
    selector,
  )
}

// One extra callback closes the final frame. Shared with the Ruby assertion.
function sampleFrames(count) {
  return new Promise((done) => {
    const tick = () => {
      console.timeStamp("lc-work-frame")
      if (count-- > 0) requestAnimationFrame(tick)
      // Chromium emits the render span only after the frame finishes.
      else requestAnimationFrame(() => done())
    }
    requestAnimationFrame(tick)
  })
}

// Waits until the page has drawn count frames.
export function waitForFrames(page, count) {
  return page.evaluate(
    (count) =>
      new Promise((done) => {
        let left = count
        const tick = () => (--left ? requestAnimationFrame(tick) : done())
        requestAnimationFrame(tick)
      }),
    count,
  )
}

function fail(page, problems) {
  if (problems.length === 0) return
  const error = new Error(
    `Over the work budget on ${page.url()}:\n${problems.map((problem) => `- ${problem}`).join("\n")}`,
  )
  error.problems = problems
  throw error
}

// What made it due, the first few: ": <main id='main'>: Affected by :has(); …".
function because(causes, lead = ": ") {
  const unique = [...new Set(causes)]
  if (unique.length === 0) return ""
  const shown = unique.slice(0, 3).join("; ")
  return `${lead}${shown}${unique.length > 3 ? `; and ${unique.length - 3} more` : ""}`
}

// What made a restyle or layout due, in words, one line for each reason and script, the nodes it
// reached counted: what a script of the app or the kit wrote first, then the rest (a hover, a
// scroll timeline), and a node's own arrival or departure last.
const MOVED = /^Node was (?:inserted into|removed from) tree$|^(?:Added to|Removed from) layout$/
function ordered(causes) {
  const groups = new Map()
  for (const { node, reason, writer } of causes) {
    const key = `${reason}\n${writer}`
    if (!groups.has(key)) groups.set(key, { reason, writer, nodes: new Set() })
    groups.get(key).nodes.add(node)
  }
  const rank = ({ reason, writer }) => (MOVED.test(reason) ? 2 : writer ? 0 : 1)
  return [...groups.values()]
    .sort((a, b) => rank(a) - rank(b))
    .map(({ reason, writer, nodes }) => {
      const [first] = nodes
      const more = nodes.size > 1 ? ` and ${nodes.size - 1} more` : ""
      return `${first}${more}: ${reason}${writer ? `, by ${writer}` : ""}`
    })
}

// "http://host/assets/controllers/menu_controller-3f2a1b9c.js" reads "controllers/menu_controller.js".
function shortUrl(url) {
  if (!url) return "the test"
  return url
    .replace(/^[a-z]+:\/\/[^/]+/i, "")
    .replace(/^\/assets\//, "")
    .replace(/-[0-9a-f]{7,}(\.m?js)/, "$1")
}

// "DIV class='probe-item'" reads "<div class='probe-item'>".
function element(nodeName = "") {
  const [tag, ...rest] = nodeName.split(" ")
  return `<${tag.toLowerCase()}${rest.length ? ` ${rest.join(" ")}` : ""}>`
}
