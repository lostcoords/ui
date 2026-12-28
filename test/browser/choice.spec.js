import { example, expect, resolveColor, tab, test, visit } from "./support.js"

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
        for (const theme of ["light", "dark"]) {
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

test.describe("choice chips", () => {
  test("Chips wrap in a row, Space chooses one, and a chosen chip is filled", async ({ page }) => {
    await visit(page, "components/checkbox")
    const group = example(page, "Chips").locator("[data-slot=choice-group-items]")
    const chips = group.locator("label.lc-choice--chip")
    await expect(chips).toHaveCount(5)

    // Side by side, not stacked: every chip starts on the first one's row until the row is full.
    const boxes = await chips.evaluateAll((labels) =>
      labels.map((label) => label.getBoundingClientRect().top),
    )
    expect(boxes[1]).toBe(boxes[0])

    const fill = (label) => label.evaluate((node) => getComputedStyle(node).backgroundColor)
    const primary = await resolveColor(page, "var(--primary)")
    expect(await fill(chips.nth(0))).toBe(primary)
    expect(await fill(chips.nth(1))).not.toBe(primary)

    // The input is not drawn but stays in the Tab order: Tab reaches the chosen chip's, Tab again the next.
    await chips.nth(0).locator("input").focus()
    await tab(page)
    await expect(chips.nth(1).locator("input")).toBeFocused()
    await expect(chips.nth(1)).toHaveCSS("outline-style", /solid|auto/)
    await page.keyboard.press("Space")
    await expect(chips.nth(1).locator("input")).toBeChecked()
    expect(await fill(chips.nth(1))).toBe(primary)

    // Space again unchooses it, and the chip rests again.
    await page.keyboard.press("Space")
    await expect(chips.nth(1).locator("input")).not.toBeChecked()
    expect(await fill(chips.nth(1))).not.toBe(primary)

    // A click on the label chooses it too, and the input keeps its name for the form.
    await chips.nth(2).click()
    await expect(chips.nth(2).locator("input")).toBeChecked()
    await expect(chips.nth(2).locator("input")).toHaveAttribute("name", /genre\[\]$/)
  })
})

test("unanswered radios stay empty when a selection is cleared", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await visit(page, "components/radio")
  const radios = example(page, "Radio group").getByRole("radio")
  const marks = () =>
    radios.evaluateAll((inputs) => inputs.map((input) => getComputedStyle(input, "::before").scale))
  const clear = () =>
    radios.evaluateAll((inputs) => {
      for (const input of inputs) input.checked = false
    })

  await clear()
  expect(await marks()).toEqual(["0", "0", "0"])
  await expect(radios.first()).toHaveCSS("background-color", "rgba(0, 0, 0, 0)")
  await radios.first().press("ArrowDown")
  await expect(radios.nth(1)).toBeChecked()
  expect(await marks()).toEqual(["0", "1", "0"])
  await clear()
  expect(await marks()).toEqual(["0", "0", "0"])
})

test("a mixed checkbox keeps its mark", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await visit(page, "components/checkbox")
  const box = page.locator("[data-example-preview]").first().getByRole("checkbox").nth(1)
  await box.evaluate((input) => {
    input.indeterminate = true
  })
  await expect(box).toHaveCSS("scale", "1", { pseudo: "before" })
})
