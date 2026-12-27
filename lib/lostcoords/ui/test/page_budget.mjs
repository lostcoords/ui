// Page budgets for an app's own pages: what a person waits for and sees as a page loads, read in
// Chromium once the page has finished loading. Each budget is set per page:
//
//   import { execFileSync } from "node:child_process"
//   const gem = execFileSync("bundle", ["info", "--path", "lostcoords-ui"]).toString().trim()
//   const { assertPage } = await import(`${gem}/lib/lostcoords/ui/test/page_budget.mjs`)
//
//   await page.goto("/places")
//   await assertPage(page, { htmlBytes: 60_000, elements: 1_200, controllers: 10 })
//
// - htmlBytes: the page's HTML as the server sent it, uncompressed.
// - resources: opt-in limits for encoded response bodies by resource type. Pass {} to measure
//   without a limit. Give navigate a full, cold navigation so we can see where redirects end.
// - elements: elements in the document once it has loaded.
// - controllers: Stimulus controllers the page names in data-controller.
// - cls: the layout shift score while the page loaded, to three decimals.
// - longTasks: tasks of 50 ms or more while the page loaded. The one measure that depends on the
//   machine: set it where the tests run.
// - back: Back can bring the page back from a cache. Turbo's cache takes it unless the page says
//   turbo-cache-control no-cache. Playwright's Chromium never restores from the bfcache, so the
//   check looks for what keeps a page out of it: an unload listener, Cache-Control: no-store on the
//   HTML.
// - largestImage: the largest image in the first screen, when it covers a tenth of it or more,
//   has fetchpriority="high" and no loading="lazy".
// - work: assertPageWork's checks on the loaded page (true, false, or its options).
//
// A budget set to false or null is not checked. A failure lists each measure over its budget with
// what caused it, where the page can tell: the element that holds most of the HTML, the
// controllers by name, the elements that moved, the script that ran long, the listener and its
// line. The page has to be a full load: a Turbo visit keeps the first page's timings. The same
// checks run in Ruby as assert_lc_page (page_assertions.rb), which runs measurePage and
// backProblems below in the page.
import { assertPageWork } from "./work_budget.mjs"

export const PAGE_BUDGET = {
  htmlBytes: 100_000,
  elements: 1_400,
  controllers: 50,
  cls: 0,
  longTasks: 0,
  back: true,
  largestImage: true,
  work: true,
  resources: null,
}

export async function assertPage(page, budget = {}) {
  if (page.context().browser()?.browserType().name() !== "chromium") {
    throw new Error("assertPage reads Chromium's timings: run it in Chromium")
  }
  const { app, navigate, ...budgets } = budget
  const unknown = Object.keys(budgets).filter((name) => !(name in PAGE_BUDGET))
  if (unknown.length > 0) {
    throw new Error(
      `assertPage has no budget ${unknown.join(", ")}; it measures ${Object.keys(PAGE_BUDGET).join(", ")}`,
    )
  }
  const limits = { ...PAGE_BUDGET, ...budgets }
  const collect =
    limits.resources !== null && limits.resources !== undefined && limits.resources !== false
  if (collect && typeof navigate !== "function") {
    throw new TypeError(
      "resources needs navigate: () => page.goto(url) to capture a full document load",
    )
  }

  const finished = []
  const record = (request) => finished.push(request)
  const before = collect ? await page.evaluate(() => performance.timeOrigin) : null
  if (collect) page.on("requestfinished", record)
  let result
  try {
    await navigate?.()
    await page.waitForLoadState("networkidle")
    if (!collect) {
      await page.evaluate(() =>
        import("lostcoords/ui").then(
          (ui) => ui.started?.(),
          () => {},
        ),
      )
    }
    const cutoff = collect ? await page.evaluate(() => performance.now()) : null
    const requests = finished
      .filter((request) => !request.redirectedTo())
      .map((request) => {
        const chain = [request.url()]
        for (let hop = request.redirectedFrom(); hop; hop = hop.redirectedFrom()) {
          chain.unshift(hop.url())
        }
        return chain
      })
    result = await page.evaluate(measurePage, { budget: limits, before, cutoff, requests })
  } finally {
    if (collect) page.off("requestfinished", record)
  }
  const { measures, problems } = result
  if (limits.work) {
    try {
      await assertPageWork(page, { ...(limits.work === true ? {} : limits.work), app })
    } catch (error) {
      if (!error.problems) throw error
      problems.push(...error.problems)
    }
  }
  if (limits.back)
    problems.push(...(await page.evaluate(backProblems, await unloadListeners(page))))
  if (problems.length > 0) {
    const error = new Error(
      `Over the page budget on ${page.url()}:\n${problems.map((problem) => `- ${problem}`).join("\n")}`,
    )
    error.problems = problems
    error.measures = measures
    throw error
  }
  return measures
}

// The page's unload listeners, as Chromium's DevTools list them: { name, url, line }.
async function unloadListeners(page) {
  const cdp = await page.context().newCDPSession(page)
  try {
    const scripts = new Map()
    cdp.on("Debugger.scriptParsed", ({ scriptId, url }) => scripts.set(scriptId, url))
    await cdp.send("Debugger.enable")
    const { result } = await cdp.send("Runtime.evaluate", {
      expression: "window",
      objectGroup: "lostcoords-page-budget",
    })
    const { listeners } = await cdp.send("DOMDebugger.getEventListeners", {
      objectId: result.objectId,
    })
    const found = []
    for (const listener of listeners.filter(({ type }) => type === "unload")) {
      const name = listener.handler?.description?.match(/^(?:async\s+)?function\s*([\w$]*)/)?.[1]
      found.push({ name, url: scripts.get(listener.scriptId) ?? "", line: listener.lineNumber + 1 })
    }
    await cdp.send("Runtime.releaseObjectGroup", { objectGroup: "lostcoords-page-budget" })
    await cdp.send("Debugger.disable")
    return found
  } finally {
    await cdp.detach()
  }
}

// Runs in the page. Reads each measure, and returns { measures, problems }.
export async function measurePage({ budget, before, cutoff, requests }) {
  const problems = []
  const on = (limit) => limit !== null && limit !== undefined && limit !== false
  const number = (value) => Math.round(value).toLocaleString("en")
  const element = (node) => {
    if (!node || node.nodeType !== 1) return "a node that has left the page"
    const id = node.id ? ` id='${node.id}'` : ""
    const classes = [...node.classList].slice(0, 3).join(" ")
    return `<${node.localName}${id}${classes ? ` class='${classes}'` : ""}>`
  }
  const script = (url) =>
    (url || "the page")
      .replace(/^[a-z]+:\/\/[^/]+/i, "")
      .replace(/^\/assets\//, "")
      .replace(/-[0-9a-f]{7,}(\.m?js)/, "$1")
  const entries = (type) =>
    new Promise((done) => {
      const found = []
      let dropped = 0
      const observer = new PerformanceObserver((list, _observer, options) => {
        found.push(...list.getEntries())
        dropped += options?.droppedEntriesCount ?? 0
      })
      observer.observe({ type, buffered: true })
      setTimeout(() => {
        found.push(...observer.takeRecords())
        observer.disconnect()
        done({ found, dropped })
      })
    })
  const resourceKind = ({ contentType = "", initiatorType }, url, preload) => {
    const mime = contentType.split(";")[0].trim().toLowerCase()
    if (initiatorType === "img" || mime.startsWith("image/")) return "images"
    if (initiatorType === "script" || /(?:java|ecma)script/.test(mime)) return "scripts"
    if (mime === "text/css") return "stylesheets"
    if (
      mime.startsWith("font/") ||
      /^(application\/(font-|x-font-)|application\/vnd.ms-fontobject)/.test(mime)
    )
      return "fonts"
    if (mime && mime !== "application/octet-stream") return "other"
    if (preload && ["link", "early-hints"].includes(initiatorType)) return preload
    const { pathname } = url
    if (/\.m?js$/i.test(pathname)) return "scripts"
    if (/\.css$/i.test(pathname)) return "stylesheets"
    if (/\.(?:woff2?|ttf|otf|eot)$/i.test(pathname)) return "fonts"
    return "other"
  }
  const measureResources = async (limits) => {
    const groups = { scripts: [], stylesheets: [], images: [], fonts: [], other: [] }
    if (Object.getPrototypeOf(limits) !== Object.prototype) {
      throw new TypeError("resources must be an object with limits in bytes")
    }
    for (const [kind, limit] of Object.entries(limits)) {
      if (!Object.hasOwn(groups, kind)) throw new TypeError(`resources has no budget for ${kind}`)
      if (!Number.isSafeInteger(limit) || limit < 0) {
        throw new TypeError(`resources.${kind} must be a non-negative integer in bytes`)
      }
    }
    const { found, dropped } = await entries("resource")
    if (dropped > 0) {
      problems.push(
        `Chromium's Resource Timing buffer lost ${number(dropped)} ${dropped === 1 ? "entry" : "entries"}; increase it with performance.setResourceTimingBufferSize before navigation`,
      )
    }
    // Chromium can omit a preloaded response's MIME type, including fonts on the same origin.
    const preloadKinds = { script: "scripts", style: "stylesheets", image: "images", font: "fonts" }
    const key = (name) => name.split("#")[0]
    const preloads = new Map()
    for (const link of document.querySelectorAll('link[rel~="preload"][href][as]')) {
      if (!Object.hasOwn(preloadKinds, link.as) || (link.media && !matchMedia(link.media).matches))
        continue
      const url = key(link.href)
      const kind = preloadKinds[link.as]
      preloads.set(url, preloads.has(url) && preloads.get(url) !== kind ? null : kind)
    }
    // Resource Timing names the first URL, even when the encoded body came from another origin.
    const origins = new Map()
    for (const [first, ...hops] of requests) {
      const url = key(first)
      const foreign = [first, ...hops].some((hop) => new URL(hop).origin !== location.origin)
      const scope = foreign ? "cross-origin" : "same-origin"
      origins.set(url, origins.has(url) && origins.get(url) !== scope ? "ambiguous" : scope)
    }
    let crossOriginRequests = 0
    const unknown = new Set()
    for (const entry of found) {
      if (entry.responseEnd > cutoff) continue
      const url = new URL(entry.name)
      if (url.protocol !== "http:" && url.protocol !== "https:") continue
      const scope = origins.get(key(entry.name))
      if (url.origin !== location.origin || scope === "cross-origin") {
        crossOriginRequests += 1
        continue
      }
      if (scope !== "same-origin") {
        unknown.add(url.pathname)
        continue
      }
      const kind = resourceKind(entry, url, preloads.get(key(entry.name)))
      groups[kind].push({
        path: url.pathname,
        bytes: entry.encodedBodySize,
      })
    }
    if (unknown.size > 0) {
      problems.push(
        `The resource budget could not establish the origin of ${[...unknown].slice(0, 3).join(", ")}; inspect uncaptured requests or URLs that redirect to different origins`,
      )
    }
    const resources = { crossOriginRequests }
    for (const [kind, assets] of Object.entries(groups)) {
      const bytes = assets.reduce((total, asset) => total + asset.bytes, 0)
      const requests = assets.length
      resources[kind] = { bytes, requests }
      if (Object.hasOwn(limits, kind) && bytes > limits[kind]) {
        const largest = assets
          .sort((a, b) => b.bytes - a.bytes)
          .slice(0, 3)
          .map(({ path, bytes }) => `${path} (${number(bytes)} bytes)`)
        problems.push(
          `${kind} loaded ${number(bytes)} bytes across ${number(requests)} request${requests === 1 ? "" : "s"}, over the budget of ${number(limits[kind])}: ${largest.join(", ")}`,
        )
      }
    }
    return resources
  }

  const navigation = performance.getEntriesByType("navigation")[0]
  const address = (url) => url.split("#")[0]
  if (before === performance.timeOrigin) {
    throw new Error("The resource budget navigation must load a new document")
  }
  if (!navigation || address(navigation.name) !== address(location.href)) {
    throw new Error(
      `${location.href} was reached by a Turbo visit, which keeps the first page's timings: load it in full`,
    )
  }

  // The element that holds most of the page: from <body>, the child with the most elements, for as
  // long as it holds at least half of them.
  const all = document.getElementsByTagName("*").length
  let bulk = document.body
  for (;;) {
    const sizes = [...bulk.children].map((child) => [
      child,
      child.getElementsByTagName("*").length + 1,
    ])
    const [child, size] = sizes.reduce(
      (most, entry) => (entry[1] > most[1] ? entry : most),
      [null, 0],
    )
    if (!child || size < all / 2) break
    bulk = child
  }
  const where = (part) =>
    bulk === document.body
      ? ""
      : `; ${element(bulk)} holds ${part} in ${number(bulk.children.length)} children`

  const names = [...document.querySelectorAll("[data-controller]")].flatMap((node) =>
    node.getAttribute("data-controller").split(/\s+/).filter(Boolean),
  )
  const measures = {
    htmlBytes: navigation.decodedBodySize,
    elements: all,
    controllers: names.length,
  }
  if (on(budget.resources)) measures.resources = await measureResources(budget.resources)

  if (on(budget.htmlBytes) && measures.htmlBytes > budget.htmlBytes) {
    const share = Math.round(
      (bulk.outerHTML.length / document.documentElement.outerHTML.length) * 100,
    )
    problems.push(
      `the HTML is ${number(measures.htmlBytes)} bytes, over the budget of ${number(budget.htmlBytes)}${where(`${share}% of it`)}`,
    )
  }
  if (on(budget.elements) && all > budget.elements) {
    const held = bulk.getElementsByTagName("*").length + 1
    problems.push(
      `the page has ${number(all)} elements, over the budget of ${number(budget.elements)}${where(`${number(held)} of them`)}`,
    )
  }
  if (on(budget.controllers) && names.length > budget.controllers) {
    const counts = new Map()
    for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1)
    const most = [...counts]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, count]) => `${name} ×${count}`)
    problems.push(
      `the page names ${names.length} Stimulus controllers, over the budget of ${budget.controllers}: ${most.join(", ")}${counts.size > 3 ? ", …" : ""}`,
    )
  }

  const shifts = (await entries("layout-shift")).found.filter((entry) => !entry.hadRecentInput)
  measures.cls = Math.round(shifts.reduce((sum, entry) => sum + entry.value, 0) * 1000) / 1000
  if (on(budget.cls) && measures.cls > budget.cls) {
    const largest = shifts
      .sort((a, b) => b.value - a.value)
      .slice(0, 3)
      .map(
        (entry) =>
          `${entry.sources.map((source) => element(source.node)).join(" and ") || "an element"} moved at ${number(entry.startTime)} ms (${entry.value.toFixed(3)})`,
      )
    problems.push(
      `layout shifts while loading scored ${measures.cls}, over the budget of ${budget.cls}: ${largest.join("; ")}`,
    )
  }

  const { found: tasks } = await entries("longtask")
  const { found: frames } = await entries("long-animation-frame")
  measures.longTasks = tasks.length
  if (on(budget.longTasks) && tasks.length > budget.longTasks) {
    const described = tasks
      .sort((a, b) => b.duration - a.duration)
      .slice(0, 3)
      .map((task) => {
        const frame = frames.find(
          (entry) =>
            entry.startTime <= task.startTime + 1 &&
            task.startTime < entry.startTime + entry.duration,
        )
        const scripts = (frame?.scripts ?? [])
          .toSorted((a, b) => b.duration - a.duration)
          .slice(0, 2)
          .map(
            (entry) =>
              `${entry.sourceFunctionName || entry.invoker} (${script(entry.sourceURL)}) ${number(entry.duration)} ms`,
          )
        return `${number(task.duration)} ms at ${number(task.startTime)} ms${scripts.length ? `, in ${scripts.join(" and ")}` : ""}`
      })
    problems.push(
      `${tasks.length} task${tasks.length === 1 ? "" : "s"} of 50 ms or more while loading, over the budget of ${budget.longTasks}: ${described.join("; ")}`,
    )
  }

  if (budget.largestImage) {
    const screen = innerWidth * innerHeight
    let largest = null
    let area = 0
    for (const image of document.images) {
      const box = image.getBoundingClientRect()
      const top = box.top + scrollY
      const width = Math.min(box.right, innerWidth) - Math.max(box.left, 0)
      const height = Math.min(top + box.height, innerHeight) - Math.max(top, 0)
      const shown = width > 0 && height > 0 && image.checkVisibility() ? width * height : 0
      if (shown > area) [largest, area] = [image, shown]
    }
    measures.largestImage =
      largest && area >= screen / 10 ? largest.currentSrc || largest.src : null
    if (measures.largestImage) {
      const wrong = [
        largest.getAttribute("loading") === "lazy" && 'has loading="lazy"',
        largest.getAttribute("fetchpriority") !== "high" && 'has no fetchpriority="high"',
      ].filter(Boolean)
      if (wrong.length > 0) {
        problems.push(
          `the largest image in the first screen, <img src='${script(largest.getAttribute("src"))}'>, ${wrong.join(" and ")}`,
        )
      }
    }
  }
  return { measures, problems }
}

// Runs in the page, last: what keeps Back from bringing the page back from a cache. listeners are
// the unload listeners Chromium lists for the window.
export async function backProblems(listeners) {
  const problems = []
  const script = (url) =>
    (url || "the page")
      .replace(/^[a-z]+:\/\/[^/]+/i, "")
      .replace(/^\/assets\//, "")
      .replace(/-[0-9a-f]{7,}(\.m?js)/, "$1")
  const control = document.querySelector('meta[name="turbo-cache-control"]')
  if (window.Turbo && control?.content === "no-cache") {
    problems.push(
      `Back after a Turbo visit loads the page again, as <meta name='turbo-cache-control' content='no-cache'> keeps it out of Turbo's cache`,
    )
  }
  const reasons = listeners.map(
    ({ name, url, line }) =>
      `an unload listener, ${name || "(anonymous)"} (${script(url)}:${line})`,
  )
  const response = await fetch(location.href.split("#")[0], { headers: { Accept: "text/html" } })
  const cacheControl = response.headers.get("cache-control") ?? ""
  if (/\bno-store\b/i.test(cacheControl)) {
    reasons.push(`the HTML comes with Cache-Control: ${cacheControl}`)
  }
  if (reasons.length > 0) problems.push(`Back can't use the bfcache: ${reasons.join("; ")}`)
  return problems
}
