// What every spec shares. Import test and expect from here, never from @playwright/test.
import { readdirSync } from "node:fs"
import AxeBuilder from "@axe-core/playwright"
import { test as base, expect } from "@playwright/test"

export { expect }

// A spec never reaches the network. The export is the published site's own bytes, analytics
// script included, and that script is deferred: while its host is slow to answer, no page fires
// load, and a test times out before it starts. Any host but the docs server's answers at once
// with nothing, which is an empty script and no error in the console.
export const test = base.extend({
  context: async ({ context, baseURL }, use) => {
    const docs = new URL(baseURL).host
    await context.route(
      (url) => url.protocol.startsWith("http") && url.host !== docs,
      (route) => route.fulfill({ contentType: "text/javascript", body: "" }),
    )
    await use(context)
  },
})

// Every component page in the docs export on disk ("components/<id>"), for specs that declare one
// test per page: tests are declared synchronously, before any request can ask the server.
export const COMPONENT_PAGES = readdirSync(new URL("../../docs/components/", import.meta.url))
  .filter((file) => file.endsWith(".html"))
  .map((file) => `components/${file.slice(0, -".html".length)}`)
  .sort()

// A docs example by its title, so a spec doesn't count on where the page puts it.
export const example = (page, title) =>
  page
    .locator("section[id^='example-']")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) })

// Every [data-controller] on the page has its controller connected, and every kit helper whose
// markup the page has has started. Both load lazily, so a page is not ready when it has loaded: it
// is ready when Stimulus and lostcoords/ui say so.
export async function ready(page) {
  await page.waitForFunction(() => {
    const application = window.Stimulus
    if (!application) return false
    return [...document.querySelectorAll("[data-controller]")].every((element) =>
      element.dataset.controller
        .split(/\s+/)
        .filter(Boolean)
        .every((name) => application.getControllerForElementAndIdentifier(element, name)),
    )
  })
  await page.evaluate(() => import("lostcoords/ui").then((ui) => ui.started()))
}

// Opens a docs page ("components/menu", "fixtures/shell", "") and waits until it is ready.
export async function visit(page, path = "") {
  const clean = path.replace(/^\//, "").replace(/\.html$/, "")
  await page.goto(clean ? `/${clean}.html` : "/")
  await ready(page)
}

// Exercise the device preference independently of the app's own setting.
export async function setMotion(page, mode) {
  await page.emulateMedia({ reducedMotion: mode === "device" ? "reduce" : "no-preference" })
  await page.evaluate((mode) => {
    document.documentElement.dataset.motion = mode === "device" ? "system" : mode
  }, mode)
}

// Every running animation and transition has finished, so boxes and colours are at rest. One on
// an element that isn't rendered, such as a link in a closed drawer, shows nothing, and Firefox
// leaves it running for as long as the element stays that way.
export async function settled(page, selector = "html") {
  await page.waitForFunction((selector) => {
    const root = document.querySelector(selector)
    if (!root) return false
    return (
      document
        .getAnimations()
        .filter((animation) => root.contains(animation.effect?.target))
        .filter((animation) => animation.effect.target.checkVisibility())
        // A scroll-driven animation runs for as long as the page can scroll.
        .filter(
          (animation) => !(window.ScrollTimeline && animation.timeline instanceof ScrollTimeline),
        )
        .every(
          (animation) => animation.playState !== "running" && animation.playState !== "pending",
        )
    )
  }, selector)
}

// Safari moves focus to links and buttons only with Option+Tab unless "Keyboard navigation" is on.
export async function tab(page, { shift = false } = {}) {
  const webkit = page.context().browser()?.browserType().name() === "webkit"
  await page.keyboard.press(`${shift ? "Shift+" : ""}${webkit ? "Alt+" : ""}Tab`)
}

// A CSS colour (a system colour, a variable, a color-mix) as the browser resolves it.
export function resolveColor(page, value, selector = "body") {
  return page.evaluate(
    ([value, selector]) => {
      const probe = document.createElement("i")
      probe.style.color = value
      document.querySelector(selector).append(probe)
      const color = getComputedStyle(probe).color
      probe.remove()
      return color
    },
    [value, selector],
  )
}

function channels(css) {
  return css
    .match(/[\d.]+/g)
    .slice(0, 3)
    .map(Number)
}

export function luminance(css) {
  return channels(css)
    .map((n) => n / 255)
    .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
    .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0)
}

// WCAG contrast between two opaque rgb() colours.
export function contrast(a, b) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

// Gives the page window.lcColor, for checks that measure inside page.evaluate: paint(...layers)
// composites CSS colours on a canvas, bottom first, and returns the opaque rgb() a person sees;
// contrast(a, b) and luminance(css) are the functions above. Call before the first goto.
export async function installColor(page) {
  await page.addInitScript(() => {
    const luminance = (css) =>
      css
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map((n) => Number(n) / 255)
        .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
        .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0)
    window.lcColor = {
      luminance,
      contrast(a, b) {
        const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
        return (high + 0.05) / (low + 0.05)
      },
      paint(...layers) {
        const canvas = document.createElement("canvas")
        canvas.width = canvas.height = 1
        const context = canvas.getContext("2d", { willReadFrequently: true })
        for (const layer of layers) {
          context.fillStyle = layer
          context.fillRect(0, 0, 1, 1)
        }
        const [r, g, b] = context.getImageData(0, 0, 1, 1).data
        return `rgb(${r}, ${g}, ${b})`
      },
      resolve(value, element = document.body) {
        const probe = document.createElement("i")
        probe.style.color = value
        element.append(probe)
        const color = getComputedStyle(probe).color
        probe.remove()
        return color
      },
    }
  })
}

// Numbers a browser reports with float noise ("27.200001px") compare within a tolerance.
export function near(actual, expected, tolerance = 0.01) {
  return Math.abs(Number.parseFloat(actual) - Number.parseFloat(expected)) <= tolerance
}

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]

// axe's violations for the page, or for the parts of it named by include. Each comes back as
// "rule: target (summary)", so a failure reads without opening a report. rules runs only the rules
// it names, for a second pass that scopes them differently from the rest.
export async function axe(
  page,
  { include = [], exclude = [], disableRules = [], rules = [] } = {},
) {
  // Only violations are read, and the pages have no cross-origin frames, so axe skips working out
  // its passes and runs in the page it scans, not in a second page it opens: a scan is 3× faster.
  let builder = new AxeBuilder({ page })
    .setLegacyMode(true)
    .options({ resultTypes: ["violations"] })
  builder = rules.length ? builder.withRules(rules) : builder.withTags(AXE_TAGS)
  for (const selector of include) builder = builder.include(selector)
  for (const selector of exclude) builder = builder.exclude(selector)
  if (disableRules.length) builder = builder.disableRules(disableRules)
  const { violations } = await builder.analyze()
  return violations.flatMap((violation) =>
    violation.nodes.map(
      (node) =>
        `${violation.id}: ${node.target.join(" ")} (${node.failureSummary?.split("\n")[1]?.trim() ?? violation.help})`,
    ),
  )
}

// The docs pages a cross-cutting spec walks: every component page, read from the export's api.json.
export async function componentPages(request) {
  const response = await request.get("/api.json")
  const reference = await response.json()
  const paths = reference.components.map((component) =>
    new URL(component.url).pathname.replace(/^\//, ""),
  )
  return [...new Set(paths)].sort()
}

// Gives the open page the toast region of a layout that renders lc_toast_region(requests: true),
// taken from the toast docs page, and counts each lc-request:failed as [cancelled, ...]. Read the
// count with requestFailures(page). Call after visit.
export async function reportRequests(page) {
  await page.evaluate(async () => {
    const html = await (await fetch("/components/toast.html")).text()
    const template = new DOMParser()
      .parseFromString(html, "text/html")
      .querySelector('[data-slot="toast-region"] > template[data-lc-request-toasts]')
    const region = document.importNode(template.parentElement, true)
    region.id = "request-toasts"
    document.body.append(region)
    window.lcRequestFailures = []
    addEventListener("lc-request:failed", (event) =>
      window.lcRequestFailures.push(event.defaultPrevented),
    )
  })
  await ready(page)
}

export const requestFailures = (page) => page.evaluate(() => window.lcRequestFailures)

// The request-failure toasts showing.
export const requestToasts = (page) => page.locator("[data-lc-request-toast]:not([data-leaving])")
