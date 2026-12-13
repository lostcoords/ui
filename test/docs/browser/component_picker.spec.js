import { expect, settled, test, visit } from "../../browser/support.js"

test.describe("component picker", () => {
  const picker = (page) => page.locator(".component-picker__link")
  const rowsOf = async (page) => Math.ceil((await picker(page).count()) / 2)
  // Top and height of every link: the click targets, which the wave must not move.
  const targets = (page) =>
    picker(page).evaluateAll((nodes) =>
      nodes.map((node) => {
        const box = node.getBoundingClientRect()
        return [box.top, box.height]
      }),
    )
  // How the links sit: links per column, whether they read alphabetically, and where the columns meet.
  const columns = (page) =>
    picker(page).evaluateAll((nodes) => {
      const lefts = [...new Set(nodes.map((node) => node.offsetLeft))].sort((a, b) => a - b)
      const titles = nodes.map((node) => node.querySelector(".component-picker__title").textContent)
      return {
        columns: lefts.map((left) => nodes.filter((node) => node.offsetLeft === left).length),
        sorted: titles.join() === [...titles].sort((a, b) => a.localeCompare(b)).join(),
        secondColumnLeft: Math.min(
          ...nodes
            .filter((node) => node.offsetLeft === lefts[1])
            .map((node) => node.getBoundingClientRect().left),
        ),
      }
    })
  // The picker's motion is CSS transitions that start when a link's data-distance changes, so it is
  // at rest once the selection is where the test put it and every transition has finished.
  const selected = async (page, link) => {
    await expect(link).toHaveAttribute("data-distance", "0")
    await settled(page, ".component-picker")
  }
  // Points at the seventh row and measures every title once the wave is at rest.
  const wave = async (page) => {
    const links = picker(page)
    const rows = await rowsOf(page)
    const before = await targets(page)
    const box = await links.nth(6).boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await selected(page, links.nth(6))
    const titles = await links.evaluateAll((nodes, rows) => {
      const motion = (nodes) =>
        nodes.map((node) => {
          const title = node.querySelector(".component-picker__title")
          const matrix = new DOMMatrix(getComputedStyle(title).transform)
          return { scale: matrix.a, shift: matrix.e, right: title.getBoundingClientRect().right }
        })
      return { column: motion(nodes.slice(0, rows)), other: motion(nodes.slice(rows)) }
    }, rows)
    return { ...titles, before, after: await targets(page) }
  }
  const focusFifth = async (page) => {
    await picker(page).nth(4).focus()
    await expect(picker(page).nth(4)).toBeFocused()
  }

  test.beforeEach(async ({ page }) => {
    await visit(page, "components")
  })

  test("The picker retains the complete list of component links", async ({ page }) => {
    const count = await picker(page).count()
    expect(count).toBeGreaterThan(0)
    await expect(
      // The sidebar's list opens with the components index itself, which the picker is.
      page.locator(
        'aside[aria-label="Documentation sidebar"] ul[aria-label="Components"] a:not([href$="/components"])',
      ),
    ).toHaveCount(count)
  })

  test("Desktop splits the components into two balanced columns", async ({ page }) => {
    const count = await picker(page).count()
    const layout = await columns(page)
    expect(layout.columns).toEqual([Math.ceil(count / 2), Math.floor(count / 2)])
  })

  test("Components stay alphabetical down the first column, then the second", async ({ page }) => {
    expect((await columns(page)).sorted).toBe(true)
  })

  test("No title is picked at rest, and the wave goes when the pointer leaves the list", async ({ page }) => {
    await visit(page, "components")
    const distances = () => picker(page).evaluateAll((nodes) => [...new Set(nodes.map((node) => node.dataset.distance))])
    expect(await distances()).toEqual(["5"])
    const box = await picker(page).nth(3).boundingBox()
    await page.mouse.move(box.x + 20, box.y + box.height / 2)
    await expect.poll(distances).toContain("0")
    await page.mouse.move(2, 2)
    await expect.poll(distances).toEqual(["5"])
  })

  test("The wave grows the selected title and tapers through four rows on each side", async ({
    page,
  }) => {
    const { column } = await wave(page)
    for (const key of ["scale", "shift"]) {
      for (const step of [1, 2, 3, 4]) {
        const message = `${key} ${step} rows out: ${JSON.stringify(column.slice(0, 12))}`
        expect(column[6 - step][key], message).toBeLessThan(column[7 - step][key])
        expect(column[6 + step][key], message).toBeLessThan(column[5 + step][key])
      }
    }
  })

  test("The selected title stays clearly dominant over its neighbors", async ({ page }) => {
    const { column } = await wave(page)
    expect(column[6].scale - column[5].scale).toBeGreaterThan(column[5].scale - column[4].scale)
  })

  test("The wave stays inside the selected column", async ({ page }) => {
    const { column, other } = await wave(page)
    expect(column[11].shift).toBe(0)
    expect(other.filter((row) => row.shift !== 0 || row.scale !== 1)).toEqual([])
  })

  test("Animated titles never overlap the second column", async ({ page }) => {
    const { secondColumnLeft } = await columns(page)
    const { column } = await wave(page)
    expect(Math.max(...column.map((row) => row.right))).toBeLessThan(secondColumnLeft)
  })

  test("Animation keeps every click target stable", async ({ page }) => {
    const { before, after } = await wave(page)
    expect(after).toEqual(before)
  })

  test("Arrow Down moves keyboard focus to the next component", async ({ page }) => {
    await focusFifth(page)
    await page.keyboard.press("ArrowDown")
    await expect(picker(page).nth(5)).toBeFocused()
    await expect(picker(page).nth(5)).toHaveAttribute("data-distance", "0")
  })

  test("Arrow Up moves keyboard focus to the previous component", async ({ page }) => {
    await focusFifth(page)
    await page.keyboard.press("ArrowDown")
    await expect(picker(page).nth(5)).toBeFocused()
    await page.keyboard.press("ArrowUp")
    await expect(picker(page).nth(4)).toBeFocused()
  })

  test("Arrow Right moves to the same row in the second column", async ({ page }) => {
    const across = picker(page).nth(4 + (await rowsOf(page)))
    await focusFifth(page)
    await page.keyboard.press("ArrowRight")
    await expect(across).toBeFocused()
    await expect(across).toHaveAttribute("data-distance", "0")
  })

  test("Arrow Left returns to the first column and Arrow Right stops at the last column", async ({
    page,
  }) => {
    const across = picker(page).nth(4 + (await rowsOf(page)))
    await focusFifth(page)
    await page.keyboard.press("ArrowRight")
    await expect(across).toBeFocused()
    await page.keyboard.press("ArrowRight")
    await expect(across).toBeFocused()
    await page.keyboard.press("ArrowLeft")
    await expect(picker(page).nth(4)).toBeFocused()
  })

  test("Arrow Right from a row the shorter column lacks lands on its last component", async ({
    page,
  }) => {
    const lastOfFirstColumn = picker(page).nth((await rowsOf(page)) - 1)
    await lastOfFirstColumn.focus()
    await expect(lastOfFirstColumn).toBeFocused()
    await page.keyboard.press("ArrowRight")
    await expect(picker(page).last()).toBeFocused()
  })

  test("End selects the last component and Arrow Down stays inside the list", async ({ page }) => {
    await focusFifth(page)
    await page.keyboard.press("End")
    await expect(picker(page).last()).toBeFocused()
    await page.keyboard.press("ArrowDown")
    await expect(picker(page).last()).toBeFocused()
  })

  test("Home selects the first component and Arrow Up stays inside the list", async ({ page }) => {
    await focusFifth(page)
    await page.keyboard.press("Home")
    await expect(picker(page).first()).toBeFocused()
    await page.keyboard.press("ArrowUp")
    await expect(picker(page).first()).toBeFocused()
  })

  test("Scrolling under a still pointer moves the selection with it", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 600 })
    const target = await picker(page).nth(3).boundingBox()
    const point = { x: target.x + 40, y: target.y + target.height / 2 }
    await page.mouse.move(point.x, point.y)
    await expect(picker(page).nth(3)).toHaveAttribute("data-distance", "0")
    const pointed = await picker(page).nth(3).getAttribute("href")
    await page.mouse.wheel(0, target.height * 3)
    await page.waitForFunction(() => scrollY > 0)
    // The row now under the pointer, once it is the selected one; null until then.
    const underPointer = () =>
      page.evaluate(({ x, y }) => {
        const link = document.elementFromPoint(x, y)?.closest(".component-picker__link")
        return link?.dataset.distance === "0" ? link.getAttribute("href") : null
      }, point)
    await expect.poll(underPointer).toMatch(/^\/components\//)
    expect(await underPointer(), "another row scrolled under the pointer").not.toBe(pointed)
  })

  for (const width of [1440, 768, 390, 320]) {
    // Selects a component with a long name the way a keyboard does, at this width.
    const enlarge = async (page) => {
      await page.setViewportSize({ width, height: 900 })
      const link = page.locator('.component-picker__link[href="/components/description_list"]')
      await link.focus()
      await page.keyboard.press("ArrowDown")
      await expect(link).not.toBeFocused()
      await page.keyboard.press("ArrowUp")
      await expect(link).toBeFocused()
      await selected(page, link)
    }

    test(`${width}px: the enlarged component fits without horizontal scrolling`, async ({
      page,
    }) => {
      await enlarge(page)
      const fit = await page.evaluate(() => {
        const active = document.querySelector('.component-picker__link:focus[data-distance="0"]')
        const title = active.querySelector(".component-picker__title").getBoundingClientRect()
        return {
          page: document.documentElement.scrollWidth,
          title: title.right,
          viewport: innerWidth,
        }
      })
      expect(fit.page, JSON.stringify(fit)).toBeLessThanOrEqual(fit.viewport)
      expect(fit.title, JSON.stringify(fit)).toBeLessThanOrEqual(fit.viewport)
    })

    test(`${width}px: the picker shows ${width >= 768 ? "two columns" : "one column"}`, async ({
      page,
    }) => {
      await enlarge(page)
      const count = await picker(page).evaluateAll(
        (nodes) => new Set(nodes.map((node) => node.offsetLeft)).size,
      )
      expect(count).toBe(width >= 768 ? 2 : 1)
    })
  }

  test("Reduced motion keeps the selected description visible without movement", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await focusFifth(page)
    await page.keyboard.press("ArrowDown")
    const link = picker(page).nth(5)
    await expect(link).toBeFocused()
    await selected(page, link)
    const reduced = await link.evaluate((node) => {
      const title = getComputedStyle(node.querySelector(".component-picker__title"))
      const description = getComputedStyle(node.querySelector(".component-picker__description"))
      return {
        transform: title.transform,
        duration: Number.parseFloat(title.transitionDuration),
        opacity: description.opacity,
      }
    })
    expect(reduced.transform).toBe("none")
    expect(reduced.duration).toBeLessThanOrEqual(0.001)
    expect(reduced.opacity).toBe("1")
  })

  test("Enter follows the selected component's native documentation link", async ({ page }) => {
    await focusFifth(page)
    await page.keyboard.press("ArrowDown")
    const link = picker(page).nth(5)
    await expect(link).toBeFocused()
    const href = await link.getAttribute("href")
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(new URL(href, page.url()).href)
  })
})

test.describe("component picker typeahead", () => {
  test("Typing a letter repeatedly cycles through the matching components", async ({ page }) => {
    await visit(page, "components")
    const links = page.locator(".component-picker__link")
    const matches = await links
      .locator(".component-picker__title")
      .evaluateAll((titles) =>
        titles
          .map((title) => title.textContent.trim())
          .filter((title) => title.toLowerCase().startsWith("t")),
      )
    expect(matches.length, JSON.stringify(matches)).toBeGreaterThan(1)
    const focusedTitle = () =>
      page.evaluate(
        () =>
          document.activeElement?.querySelector(".component-picker__title")?.textContent.trim() ??
          "",
      )
    await links.first().focus()
    await page.keyboard.press("t")
    await expect.poll(focusedTitle).toBe(matches[0])
    await page.keyboard.press("t")
    await expect.poll(focusedTitle).toBe(matches[1])
  })
})
