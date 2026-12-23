import { expect, test, visit } from "./support.js"

test.describe("field placeholders on surfaces", () => {
  test("Input placeholders retain readable contrast", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/copy_button")
    // The lowest contrast between a field's placeholder and its fill, in each theme and stacking, on
    // each surface.
    const lowest = await page.evaluate(() => {
      const root = document.documentElement
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = 1
      const ctx = canvas.getContext("2d")
      const color = (css, backdrop, opacity = 1) => {
        ctx.clearRect(0, 0, 1, 1)
        ctx.globalAlpha = 1
        if (backdrop) {
          ctx.fillStyle = backdrop
          ctx.fillRect(0, 0, 1, 1)
        }
        ctx.globalAlpha = opacity
        ctx.fillStyle = css
        ctx.fillRect(0, 0, 1, 1)
        ctx.globalAlpha = 1
        return [...ctx.getImageData(0, 0, 1, 1).data]
      }
      const luminance = (rgb) =>
        rgb
          .slice(0, 3)
          .map((n) => n / 255)
          .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
          .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0)
      const contrast = (a, b) => {
        const x = [luminance(a), luminance(b)].sort((a, b) => a - b)
        return (x[1] + 0.05) / (x[0] + 0.05)
      }
      const found = { ratio: Number.POSITIVE_INFINITY, where: "no field measured" }
      root.removeAttribute("data-palette")
      for (const theme of ["light", "dark"]) {
        const [scheme, stacking] = theme.split(" ")
        root.dataset.theme = scheme
        if (stacking) root.dataset.surface = stacking
        else root.removeAttribute("data-surface")
        for (const surface of ["--background", "--muted", "--accent"]) {
          for (const stage of document.querySelectorAll("[data-example-preview]")) {
            stage.style.backgroundColor = `var(${surface})`
            for (const animation of stage.getAnimations()) animation.finish()
            const backdrop = getComputedStyle(stage).backgroundColor
            for (const input of stage.querySelectorAll("input")) {
              for (const animation of input.getAnimations()) animation.finish()
              const css = getComputedStyle(input)
              // A dialog paints its own surface over the preview.
              const dialog = input.closest("dialog")
              const behind = dialog ? getComputedStyle(dialog).backgroundColor : backdrop
              const fill = color(css.backgroundColor, behind, Number(css.opacity))
              const ratio = contrast(color(getComputedStyle(input, "::placeholder").color), fill)
              if (ratio < found.ratio)
                Object.assign(found, { ratio, where: `${theme} ${dialog ? "dialog" : surface}` })
            }
          }
        }
      }
      return found
    })
    expect(lowest.ratio, lowest.where).toBeGreaterThanOrEqual(4.5)
  })
})

test.describe("a field in a card", () => {
  const field = (page) =>
    page.evaluate(() => {
      document.documentElement.style.setProperty("--input", "rgb(4, 5, 6)")
      document.documentElement.style.setProperty("--background", "rgb(7, 8, 9)")
      const inCard = document.querySelector(".lc-card input")
      inCard.style.transition = "none"
      const style = getComputedStyle(inCard)
      return { fill: style.backgroundColor, edge: style.borderTopColor }
    })

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/card")
  })

  test("fields in cards take the fill of the tiles beside them, the page's colour", async ({
    page,
  }) => {
    expect((await field(page)).fill).toBe("rgb(7, 8, 9)")
  })

  test("a field rests without an edge and shows --input on hover", async ({ page }) => {
    expect((await field(page)).edge).toBe("rgba(0, 0, 0, 0)")
    await page.locator(".lc-card input").first().hover()
    expect((await field(page)).edge).toBe("rgb(4, 5, 6)")
  })
})

test("A one-time code is centred in even digits", async ({ page }) => {
  await visit(page, "components/input")
  const input = page.locator("input[autocomplete=one-time-code]")
  await expect(input).toHaveCSS("text-align", "center")
  await expect(input).toHaveCSS("font-variant-numeric", "tabular-nums")
})

test("char_count writes the count out of maxlength as the text changes, and describes the field @LCUI-129-count", async ({
  page,
}) => {
  await visit(page, "components/input")
  const field = page.locator("#example-6")
  const count = field.locator("output")
  await expect(count).toHaveText("0 / 40")
  const input = field.getByLabel("Title")
  await expect(input).toHaveAttribute("aria-describedby", /-count$/)
  await input.fill("Tea and books")
  await expect(count).toHaveText("13 / 40")
  await input.evaluate((field) => {
    const form = document.createElement("form")
    form.id = "title-form"
    document.body.append(form)
    field.setAttribute("form", form.id)
    form.reset()
  })
  await expect(input).toHaveValue("")
  await expect(count).toHaveText("0 / 40")

  await visit(page, "components/textarea")
  const bio = page.locator("#example-1")
  await expect(bio.locator("output")).toHaveText("27 / 120")
  await bio.getByLabel("Bio").fill("Hello")
  await expect(bio.locator("output")).toHaveText("5 / 120")
})

test("--lc-field-edge gives fields a resting edge and --lc-field-font-size sets their text apart from their height", async ({
  page,
}) => {
  await visit(page, "components/input")
  const small = page.locator("#example-7 input")
  const plain = page.locator("#example-0 input").first()
  await expect(small).not.toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)")
  await expect(plain).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)")
  await expect(small).toHaveCSS("font-size", "18px")
  await expect(plain).toHaveCSS("font-size", "16px")
  // The larger text leaves the small control's height alone.
  expect((await small.boundingBox()).height).toBe(32)
  await expect(page.locator("#example-7 textarea")).toHaveCSS("font-size", "18px")
})

// The element arrives after the page, as a stream or a visit would bring it; the feature loads with it.
const arrive = async (page, mark) => {
  await page.evaluate((value) => {
    const input = document.createElement("input")
    input.id = "late"
    input.setAttribute("data-lc-autofocus", value)
    document.body.append(input)
  }, mark)
  await page.evaluate(() => import("lostcoords/ui").then((ui) => ui.started()))
}

test.describe("focus on load without the autofocus attribute", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/input")
  })

  test("an element marked data-lc-autofocus takes focus as it arrives", async ({ page }) => {
    await arrive(page, "")
    await expect(page.locator("#late")).toBeFocused()
  })

  test('"initial" waits for a page the browser loaded, not a Turbo visit', async ({ page }) => {
    await page.evaluate(() =>
      document.dispatchEvent(
        new CustomEvent("turbo:visit", { bubbles: true, detail: { action: "advance" } }),
      ),
    )
    await arrive(page, "initial")
    await expect(page.locator("#late")).not.toBeFocused()
  })

  test("a field the person already focused keeps it", async ({ page }) => {
    await page.locator("#example-0 input").first().focus()
    await arrive(page, "")
    await expect(page.locator("#late")).not.toBeFocused()
  })
})

test.describe("focus on load on a phone", () => {
  test.use({ hasTouch: true, isMobile: true })

  test("never opens the keyboard: a coarse pointer takes no focus", async ({ page }) => {
    await visit(page, "components/input")
    await arrive(page, "")
    await expect(page.locator("#late")).not.toBeFocused()
  })
})
