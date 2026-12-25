import { expect, test, visit } from "./support.js"

test.describe("list group rows", () => {
  // The group's own corners, which its first and last rows take, and the gaps between its list items.
  const rows = (page) =>
    page.evaluate(() => {
      const group = document.querySelector("[data-slot=list-group]")
      const items = [...group.querySelectorAll(":scope > li")]
      const style = getComputedStyle(group)
      return {
        gaps: items
          .slice(1)
          .map(
            (item, index) =>
              item.getBoundingClientRect().top - items[index].getBoundingClientRect().bottom,
          ),
        children: [...group.children].map((child) => child.localName),
        corners: [style.borderTopLeftRadius, style.borderBottomRightRadius].map(Number.parseFloat),
        clips: style.overflow,
        rowCorners: items
          .flatMap((item) => [...item.children])
          .map((row) => {
            const { borderTopLeftRadius, borderBottomLeftRadius } = getComputedStyle(row)
            return [borderTopLeftRadius, borderBottomLeftRadius].map(Number.parseFloat)
          }),
      }
    })
  const linked = (page) =>
    page
      .locator("[data-slot=list-row]")
      .filter({ has: page.locator("[data-slot=list-item-link][href$='#laptop']") })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/list_group")
  })

  // The group is a container: its rows pad by its own width, not the screen's, and in a parent
  // that sizes to its content it falls back to 20rem instead of collapsing.
  test("rows pad by the group's width, and a content-sized parent gets a 20rem group", async ({
    page,
  }) => {
    const sizes = await page.evaluate(() => {
      const group = document.querySelector("[data-slot=list-group]")
      const place = (style) => {
        const host = document.createElement("div")
        host.style.cssText = style
        host.append(group.cloneNode(true))
        document.querySelector("main").prepend(host)
        const clone = host.firstElementChild
        const row = clone.querySelector("[data-slot=list-row]")
        return {
          width: clone.getBoundingClientRect().width,
          padding: Number.parseFloat(getComputedStyle(row).paddingInlineStart),
        }
      }
      return {
        narrow: place("inline-size: 30rem"),
        wide: place("inline-size: 40rem"),
        flexItem: place("display: flex"),
        fit: place("inline-size: fit-content"),
      }
    })
    expect(sizes.wide.padding, JSON.stringify(sizes)).toBeGreaterThan(sizes.narrow.padding)
    expect(sizes.flexItem.width, JSON.stringify(sizes)).toBeCloseTo(320, 0)
    expect(sizes.fit.width, JSON.stringify(sizes)).toBeCloseTo(320, 0)
  })

  test("rows sit 2px apart", async ({ page }) => {
    const { gaps } = await rows(page)
    expect(gaps.length).toBeGreaterThan(0)
    for (const gap of gaps) expect(Math.abs(gap - 2), JSON.stringify(gaps)).toBeLessThan(0.5)
  })

  test("the group is a list of list items", async ({ page }) => {
    const { children } = await rows(page)
    expect(new Set(children)).toEqual(new Set(["li"]))
  })

  test("the group rounds its corners without clipping, its first and last rows take them, and the rows between are square", async ({
    page,
  }) => {
    const { corners, clips, rowCorners } = await rows(page)
    const [radius] = corners
    expect(radius).toBeGreaterThan(0)
    expect(clips).toBe("visible")
    expect(rowCorners[0]).toEqual([radius, 0])
    expect(rowCorners.at(-1)).toEqual([0, radius])
    for (const corner of rowCorners.slice(1, -1)) expect(corner).toEqual([0, 0])
  })

  // A clip on the group cut the inset ring off at its corners (wariwari restyled its rows for it).
  // The ring is an outline, which follows its element's corners, inset or (a row with a stretched
  // link) outside it; nothing around it clips, or what does has the same corners.
  for (const [where, row] of [
    ["first", "Recovery codes"],
    ["last", "Delete account"],
  ]) {
    test(`the focus ring of the ${where} row follows the group's corners, unclipped`, async ({
      page,
    }) => {
      const ring = await page.evaluate(
        ({ where, row }) => {
          const group = document.querySelector("[data-slot=list-group]")
          const item = [...group.children].find((li) => li.textContent.includes(row))
          if (where === "first") group.prepend(item)
          const control = item.querySelector("a, button")
          control.focus()
          const focused = item.querySelector(":focus-visible, :has(:focus-visible)")
          const ringed = control.matches(".lc-list-item") ? control : item.firstElementChild
          const corner = where === "first" ? "borderTopLeftRadius" : "borderBottomLeftRadius"
          const clippers = []
          for (
            let node = ringed.parentElement;
            node !== group.parentElement;
            node = node.parentElement
          ) {
            const style = getComputedStyle(node)
            if (style.overflow !== "visible") clippers.push(Number.parseFloat(style[corner]))
          }
          const style = getComputedStyle(ringed)
          return {
            focused: Boolean(focused),
            outline: style.outlineStyle,
            corner: Number.parseFloat(style[corner]),
            group: Number.parseFloat(getComputedStyle(group)[corner]),
            clippers,
          }
        },
        { where, row },
      )
      const detail = JSON.stringify(ring)
      expect(ring.focused, detail).toBe(true)
      expect(ring.outline, detail).toBe("solid")
      expect(ring.corner, detail).toBe(ring.group)
      for (const clipper of ring.clippers) expect(clipper, detail).toBe(ring.group)
    })
  }

  test("a click anywhere in a linked row follows its title", async ({ page }) => {
    await linked(page).click({ position: { x: 8, y: 8 } })
    await expect(page).toHaveURL(/#laptop$/)
  })

  test("a linked row's own controls sit above its link", async ({ page }) => {
    const button = linked(page).locator("button")
    await button.scrollIntoViewIfNeeded()
    const onTop = await button.evaluate((button) => {
      const box = button.getBoundingClientRect()
      return (
        document
          .elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
          ?.closest("button") === button
      )
    })
    expect(onTop).toBe(true)
  })

  // Secondary fills sit a step above --accent everywhere, rows included, so a resting button never
  // matches a hovered row.
  test("secondary buttons in rows keep --secondary, apart from the --accent row hover", async ({
    page,
  }) => {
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
    expect(surfaces.button).toBe(surfaces.secondary)
    expect(surfaces.button).not.toBe(surfaces.accent)
  })
})

test.describe("rows that open, delete and object", () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/list_group")
  })

  test("A collapsible row opens below itself from its summary, and its chevron turns", async ({
    page,
  }) => {
    const row = page.locator("details.lc-list-row")
    const content = row.locator("[data-slot=collapsible-content]")
    await expect(content).toBeHidden()
    await row.locator("summary").click()
    await expect(content).toBeVisible()
    await expect(row.locator("summary [data-slot=collapsible-indicator]")).toHaveCSS(
      "rotate",
      "180deg",
    )
    await row.locator("summary").click()
    await expect(content).toBeHidden()
  })

  test("An invalid control fills its row with the destructive tint", async ({ page }) => {
    const [fill, tint] = await page
      .locator(".lc-list-field:has([aria-invalid=true])")
      .evaluate((row) => {
        const probe = document.createElement("span")
        probe.style.backgroundColor = "var(--color-destructive-soft)"
        document.body.append(probe)
        return [getComputedStyle(row).backgroundColor, getComputedStyle(probe).backgroundColor]
      })
    expect(fill).toBe(tint)
  })

  test("A destructive row is in destructive ink, fills its row, and hovers in the destructive tint", async ({
    page,
  }) => {
    const button = page.locator("button.lc-list-item--destructive[data-slot=list-item]")
    await button.hover()
    const result = await button.evaluate((element) => {
      const probe = document.createElement("span")
      probe.style.color = "var(--destructive)"
      probe.style.backgroundColor = "var(--color-destructive-soft)"
      document.body.append(probe)
      for (const animation of document.getAnimations()) animation.finish()
      return {
        ink: getComputedStyle(element).color,
        fill: getComputedStyle(element).backgroundColor,
        width: element.offsetWidth,
        row: element.parentElement.offsetWidth,
        destructive: getComputedStyle(probe).color,
        tint: getComputedStyle(probe).backgroundColor,
      }
    })
    expect(result.ink).toBe(result.destructive)
    expect(result.fill).toBe(result.tint)
    expect(result.width).toBe(result.row)
  })

  // One press rule (lc-row-press) for every row: --accent under the pointer, the chosen row's own
  // fill above it, nothing on a disabled row, and a destructive item's tint without touching --accent.
  test("A choice hovers in --accent, a chosen one keeps its fill and a disabled one stays as it is", async ({
    page,
  }) => {
    const choices = page.locator(".lc-list-choice")
    const fill = (choice) =>
      choice.evaluate((element) => {
        for (const animation of element.getAnimations()) animation.finish()
        return getComputedStyle(element).backgroundColor
      })
    const accent = await page.evaluate(() => {
      const probe = document.createElement("span")
      probe.style.backgroundColor = "var(--accent)"
      document.body.append(probe)
      return getComputedStyle(probe).backgroundColor
    })
    const [chosen, plain] = [
      choices.filter({ has: page.locator(":checked") }).first(),
      choices.nth(1),
    ]
    const resting = { chosen: await fill(chosen), plain: await fill(plain) }

    await plain.hover()
    expect(await fill(plain)).toBe(accent)
    await chosen.hover()
    expect(resting.chosen).not.toBe(accent)
    expect(await fill(chosen)).toBe(resting.chosen)
    await plain.locator("input").evaluate((input) => {
      input.disabled = true
    })
    await plain.hover({ force: true })
    expect(await fill(plain)).toBe(resting.plain)

    const destructive = page.locator("button.lc-list-item--destructive[data-slot=list-item]")
    await destructive.hover()
    expect(
      await destructive.evaluate((element) => {
        const probe = document.createElement("span")
        probe.style.backgroundColor = "var(--accent)"
        element.append(probe)
        return getComputedStyle(probe).backgroundColor
      }),
    ).toBe(accent)
  })

  test("A bled row link's text lines up with the card's heading", async ({ page }) => {
    const card = page.locator(".lc-card:has(.lc-row-link--bleed)")
    const [heading, link] = await Promise.all([
      card.locator("h3").boundingBox(),
      card
        .locator(".lc-row-link--bleed")
        .first()
        .evaluate((element) => {
          const box = element.getBoundingClientRect()
          return box.left + Number.parseFloat(getComputedStyle(element).paddingLeft)
        }),
    ])
    expect(Math.abs(link - heading.x)).toBeLessThan(1)
  })

  test("A plain date and time are as wide as their values", async ({ page }) => {
    const field = page.locator(".lc-list-field:has(input[type=date])")
    const [date, row] = await Promise.all([
      field.locator("input[type=date]").evaluate((input) => input.offsetWidth),
      field.evaluate((element) => element.offsetWidth),
    ])
    expect(date).toBeLessThan(row / 2)
  })
})

test.describe("plain fields on a touch screen", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

  test("are 44px targets that don't make their row taller", async ({ page }) => {
    await visit(page, "components/list_group")
    const field = page.locator(".lc-list-field:has(input[name=description]):visible")
    const [input, grid] = await Promise.all([
      field.locator("input").evaluate((element) => element.offsetHeight),
      field.locator("[data-slot=list-field-grid]").evaluate((element) => element.offsetHeight),
    ])
    expect(input).toBeGreaterThanOrEqual(44)
    expect(grid).toBeLessThan(44)
  })
})

test.describe("plain rows", () => {
  test("They lie on the popover's surface, and their links carry link_attributes:", async ({
    page,
  }) => {
    await visit(page, "components/list_group")
    await page.locator("#example-5").getByRole("button", { name: "Save to a list" }).click()
    const panel = page.getByRole("dialog", { name: "Save to a list" })
    const row = panel.locator(".lc-list-row").first()
    await expect(row).toBeVisible()
    expect(await row.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(
      "rgba(0, 0, 0, 0)",
    )
    await expect(panel.getByRole("link", { name: "Wants to go" })).toHaveAttribute(
      "data-turbo-frame",
      "_top",
    )
  })
})

test.describe("a list group beside a card", () => {
  test("have the same corners", async ({ page }) => {
    await visit(page, "components/list_group")
    const radius = (selector) =>
      page.evaluate(
        (selector) =>
          Number.parseFloat(getComputedStyle(document.querySelector(selector)).borderTopLeftRadius),
        selector,
      )
    await visit(page, "components/card")
    const card = await radius(".lc-card")
    await visit(page, "components/list_group")
    expect(await radius("[data-slot=list-group]")).toBe(card)
  })
})

for (const theme of ["light", "dark"]) {
  test(`the grouped fields submit one payer at 320px in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 })
    await visit(page, "components/list_group")
    const group = page
      .locator('[data-slot="list-group"]')
      .filter({ has: page.locator('input[name="description"]') })
      .first()
    await group.evaluate((node, theme) => {
      document.documentElement.dataset.theme = theme
      const form = document.createElement("form")
      node.replaceWith(form)
      form.append(node)
    }, theme)
    const data = () => group.evaluate((node) => [...new FormData(node.closest("form"))])
    const expected = (payer) => [
      ["description", ""],
      ["payer", payer],
      ["date", "2026-11-06"],
      ["time", "19:30"],
    ]
    expect(await data()).toEqual(expected("ada"))
    await group.getByText("Grace", { exact: true }).click()
    expect(await data()).toEqual(expected("grace"))
    await group.getByRole("radio", { name: "Grace" }).press("ArrowLeft")
    expect(await data()).toEqual(expected("ada"))
    await group.getByText("Grace", { exact: true }).click()
    await group.evaluate((node) => node.closest("form").reset())
    expect(await data()).toEqual(expected("ada"))
    expect(await group.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true)
  })
}

test("activity keeps the entry and receipt independent at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await visit(page, "components/list_group")
  const history = page.locator(".lc-list-group--activity:visible").first()
  const row = history.locator("[data-slot=list-row]").first()
  await expect(row).toBeVisible()
  expect(await row.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await row.getByRole("link", { name: "Receipt" }).click()
  await expect(page).toHaveURL(/#receipt$/)
  await row.getByRole("link", { name: "Uploaded a photo" }).click()
  await expect(page).toHaveURL(/#photo$/)
})
