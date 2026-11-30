async function _verifyDarkTheme(page) {
  const checks = []
  const verify = (condition, label) => {
    if (!condition) throw new Error(label)
    checks.push(label)
  }
  const origin = await page.evaluate(() => location.origin)
  await page.goto(`${origin}/components/button.html`)
  await page.waitForFunction(() =>
    getComputedStyle(document.documentElement).getPropertyValue("--background").trim(),
  )

  // Each role resolved where it is used: on the page, on a card, in a dialog and on a card in it.
  const measured = await page.evaluate(() => {
    const root = document.documentElement
    const previous = {
      theme: root.getAttribute("data-theme"),
      palette: root.getAttribute("data-palette"),
      surface: root.getAttribute("data-surface"),
    }
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = 1
    const ctx = canvas.getContext("2d", { willReadFrequently: true })
    const hex = (color) => {
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 1, 1)
      return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3)
    }
    const probe = document.createElement("div")
    probe.innerHTML = `
      <i data-role="page"></i>
      <div class="lc-card"><i data-role="card"></i></div>
      <dialog><i data-role="sheet"></i><div class="lc-card"><i data-role="sheet-card"></i></div></dialog>`
    document.body.append(probe)
    const dialog = probe.querySelector("dialog")
    dialog.show()
    const roles = [
      "background",
      "card",
      "popover",
      "muted",
      "accent",
      "secondary",
      "border",
      "input",
      "foreground",
      "muted-foreground",
    ]
    const read = (where) => {
      const element = probe.querySelector(`[data-role="${where}"]`)
      return Object.fromEntries(
        roles.map((role) => {
          element.style.color = `var(--${role})`
          return [role, hex(getComputedStyle(element).color)]
        }),
      )
    }
    const results = {}
    try {
      root.removeAttribute("data-palette")
      root.dataset.theme = "dark"
      for (const surface of [null, "canvas"]) {
        if (surface) root.dataset.surface = surface
        else root.removeAttribute("data-surface")
        results[surface ?? "default"] = Object.fromEntries(
          ["page", "card", "sheet", "sheet-card"].map((where) => [where, read(where)]),
        )
      }
    } finally {
      probe.remove()
      for (const [name, value] of Object.entries(previous)) {
        if (value === null) root.removeAttribute(`data-${name}`)
        else root.setAttribute(`data-${name}`, value)
      }
    }
    return results
  })

  const close = (actual, expected) => {
    const want = expected.match(/\w\w/g).map((pair) => Number.parseInt(pair, 16))
    return actual.every((channel, index) => Math.abs(channel - want[index]) <= 1)
  }

  // APCA 0.0.98G-4g, text on a background, as a positive Lc rounded as APCA reports it.
  const lc = (text, background) => {
    const y = (rgb) =>
      rgb
        .map((n) => (n / 255) ** 2.4)
        .reduce((sum, n, i) => sum + n * [0.2126729, 0.7151522, 0.072175][i], 0)
    // biome-ignore lint/suspicious/noApproximativeNumericConstant: APCA's black clamp is 1.414, not the square root of 2
    const clamp = (value) => (value > 0.022 ? value : value + (0.022 - value) ** 1.414)
    const [txt, bg] = [clamp(y(text)), clamp(y(background))]
    const contrast =
      bg > txt ? (bg ** 0.56 - txt ** 0.57) * 1.14 : (bg ** 0.65 - txt ** 0.62) * 1.14
    return Math.abs(contrast) < 0.1 ? 0 : Math.round(Math.abs(contrast * 100) - 2.7)
  }

  for (const [surface, at] of Object.entries(measured)) {
    const label = surface === "canvas" ? "dark canvas" : "dark"
    const expected = [
      ["page", "background", "151515"],
      ["page", "card", "1d1d1d"],
      ["page", "popover", "1d1d1d"],
      ["page", "muted", "1d1d1d"],
      ["page", "accent", "262626"],
      ["page", "border", "414141"],
      ["page", "input", "747474"],
      ["page", "secondary", "2d2d2d"],
      ["page", "foreground", "e5e5e5"],
      ["page", "muted-foreground", "bcbdbd"],
      ["card", "secondary", "2d2d2d"],
      ["sheet-card", "card", "262626"],
      ["sheet", "accent", "2d2d2d"],
      ["sheet", "secondary", "353535"],
    ]
    for (const [where, role, hex] of expected)
      verify(
        close(at[where][role], hex),
        `${label}: --${role} ${where === "page" ? "" : `in the ${where.replace("-", " ")} `}is #${hex}`,
      )

    const text = at.page.foreground
    const muted = at.page["muted-foreground"]
    const surfaces = {
      page: at.page.background,
      card: at.page.card,
      sheet: at.page.popover,
      "card in a sheet": at["sheet-card"].card,
    }
    for (const [name, fill] of Object.entries(surfaces)) {
      if (name !== "sheet")
        verify(lc(text, fill) >= 88, `${label}: text keeps APCA Lc 88 on the ${name}`)
      verify(lc(muted, fill) >= 60, `${label}: secondary text keeps APCA Lc 60 on the ${name}`)
    }
  }
  return checks
}
