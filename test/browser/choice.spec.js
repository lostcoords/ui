import { expect, test, visit } from "./support.js"

test.describe("the switch track on surfaces", () => {
  // The track is a tint, so it shows on every surface of both stackings.
  test("An unchecked switch track stands out from every surface", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/switch")
    const failures = await page
      .locator("[data-example-preview]")
      .first()
      .evaluate((stage) => {
        const root = document.documentElement
        const input = stage.querySelector("input[role=switch]")
        const canvas = document.createElement("canvas")
        canvas.width = canvas.height = 1
        const ctx = canvas.getContext("2d")
        const color = (css, backdrop) => {
          ctx.clearRect(0, 0, 1, 1)
          if (backdrop) {
            ctx.fillStyle = backdrop
            ctx.fillRect(0, 0, 1, 1)
          }
          ctx.fillStyle = css
          ctx.fillRect(0, 0, 1, 1)
          return [...ctx.getImageData(0, 0, 1, 1).data]
        }
        const failures = []
        root.removeAttribute("data-palette")
        input.checked = false
        for (const theme of ["light", "dark", "light canvas", "dark canvas"]) {
          const [scheme, stacking] = theme.split(" ")
          root.dataset.theme = scheme
          if (stacking) root.dataset.surface = stacking
          else root.removeAttribute("data-surface")
          for (const surface of ["--background", "--muted", "--accent", "--card"]) {
            stage.setAttribute("style", `background-color: var(${surface})`)
            for (const animation of stage.getAnimations()) animation.finish()
            for (const animation of input.getAnimations()) animation.finish()
            const backdrop = getComputedStyle(stage).backgroundColor
            const track = color(getComputedStyle(input).backgroundColor, backdrop)
            const behind = color(backdrop)
            const difference = Math.max(...track.slice(0, 3).map((n, i) => Math.abs(n - behind[i])))
            if (difference < 24) failures.push(`${theme} ${surface}`)
          }
        }
        return failures
      })
    expect(failures).toEqual([])
  })
})
