import { expect, test, visit } from "./support.js"

test("long words can wrap in document text without changing explicit nowrap or code", async ({
  page,
}) => {
  await visit(page, "components/button")
  const widths = await page.evaluate(() => {
    const panel = document.createElement("div")
    panel.style.width = "120px"
    document.body.append(panel)
    panel.innerHTML =
      "<h2></h2><p></p><ul><li></li></ul><p style='white-space:nowrap'></p><pre></pre>"
    return [...panel.querySelectorAll("h2,p,li,pre")].map((node) => {
      node.textContent = "a".repeat(100)
      return node.scrollWidth > node.clientWidth + 1
    })
  })
  expect(widths).toEqual([false, false, false, true, true])
})

test("reduced motion cancels a host's smooth document scrolling", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await visit(page, "components/button")
  const html = page.locator("html")
  await html.evaluate((node) => {
    node.dataset.motion = "system"
    node.style.scrollBehavior = "smooth"
  })
  await expect(html).toHaveCSS("scroll-behavior", "smooth")
  await page.emulateMedia({ reducedMotion: "reduce" })
  await expect(html).toHaveCSS("scroll-behavior", "auto", { timeout: 1000 })
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await html.evaluate((node) => {
    node.dataset.motion = "none"
  })
  await expect(html).toHaveCSS("scroll-behavior", "auto")
})
