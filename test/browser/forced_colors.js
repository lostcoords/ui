// engines: chromium
async function _verifyForcedColors(page) {
  // Forced-colors mode (Windows High Contrast) drops fills and shadows and repaints colors from the
  // system palette, so every state a fill alone marks needs an edge or a system color there.
  await page.emulateMedia({ forcedColors: "active" })
  await page.setViewportSize({ width: 1280, height: 900 })
  page.setDefaultTimeout(10000)
  const origin = await page.evaluate(() => location.origin)
  const checks = []
  const verify = (condition, message) => {
    if (!condition) throw new Error(message)
    checks.push(message)
  }
  const visit = async (component) => {
    await page.goto(`${origin}/components/${component}.html`)
    await page.locator('[data-controller~="showcase"]').waitFor()
  }
  // A system color as the browser resolves it.
  const system = (name) =>
    page.evaluate((name) => {
      const probe = document.createElement("i")
      probe.style.color = name
      document.body.append(probe)
      const color = getComputedStyle(probe).color
      probe.remove()
      return color
    }, name)
  const highlight = await system("Highlight")
  verify(
    await page.evaluate(() => matchMedia("(forced-colors: active)").matches),
    "the page sees forced colors",
  )

  await visit("button")
  const triggers = await page.evaluate(() =>
    [...document.querySelectorAll("main [data-slot=select-trigger]")].map((trigger) => {
      const style = getComputedStyle(trigger)
      return {
        variant: trigger.dataset.variant,
        active: trigger.hasAttribute("data-active"),
        width: Number.parseFloat(style.borderTopWidth),
        color: style.borderTopColor,
      }
    }),
  )
  verify(
    triggers.length > 0 &&
      triggers.every(
        (t) => t.width > 0 && t.color !== "rgba(0, 0, 0, 0)" && t.color !== "transparent",
      ),
    `every select trigger keeps a visible edge: ${JSON.stringify(triggers)}`,
  )
  verify(
    triggers.some((t) => t.active) &&
      triggers.filter((t) => t.active).every((t) => t.color === highlight),
    `a picked filter trigger (data-active) takes a Highlight edge: ${JSON.stringify(triggers.filter((t) => t.active))}`,
  )

  // The focus ring is repainted in Highlight.
  const first = page.locator("main [data-slot=select-trigger]").first()
  await first.focus()
  await page.keyboard.press("Shift+Tab")
  await page.keyboard.press("Tab")
  const ring = await first.evaluate((trigger) => {
    const style = getComputedStyle(trigger)
    return {
      focused: document.activeElement === trigger,
      style: style.outlineStyle,
      color: style.outlineColor,
    }
  })
  verify(
    ring.focused && ring.style !== "none" && ring.color === highlight,
    `the keyboard focus ring is drawn in Highlight: ${JSON.stringify(ring)}`,
  )

  await visit("checkbox")
  const round = await page.evaluate(() => {
    const input = document.querySelector("main input.lc-checkbox-round")
    return input ? { appearance: getComputedStyle(input).appearance } : null
  })
  verify(
    round && round.appearance === "auto",
    `a round checkbox falls back to the system checkbox: ${JSON.stringify(round)}`,
  )

  await visit("toggle_group")
  const segment = await page.evaluate(() => {
    const item = document.querySelector(
      "main .lc-toggle-group .lc-toggle-group-item:is([aria-checked=true],[aria-pressed=true],[aria-selected=true],:has(input:checked))",
    )
    const style = getComputedStyle(item)
    return { width: Number.parseFloat(style.borderTopWidth), color: style.borderTopColor }
  })
  verify(
    segment.width > 0 && segment.color === highlight,
    `the selected segment draws a Highlight border: ${JSON.stringify(segment)}`,
  )

  return checks
}
