import { expect, ready, test, visit } from "./support.js"

// List motion (helpers/list_motion): a list that opts in with data-lc-list-motion has rows that
// open, close and light as a Turbo morph adds, drops and saves them, and figures that roll.
// A morph is made here with Turbo.morphElements between the events Turbo dispatches around a refresh.
test.describe("list motion", () => {
  const list = (page) => page.locator("#example-0-list")
  const row = (page, name) => page.locator(`#example-0-${name}`)

  // Morphs the list into its markup after edit(next) has changed a copy of it.
  const morph = (page, edit) =>
    page.evaluate((source) => {
      const current = document.getElementById("example-0-list")
      // The server's page knows nothing of a row the browser is still closing.
      const next = current.cloneNode(true)
      for (const held of next.querySelectorAll("[data-lc-leaving]")) {
        for (const name of ["data-lc-leaving", "inert", "style"]) held.removeAttribute(name)
      }
      new Function("next", source)(next)
      document.dispatchEvent(new CustomEvent("turbo:before-render"))
      window.Turbo.morphElements(current, next)
      document.dispatchEvent(new CustomEvent("turbo:morph"))
      // Keep the intermediate state until the test has inspected it, even on a slow runner.
      for (const animation of current.getAnimations({ subtree: true })) animation.pause()
    }, edit)

  const finish = (page) =>
    list(page).evaluate((element) => {
      for (const animation of element.getAnimations({ subtree: true })) animation.finish()
    })

  const dropCoffee = 'next.querySelector("#example-0-coffee").remove()'
  const bringCoffee = "" // the original list is the new page
  const addTea = `
    const tea = next.querySelector("#example-0-lunch").cloneNode(true)
    tea.id = "example-0-tea"
    tea.dataset.lcMotion = "added"
    next.append(tea)`
  const saveTrain = (amount = "¥3,000") => `
    const train = next.querySelector("#example-0-train")
    train.dataset.lcMotion = "saved"
    const figure = train.querySelector("[data-lc-roll]")
    figure.removeAttribute("data-lc-rolling")
    figure.textContent = ${JSON.stringify(amount)}`

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 800 })
    await visit(page, "components/list_motion")
    await ready(page)
  })

  test("An added row opens to its measured height, not a guessed one", async ({ page }) => {
    const natural = await row(page, "lunch").evaluate((element) => element.offsetHeight)
    await morph(page, addTea)
    const tea = row(page, "tea")
    await expect(tea).toHaveCSS("--_lc-motion-height", `${natural}px`)
    await expect
      .poll(() => tea.evaluate((element) => element.getAnimations().length > 0))
      .toBe(true)
    await finish(page)
    await expect.poll(() => tea.evaluate((element) => element.offsetHeight)).toBe(natural)
  })

  test("A dropped row is held where it stood, closes, and is removed", async ({ page }) => {
    await morph(page, dropCoffee)
    const coffee = row(page, "coffee")
    await expect(coffee).toHaveAttribute("data-lc-leaving", "")
    expect(
      await list(page).evaluate((element) => [...element.children].map((child) => child.id)),
    ).toEqual(["example-0-coffee", "example-0-train", "example-0-lunch"])
    await finish(page)
    await expect(coffee).toHaveCount(0)
  })

  test("A row that comes back while it closes is kept", async ({ page }) => {
    await morph(page, dropCoffee)
    await expect(row(page, "coffee")).toHaveAttribute("data-lc-leaving", "")
    await morph(page, bringCoffee)
    await expect(row(page, "coffee")).not.toHaveAttribute("data-lc-leaving")
    await expect
      .poll(() => row(page, "coffee").evaluate((element) => element.getAnimations().length))
      .toBe(0)
    await expect(row(page, "coffee")).toHaveCount(1)
    await expect(row(page, "coffee")).not.toHaveAttribute("inert")
  })

  // The grid keeps the wider value's width until cleanup. Measure the text inside it.
  const textEdge = (figure, edge) =>
    figure.evaluate((element, side) => {
      const range = document.createRange()
      range.selectNodeContents(element.querySelector("[data-lc-roll-to]") ?? element)
      return range.getBoundingClientRect()[side]
    }, edge)

  const nearEnd = (figure) =>
    figure.evaluate((element) => {
      for (const animation of element.getAnimations({ subtree: true }))
        animation.currentTime = animation.effect.getTiming().duration * 0.9
    })

  const checkLanding = async (page, figure, value, edge = "right") => {
    await expect(figure.locator("[data-lc-roll-to]")).toHaveText(value)
    await nearEnd(figure)
    const incoming = await textEdge(figure, edge)
    await finish(page)
    await expect(figure).not.toHaveAttribute("data-lc-rolling")
    await expect(figure).toHaveText(value)
    await expect(figure.locator("*")).toHaveCount(0)
    expect(Math.abs(incoming - (await textEdge(figure, edge)))).toBeLessThanOrEqual(1)
  }

  test("A figure in a saved row rolls up when it grew, and settles", async ({ page }) => {
    await morph(page, saveTrain())
    const figure = row(page, "train").locator("[data-lc-roll]")
    await expect(figure).toHaveAttribute("data-lc-rolling", "up")
    await expect(figure.locator("[data-lc-roll-from]")).toHaveText("¥2640")
    await checkLanding(page, figure, "¥3,000")
  })

  for (const [interrupted, name] of [
    [false, "A decreasing amount keeps its units in place"],
    [true, "An interrupted roll keeps its units in place @LCUI-193-interrupted-roll"],
  ]) {
    test(name, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.evaluate(() => document.fonts.ready)
      const figure = row(page, "train").locator("[data-lc-roll]")
      await figure.evaluate(
        (element, amount) => {
          element.textContent = amount
        },
        interrupted ? "¥999" : "¥1,000",
      )
      if (interrupted) {
        await morph(page, saveTrain("¥1,000"))
        await expect(figure).toHaveAttribute("data-lc-rolling", "up")
        await nearEnd(figure)
      }
      await morph(page, saveTrain("¥980"))
      await expect(figure).toHaveAttribute("data-lc-rolling", "down")
      await expect(figure.locator("[data-lc-roll-from]")).toHaveText("¥1,000")
      const spoken = await figure.ariaSnapshot()
      expect(spoken).toContain("¥980")
      expect(spoken).not.toContain("¥1,000")
      await checkLanding(page, figure, "¥980")
    })
  }

  test("A count at the start of a row keeps its leading edge", async ({ page }) => {
    const count = row(page, "train").locator(":scope > :first-child")
    await count.evaluate((element) => {
      element.dataset.lcRoll = "always"
      element.textContent = "128 trips"
    })
    await morph(
      page,
      'next.querySelector("#example-0-train").firstElementChild.textContent = "5 trips"',
    )
    await expect(count).toHaveAttribute("data-lc-rolling", "down")
    await checkLanding(page, count, "5 trips", "left")
  })

  test("A figure outside a saved row stays still, unless it rolls always", async ({ page }) => {
    await morph(
      page,
      'next.querySelector("#example-0-train [data-lc-roll]").textContent = "¥3,000"',
    )
    await expect(row(page, "train").locator("[data-lc-roll]")).not.toHaveAttribute(
      "data-lc-rolling",
    )
    await page.evaluate(() => {
      document.querySelector("#example-0-train [data-lc-roll]").dataset.lcRoll = "always"
    })
    await morph(page, 'next.querySelector("#example-0-train [data-lc-roll]").textContent = "¥100"')
    await expect(row(page, "train").locator("[data-lc-roll]")).toHaveAttribute(
      "data-lc-rolling",
      "down",
    )
  })

  test("Turbo's cache never holds a mark", async ({ page }) => {
    await morph(page, `${addTea}\n${dropCoffee}`)
    await page.evaluate(() => document.dispatchEvent(new CustomEvent("turbo:before-cache")))
    await expect(page.locator("[data-lc-motion], [data-lc-leaving]")).toHaveCount(0)
  })

  test.describe("with reduced motion", () => {
    test.use({ reducedMotion: "reduce" })

    test("a dropped row goes at once, and an added row doesn't open", async ({ page }) => {
      await morph(page, `${dropCoffee}\n${addTea}`)
      await expect(row(page, "coffee")).toHaveCount(0)
      const names = await row(page, "tea").evaluate((element) =>
        element.getAnimations().map((animation) => animation.animationName),
      )
      expect(names).not.toContain("lc-motion-open")
      expect(
        await row(page, "tea").evaluate(
          (element) => getComputedStyle(element.firstElementChild).translate,
        ),
      ).toBe("none")
    })

    test("a figure doesn't roll", async ({ page }) => {
      const figure = row(page, "train").locator("[data-lc-roll]")
      await morph(page, saveTrain("¥980"))
      await expect(figure).not.toHaveAttribute("data-lc-rolling")
      await expect(figure).toHaveText("¥980")
      await expect(figure.locator("*")).toHaveCount(0)
    })
  })
})
