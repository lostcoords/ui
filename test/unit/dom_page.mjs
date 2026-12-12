// A real browser page for unit tests that need a DOM, with the kit's modules and Stimulus served
// under the names the importmap gives them (Turbo is a stub that records its last visit): test/unit/*.test.js reads `page` from here.
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"

const root = new URL("../../", import.meta.url)
const { chromium } = createRequire(new URL("package.json", root))("playwright")

const stimulus =
  process.env.STIMULUS_JS ??
  execFileSync("bundle", ["exec", "ruby", "-e", 'print Gem.loaded_specs["stimulus-rails"].full_gem_path'], {
    cwd: root,
    encoding: "utf8",
  }) + "/app/assets/javascripts/stimulus.js"

const ORIGIN = "http://unit.test"

export async function openPage() {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  page.on("pageerror", (error) => console.error("pageerror:", error.message))
  await page.route(`${ORIGIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === "/stimulus.js") return route.fulfill({ contentType: "text/javascript", body: readFileSync(stimulus) })
    if (path.startsWith("/kit/"))
      return route.fulfill({ contentType: "text/javascript", body: readFileSync(new URL(`packages/ui/js/${path.slice(5)}.js`, root)) })
    if (path === "/turbo.js")
      return route.fulfill({ contentType: "text/javascript", body: "export const Turbo = { visit: (url) => { window.turboVisited = url }, config: { forms: {} }, StreamActions: {}, session: {} }" })
    return route.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" })
  })
  await page.goto(`${ORIGIN}/`)
  await page.addScriptTag({
    type: "importmap",
    content: JSON.stringify({ imports: { "@hotwired/stimulus": "/stimulus.js", "@hotwired/turbo-rails": "/turbo.js", "lostcoords/ui/": "/kit/" } }),
  })
  return { page, browser }
}
