import { focusRingProblems } from "../../lib/lostcoords/ui/test/focus_ring.mjs"
import { assertFocusRing } from "../../lib/lostcoords/ui/test/testing.mjs"
import { COMPONENT_PAGES, expect, settled, test, visit } from "./support.js"

test("a late form keeps the first outline inside the dialog @LCUI-189-dialog", async ({ page }) => {
  await visit(page, "components/dialog")
  await page.getByRole("button", { name: "Open compact dialog" }).click()
  const body = page.locator('dialog[open] [data-slot="dialog-body"]')
  await settled(page, "dialog[open]")
  for (const remote of [false, true]) {
    await body.evaluate((node, remote) => {
      node.innerHTML = `<div ${remote ? "data-lc-remote-dialog-body" : ""}><form><textarea class="lc-textarea" aria-label="Message"></textarea></form></div>`
    }, remote)
    const field = body.locator("textarea")
    await field.focus()
    await expect(field).toBeFocused()
    await assertFocusRing(page)
  }
})

test("an open collapsible releases its content clip for keyboard focus", async ({ page }) => {
  await visit(page, "components/collapsible")
  const summary = page.locator("summary").filter({ hasText: "Invite people" })
  await summary.focus()
  await page.keyboard.press("Enter")
  await page.keyboard.press("Tab")
  const panel = summary.locator("..")
  await expect(panel.locator("input")).toBeFocused()
  // The pseudo-element can still be fading in after the details box has settled.
  await expect(() => assertFocusRing(page)).toPass({ timeout: 5000 })
  expect(
    await panel.evaluate((node) => getComputedStyle(node, "::details-content").overflowY),
  ).not.toBe("clip")
})

test("the check identifies the clipping ancestor and edge of a delegated ring", async ({
  page,
}) => {
  await page.setContent(`<style>
    #clip {overflow:hidden;padding:0 8px 8px}
    label {display:block}
    label:focus-within {outline:2px solid blue;outline-offset:2px}
    input {outline:none}
  </style><div id="clip"><form><label><input id="query"></label></form></div>`)
  await page.keyboard.press("Tab")
  await expect(assertFocusRing(page)).rejects.toThrow(/#query.*label.*#clip at top by 4.0px/)
  await page.locator("#clip").evaluate((node) => {
    node.style.paddingTop = "4px"
  })
  await assertFocusRing(page)
})

for (const path of COMPONENT_PAGES) {
  test(`focus outlines in ${path}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      await visit(page, path)
      await page.keyboard.press("Tab")
      const scope = "main [data-example-preview]"
      const problems = await page.evaluate(focusRingProblems, { scope, allowEmpty: true })
      expect.soft(problems, String(width)).toEqual([])
    }
  })
}

for (const [edge, style] of [
  ["right", "position:relative;margin-left:1px"],
  ["top", "position:sticky;top:0;margin-bottom:-2px"],
  ["bottom", "position:sticky;bottom:0;margin-top:-2px"],
]) {
  test(`a painted neighbour over the ${edge} of an outline is identified`, async ({ page }) => {
    const cover = `<div id="cover" style="${style}"></div>`
    await page.setContent(`<style>
      body {display:flex;flex-direction:${edge === "right" ? "row" : "column"}}
      button, #cover { width:100px; height:30px }
      button { outline:2px solid blue;outline-offset:2px }
      #cover { z-index:2;background:white }
    </style>
    ${edge === "top" ? cover : ""}
    <button id="save">Save</button>
    ${edge === "top" ? "" : cover}`)
    await page.locator("#save").focus()
    await expect(assertFocusRing(page)).rejects.toThrow(new RegExp(`#save.*#cover at ${edge}`))
    await page.locator("#cover").evaluate((cover) => {
      cover.style.visibility = "hidden"
    })
    await assertFocusRing(page)
  })
}
