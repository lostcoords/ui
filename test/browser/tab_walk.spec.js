import { assertTabWalk } from "../../lib/lostcoords/ui/test/testing.mjs"
import { COMPONENT_PAGES, expect, tab, test, visit } from "./support.js"

test.describe("tab walk", () => {
  test.use({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" })

  // Only Chromium and WebKit hand focus to browser chrome after the last stop.
  // The assertion also runs in Firefox below, where it can check through the final stop.
  test.skip(
    ({ browserName }) => browserName === "firefox",
    "Headless Firefox cannot distinguish reaching the last stop from a trap there",
  )

  for (const path of COMPONENT_PAGES) {
    test(`${path}: Tab reaches every control with a visible ring`, async ({ page }) => {
      // WebKit sends Alt+Tab for every stop. The button and foundations galleries take hundreds of presses.
      const webkit = test.info().project.name === "webkit"
      const longGallery = path === "components/button" || path === "components/foundations"
      test.slow(webkit && longGallery, "Walk every control in the gallery")
      await page.addInitScript(() => localStorage.setItem("lostcoords-ui:theme", "light"))
      await visit(page, path)
      await assertTabWalk(page)
    })
  }
})

test("Tab catches a clipped first field in a newly opened dialog @LCUI-190-tab-walk", async ({
  page,
}) => {
  await page.setContent(`<button id="open">Edit</button>
    <dialog><div id="panel"><input id="first"></div><button>Save</button></dialog>
    <style>#panel { overflow:hidden } input { outline:2px solid blue }</style>
    <script>document.querySelector("button").onclick = () => document.querySelector("dialog").showModal()</script>`)
  await tab(page)
  await page.keyboard.press("Enter")
  await expect(assertTabWalk(page)).rejects.toThrow(/#first.*#panel at top/)
  await page.locator("#panel").evaluate((node) => {
    node.style.padding = "4px"
  })
  await assertTabWalk(page)
  await page.keyboard.press("Escape")
  await expect(page.locator("#open")).toBeFocused()
})

test("the shared Tab helper checks a dynamically inserted stop", async ({ page }) => {
  await page.setContent("<button>Add</button>")
  await tab(page)
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div id="clip" style="overflow:hidden"><input style="outline:2px solid blue"></div>',
    )
  })
  await expect(tab(page)).rejects.toThrow(/#clip at top/)
})

test("a walk reports missing rings, unreachable controls and empty scopes", async ({ page }) => {
  await page.setContent(`<div id="outside"><button style="outline:none">Outside</button></div>
    <div id="editor" style="padding:8px">
      <button id="bare" style="outline:none">Save</button>
      <button id="trap" onkeydown="event.preventDefault()">Stop</button>
      <button id="last">Back</button>
    </div>
    <div id="empty"><button disabled>Disabled</button></div>`)
  await expect(assertTabWalk(page, { scope: "#editor" })).rejects.toThrow(
    /#bare.*no rendered outline.*Tab never leaves #trap.*did not reach #last/s,
  )
  await expect(assertTabWalk(page, { scope: "#empty" })).rejects.toThrow(/No rendered Tab stops/)
  await page.locator("#editor").evaluate((node) => {
    node.firstElementChild.style.removeProperty("outline")
    node.querySelector("#trap").removeAttribute("onkeydown")
  })
  await assertTabWalk(page, { scope: "#editor" })
})

test("a walk follows a replacement button and drops the detached stop", async ({ page }) => {
  await page.setContent(`<div id="feed"><button onfocus="this.nextElementSibling.replaceWith(document.createElement('button'))">Feed</button>
    <button>Load more</button></div>`)
  await assertTabWalk(page, { scope: "#feed" })
  await expect(page.locator("button").last()).toBeFocused()
})
