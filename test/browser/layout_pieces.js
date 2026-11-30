async function _verifyLayoutPieces(page) {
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
  const indicatorOnCurrent = (bar) =>
    page.waitForFunction((selector) => {
      const nav = document.querySelector(selector)
      const indicator = nav.querySelector("[data-slot=nav-indicator]").getBoundingClientRect()
      const current = nav.querySelector("[aria-current=page]").getBoundingClientRect()
      return (
        nav.hasAttribute("data-indicator") &&
        ["left", "top", "width", "height"].every(
          (side) => Math.abs(indicator[side] - current[side]) < 1,
        )
      )
    }, bar)

  await visit("nav_list")
  const row = 'main nav[data-slot=nav-list][data-layout="row"]'
  const dock = 'main nav[data-slot=nav-list][data-layout="dock"]'
  await indicatorOnCurrent(row)
  verify(true, "the indicator covers the current link once placed")
  await page.waitForFunction(
    (selector) =>
      getComputedStyle(document.querySelector(`${selector} [aria-current=page]`))
        .backgroundColor === "rgba(0, 0, 0, 0)",
    row,
  )
  verify(true, "with the indicator placed the current link drops its own fill")

  await page.locator(`${row} a[href="#activity"]`).click()
  verify(
    (await page.locator(`${row} a[href="#activity"]`).getAttribute("aria-current")) === "page",
    "clicking a link makes it current",
  )
  await indicatorOnCurrent(row)
  verify(true, "the indicator slides to the clicked link")

  await page.evaluate(() => {
    document.documentElement.dir = "rtl"
  })
  await page.locator(`${row} a[href="#files"]`).click()
  await indicatorOnCurrent(row)
  verify(true, "the indicator follows the current link right to left")
  await page.evaluate(() => {
    document.documentElement.dir = "ltr"
  })

  const dockLayout = await page.evaluate((selector) => {
    const link = document.querySelector(`${selector} a`)
    const icon = link.querySelector("svg").getBoundingClientRect()
    const label = link.querySelector("span").getBoundingClientRect()
    const widths = [...document.querySelectorAll(`${selector} a`)].map(
      (a) => a.getBoundingClientRect().width,
    )
    return {
      stacked: icon.bottom <= label.top + 1,
      height: link.getBoundingClientRect().height,
      equal: Math.max(...widths) - Math.min(...widths) < 1,
    }
  }, dock)
  verify(dockLayout.stacked, "the dock stacks each icon above its label")
  verify(dockLayout.equal, "dock cells share the width")
  verify(dockLayout.height >= 44, "dock links are at least 44px tall")

  await visit("collapsible")
  const chevron = page.locator(
    "details[data-slot=collapsible]:has([data-slot=collapsible-indicator])",
  )
  const rotation = () =>
    chevron.evaluate((details) => {
      const icon = details.querySelector("[data-slot=collapsible-indicator]")
      return getComputedStyle(icon).rotate
    })
  verify(["none", "0deg"].includes(await rotation()), "a closed chevron points down")
  verify(
    (await chevron.evaluate((details) => getComputedStyle(details).backgroundColor)) ===
      "rgba(0, 0, 0, 0)",
    "card: false drops the card surface",
  )
  await chevron.locator("summary").click()
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector("details[open] [data-slot=collapsible-indicator]"))
        .rotate === "180deg",
  )
  verify(true, "an open chevron turns over")
  const summaryHeight = await chevron.evaluate(
    (details) => details.querySelector("summary").getBoundingClientRect().height,
  )
  verify(summaryHeight >= 40, "a chevron summary keeps a control-sized hit target")
  const buttonSummary = await page
    .locator("details[data-slot=collapsible] summary[class*=rounded-pill]")
    .evaluate((summary) => ({ display: getComputedStyle(summary).display }))
  verify(buttonSummary.display === "inline-flex", "a button summary takes the button's layout")

  await visit("toast")
  const region = page.locator('[data-slot=toast-region][data-placement="bottom-center"]')
  const show = async () => {
    await region.evaluate((element) => element.replaceChildren())
    await page.getByRole("button", { name: "Add expense" }).click()
    await region.locator("[data-slot=toast]").waitFor()
    await page.waitForFunction(() =>
      document.querySelector('[data-placement="bottom-center"]')?.matches(":popover-open"),
    )
    return region.evaluate((element) => {
      const box = element.getBoundingClientRect()
      return {
        centre: box.left + box.width / 2,
        top: box.top,
        bottom: box.bottom,
        width: innerWidth,
        height: innerHeight,
        open: element.matches(":popover-open"),
      }
    })
  }
  const desktop = await show()
  verify(desktop.open, "a placed region still opens in the top layer")
  verify(Math.abs(desktop.centre - desktop.width / 2) < 2, "bottom_center centres the region")
  verify(desktop.height - desktop.bottom < 40, "bottom_center sits at the bottom")
  await page.setViewportSize({ width: 390, height: 800 })
  const phone = await show()
  verify(Math.abs(phone.centre - phone.width / 2) < 2, "mobile top_center centres the region")
  verify(phone.top < 40, "mobile_placement moves the region to the top below sm")
  await region.evaluate((element) => element.style.setProperty("--lc-toast-offset-top", "80px"))
  const belowHeader = await show()
  verify(Math.abs(belowHeader.top - 80) < 2, "--lc-toast-offset-top moves only the top edge")
  await region.evaluate((element) => element.style.removeProperty("--lc-toast-offset-top"))
  await page.setViewportSize({ width: 1440, height: 900 })

  await visit("list_group")
  const rows = await page.evaluate(() => {
    const group = document.querySelector("[data-slot=list-group]")
    const list = [...group.querySelectorAll(":scope > [data-slot=list-row]")]
    const radius = (row, corner) => parseFloat(getComputedStyle(row)[corner])
    return {
      gaps: list
        .slice(1)
        .map(
          (row, index) =>
            row.getBoundingClientRect().top - list[index].getBoundingClientRect().bottom,
        ),
      firstTop: radius(list[0], "borderTopLeftRadius"),
      firstBottom: radius(list[0], "borderBottomLeftRadius"),
      middle: radius(list[1], "borderTopLeftRadius") + radius(list[1], "borderBottomLeftRadius"),
      lastBottom: radius(list.at(-1), "borderBottomLeftRadius"),
    }
  })
  verify(
    rows.gaps.every((gap) => Math.abs(gap - 2) < 0.5),
    "rows sit 2px apart",
  )
  verify(rows.firstTop > 0 && rows.firstBottom === 0, "only the first row's top corners round")
  verify(rows.middle === 0, "middle rows are square")
  verify(rows.lastBottom > 0, "the last row's bottom corners round")

  const linked = page
    .locator("[data-slot=list-row]")
    .filter({ has: page.locator("[data-slot=list-link]") })
  await linked.click({ position: { x: 8, y: 8 } })
  verify(
    new URL(page.url()).hash === "#laptop",
    "a click anywhere in a linked row follows its title",
  )
  const control = await linked.locator("button").evaluate((button) => {
    const box = button.getBoundingClientRect()
    return (
      document
        .elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
        ?.closest("button") === button
    )
  })
  verify(control, "a linked row's own controls sit above its link")

  // Secondary fills sit a step above --accent everywhere, rows included, so a resting button never
  // matches a hovered row.
  const surfaces = await page.evaluate(() => {
    const button = document.querySelector("[data-slot=list-row] [data-slot=button]")
    button.style.transition = "none"
    const probe = (value) => {
      const element = document.createElement("i")
      element.style.color = value
      button.parentElement.append(element)
      const color = getComputedStyle(element).color
      element.remove()
      return color
    }
    return {
      button: getComputedStyle(button).backgroundColor,
      secondary: probe("var(--secondary)"),
      accent: probe("var(--accent)"),
    }
  })
  verify(
    surfaces.button === surfaces.secondary && surfaces.button !== surfaces.accent,
    "secondary buttons in rows keep --secondary, apart from the --accent row hover",
  )

  await visit("card")
  const field = await page.evaluate(() => {
    const root = document.documentElement
    root.style.setProperty("--input", "rgb(4, 5, 6)")
    const inCard = document.querySelector(".lc-card input")
    inCard.style.transition = "none"
    const style = getComputedStyle(inCard)
    const result = { fill: style.backgroundColor, edge: style.borderTopColor }
    root.style.removeProperty("--input")
    return result
  })
  verify(field.fill === "rgba(0, 0, 0, 0)", "fields in cards show the card through")
  verify(field.edge === "rgb(4, 5, 6)", "a field's border is --input")

  const edges = await page.evaluate(() => {
    const card = document.createElement("div")
    card.className = "lc-card"
    card.style.transition = "none"
    document.body.append(card)
    const edge = () => getComputedStyle(card).boxShadow
    const plain = edge()
    card.innerHTML = '<div data-slot="menu"><button data-tone="destructive">Remove</button></div>'
    const menu = edge()
    card.innerHTML = '<button data-tone="destructive">Delete</button>'
    const own = edge()
    card.remove()
    return { plain, menu, own }
  })
  verify(
    edges.menu === edges.plain,
    "a destructive option in a card's closed menu leaves the edge alone",
  )
  verify(edges.own !== edges.plain, "a destructive control in the card tints its edge")

  // A card in an open dialog stands apart from the dialog, in every theme and surface.
  const nested = await page.evaluate(() => {
    const root = document.documentElement
    const dialog = document.createElement("dialog")
    dialog.style.background = "var(--popover)"
    dialog.innerHTML = '<div class="lc-card" style="transition: none">Card</div>'
    document.body.append(dialog)
    dialog.showModal()
    const card = dialog.querySelector(".lc-card")
    const results = []
    for (const theme of ["light", "dark"])
      for (const surface of [null, "canvas"]) {
        root.dataset.theme = theme
        if (surface) root.dataset.surface = surface
        else delete root.dataset.surface
        const fill = getComputedStyle(card).backgroundColor
        const edge = getComputedStyle(card).boxShadow
        results.push({
          theme,
          surface,
          apart:
            fill !== getComputedStyle(dialog).backgroundColor ||
            /0px 0px 0px (?!0px)[\d.]+px/.test(edge),
        })
      }
    delete root.dataset.surface
    root.dataset.theme = "light"
    dialog.remove()
    return results
  })
  for (const { theme, surface, apart } of nested)
    verify(apart, `${theme}${surface ? " canvas" : ""}: a card in a dialog stands apart from it`)

  return checks
}
