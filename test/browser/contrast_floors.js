// engines: chromium webkit
async function _verifyContrastFloors(page) {
  const origin = await page.evaluate(() => location.origin)
  const checks = []
  const verify = (ok, label) => {
    if (!ok) throw new Error(label)
    checks.push(label)
  }

  // The floors hold for the default gray primary and for a mid-tone brand primary, the hardest case
  // for a ring or badge ink (a sky blue, as a host sets it per theme).
  const primaries = [
    { name: "default primary", light: null, dark: null },
    { name: "brand primary", light: "#2e6fd4", dark: "#4b92ea" },
  ]
  const surfaces = ["--background", "--muted"]

  // Measures in the page: colors resolved and composited on a canvas, WCAG contrast between them.
  const measure = (stage, { theme, primary, surface, kind }) => {
    const root = document.documentElement
    root.dataset.theme = theme
    root.removeAttribute("data-palette")
    root.removeAttribute("data-surface")
    if (primary) root.style.setProperty("--primary", primary)
    else root.style.removeProperty("--primary")
    stage.style.backgroundColor = `var(${surface})`
    for (const element of [stage, ...stage.querySelectorAll("*")])
      for (const animation of element.getAnimations()) animation.finish()

    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = 1
    const ctx = canvas.getContext("2d", { willReadFrequently: true })
    const paint = (...layers) => {
      ctx.clearRect(0, 0, 1, 1)
      for (const layer of layers) {
        ctx.fillStyle = layer
        ctx.fillRect(0, 0, 1, 1)
      }
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
      return `rgb(${r}, ${g}, ${b})`
    }
    const luminance = (css) =>
      css
        .match(/\d+/g)
        .slice(0, 3)
        .map((n) => Number(n) / 255)
        .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
        .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0)
    const contrast = (a, b) => {
      const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
      return (high + 0.05) / (low + 0.05)
    }
    const resolve = (value, element = stage) => {
      const probe = document.createElement("i")
      probe.style.color = value
      element.append(probe)
      const color = getComputedStyle(probe).color
      probe.remove()
      return color
    }
    const behind = paint("#fff", getComputedStyle(stage).backgroundColor)

    if (kind === "ring") {
      const results = []
      for (const control of stage.querySelectorAll("button:not(:disabled), input:not(:disabled)")) {
        control.focus()
        const css = getComputedStyle(control)
        results.push({
          control:
            control.getAttribute("aria-label") || control.textContent.trim() || control.tagName,
          visible: control.matches(":focus-visible"),
          width: Number.parseFloat(css.outlineWidth),
          offset: Number.parseFloat(css.outlineOffset),
          ratio: contrast(paint(behind, css.outlineColor), behind),
        })
        control.blur()
      }
      return results
    }
    if (kind === "field") {
      return [...stage.querySelectorAll("input")].map((input) => ({
        control: input.getAttribute("placeholder") || input.name,
        ratio: contrast(paint(behind, getComputedStyle(input).borderTopColor), behind),
      }))
    }
    if (kind === "segment") {
      const group = stage.querySelector(".lc-toggle-group")
      const track = paint(behind, getComputedStyle(group).backgroundColor)
      const edge = paint(track, resolve("var(--lc-toggle-edge)", group))
      const selected = group.querySelector("[aria-checked=true]")
      const indicator = CSS.supports("anchor-name: --a") && CSS.supports("anchor-scope: all")
      const shadow = getComputedStyle(
        indicator ? group : selected,
        indicator ? "::after" : null,
      ).boxShadow
      return [
        {
          control: "selected segment",
          ratio: contrast(edge, track),
          edged: shadow.includes("1px"),
        },
      ]
    }
    if (kind === "badge") {
      const badge = stage.querySelector("[data-slot=badge][data-tone=primary]")
      const css = getComputedStyle(badge)
      const fill = paint(behind, css.backgroundColor)
      return [{ control: "primary badge", ratio: contrast(paint(fill, css.color), fill) }]
    }
    return []
  }

  const run = async (path, example, kind, floor, label) => {
    await page.goto(`${origin}/components/${path}.html`)
    const stage = page.locator(`#example-${example} [data-example-preview]`)
    await stage.waitFor()
    await page.keyboard.press("Shift")
    const previous = await stage.evaluate((stage) => ({
      theme: document.documentElement.getAttribute("data-theme"),
      style: stage.getAttribute("style"),
    }))
    const failures = []
    let lowest = Number.POSITIVE_INFINITY
    try {
      for (const theme of ["light", "dark"]) {
        for (const { name, ...primary } of primaries) {
          for (const surface of surfaces) {
            const results = await stage.evaluate(measure, {
              theme,
              primary: primary[theme],
              surface,
              kind,
            })
            for (const result of results) {
              lowest = Math.min(lowest, result.ratio)
              const where = `${theme} ${name} on ${surface}: ${result.control}`
              if (result.ratio < floor) failures.push(`${where} ${result.ratio.toFixed(2)}:1`)
              if (kind === "ring" && !(result.visible && result.width >= 2 && result.offset >= 2))
                failures.push(`${where} ring ${result.width}px at ${result.offset}px`)
              if (kind === "segment" && !result.edged) failures.push(`${where} has no edge`)
            }
          }
        }
      }
    } finally {
      await stage.evaluate((stage, previous) => {
        document.documentElement.style.removeProperty("--primary")
        if (previous.theme === null) document.documentElement.removeAttribute("data-theme")
        else document.documentElement.setAttribute("data-theme", previous.theme)
        if (previous.style === null) stage.removeAttribute("style")
        else stage.setAttribute("style", previous.style)
      }, previous)
    }
    verify(
      failures.length === 0,
      `${label} (lowest ${lowest.toFixed(2)}:1): ${failures.join("; ")}`,
    )
  }

  await run(
    "button",
    1,
    "ring",
    3,
    "The focus ring is 2px, 2px off the control and 3:1 against the page and a card",
  )
  await run("input", 1, "ring", 3, "A focused field's ring is 3:1 against the page and a card")
  await run("input", 1, "field", 3, "A field's edge is 3:1 against the page and a card")
  await run("toggle_group", 1, "segment", 3, "The selected segment's edge is 3:1 against its track")
  await run("badge", 1, "badge", 4.5, "Primary badge ink is 4.5:1 on its soft fill")

  // The emoji picker opens a dialog and says so.
  await page.goto(`${origin}/components/emoji.html`)
  const emoji = page.locator("[data-lc-emoji-picker-target=trigger]").first()
  await emoji.waitFor({ state: "attached" })
  verify(
    (await emoji.getAttribute("aria-haspopup")) === "dialog",
    "The emoji picker's trigger declares the dialog it opens",
  )

  return checks
}
