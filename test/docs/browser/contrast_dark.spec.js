import { readdirSync } from "node:fs"
import { axe, test, visit, expect } from "../../browser/support.js"

// axe's color-contrast reads computed colours, so it judges the dark theme only when the page is dark.
// The component pages' examples are scanned in dark by test/browser/axe.spec.js; this covers the docs' own
// pages (chrome, prose, tables, code blocks, the home page) in both themes.
const PAGES = ["", ...readdirSync(new URL("../../../docs/", import.meta.url))
  .filter((name) => name.endsWith(".html") && name !== "index.html" && name !== "emoji-catalog.html")  // a 1,923-button fixture, not a page a reader reads
  .map((name) => name.replace(/\.html$/, ""))]

for (const scheme of ["dark", "light"]) {
  test.describe(`docs pages in ${scheme}`, () => {
    test.use({ colorScheme: scheme })

    for (const path of PAGES) {
      test(`${path || "home"} has no color-contrast violations`, async ({ page }) => {
        await page.addInitScript((scheme) => localStorage.setItem("lostcoords-ui:theme", scheme), scheme)
        await visit(page, path)
        await page.evaluate(() => document.fonts.ready)
        expect(await axe(page, { rules: ["color-contrast"] })).toEqual([])
      })
    }
  })
}
