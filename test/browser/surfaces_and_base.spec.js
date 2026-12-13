import { expect, test, visit } from "./support.js"

// Base rules every app wants, and parts that keep their own ink whatever the host sets.
test.describe("base and small parts", () => {
  test.beforeEach(async ({ page }) => {
    await visit(page, "components/foundations")
  })

  test("Controls take no double-tap delay and no tap highlight", async ({ page }) => {
    const style = await page.evaluate(() => {
      const button = document.createElement("button")
      document.body.append(button)
      const computed = getComputedStyle(button)
      // Firefox has no tap highlight to turn off.
      const highlight = CSS.supports("-webkit-tap-highlight-color", "transparent")
        ? computed.webkitTapHighlightColor
        : "rgba(0, 0, 0, 0)"
      return [computed.touchAction, highlight]
    })
    expect(style).toEqual(["manipulation", "rgba(0, 0, 0, 0)"])
  })

  test("Japanese text breaks strictly, and tracking-tight is none", async ({ page }) => {
    const result = await page.evaluate(() => {
      const passage = Object.assign(document.createElement("div"), { lang: "ja" })
      passage.innerHTML = "<p>テキスト</p><h2>見出し</h2>"
      document.body.append(passage)
      const probe = document.createElement("span")
      probe.style.letterSpacing = "var(--tracking-tight)"
      passage.append(probe)
      return {
        paragraph: getComputedStyle(passage.querySelector("p")).lineBreak,
        // Where text-wrap-style is missing (Firefox) the rule is an enhancement that drops out.
        pretty: CSS.supports("text-wrap-style", "pretty")
          ? getComputedStyle(passage.querySelector("p")).textWrapStyle
          : "pretty",
        tracking: getComputedStyle(probe).letterSpacing,
      }
    })
    expect(result).toEqual({ paragraph: "strict", pretty: "pretty", tracking: "normal" })
  })

  test("An alert's text keeps the alert's ink when the host colours every paragraph", async ({
    page,
  }) => {
    const [title, alert] = await page.evaluate(() => {
      const style = Object.assign(document.createElement("style"), {
        textContent: "@layer base { p { color: rgb(1, 2, 3) } }",
      })
      document.head.append(style)
      const alert = Object.assign(document.createElement("div"), { className: "lc-alert" })
      alert.innerHTML = '<div data-slot="alert-body"><p data-slot="alert-title">Saved</p></div>'
      document.body.append(alert)
      return [getComputedStyle(alert.querySelector("p")).color, getComputedStyle(alert).color]
    })
    expect(title).toBe(alert)
  })

  test("A colour avatar's ink is white in both themes", async ({ page }) => {
    for (const theme of ["light", "dark"]) {
      const ink = await page.evaluate((theme) => {
        document.documentElement.dataset.theme = theme
        const avatar = Object.assign(document.createElement("span"), {
          className: "lc-avatar lc-avatar--color",
          textContent: "AL",
        })
        document.body.append(avatar)
        return getComputedStyle(avatar).color
      }, theme)
      expect(ink).toBe("rgb(255, 255, 255)")
    }
  })

  // A host whose muted fill is its page's (shirabe: both #f2f2f7) has a modal in that same fill.
  test("A skeleton shows in a dialog whose fill is the muted one, in both themes", async ({
    page,
  }) => {
    for (const theme of ["light", "dark"]) {
      await page.evaluate((theme) => {
        document.documentElement.dataset.theme = theme
        document.querySelector("dialog#skeleton-probe")?.remove()
        const dialog = Object.assign(document.createElement("dialog"), {
          id: "skeleton-probe",
          className: "lc-dialog lc-sheet",
        })
        dialog.style.setProperty("--muted", "var(--background)")
        // Clear of the dialog's rounded corners, so only its fill is behind the skeleton.
        dialog.innerHTML =
          '<div style="padding: 2rem"><span class="lc-skeleton" style="inline-size: 10rem"></span></div>'
        document.body.append(dialog)
        dialog.showModal()
      }, theme)
      const skeleton = page.locator("#skeleton-probe .lc-skeleton")
      await expect(skeleton).toBeVisible()
      // The dialog has slid into place (the skeleton's pulse never ends).
      await page.waitForFunction(() =>
        document
          .querySelector("#skeleton-probe")
          .getAnimations()
          .every((animation) => animation.playState === "finished"),
      )
      const clip = await skeleton.boundingBox()
      const drawn = await page.screenshot({ clip, animations: "disabled" })
      await skeleton.evaluate((element) => {
        element.style.visibility = "hidden"
      })
      const bare = await page.screenshot({ clip, animations: "disabled" })
      expect(drawn.equals(bare), `${theme}: the skeleton paints its dialog's fill`).toBe(false)
    }
  })

  test("A file drop in a submitting form is dimmed and takes no files", async ({ page }) => {
    const style = await page.evaluate(() => {
      const form = document.createElement("form")
      form.setAttribute("aria-busy", "true")
      form.innerHTML = '<label class="lc-file-drop"><input type="file"></label>'
      document.body.append(form)
      const computed = getComputedStyle(form.firstElementChild)
      return [computed.opacity, computed.pointerEvents]
    })
    expect(style).toEqual(["0.6", "none"])
  })
})

test.describe("picker options", () => {
  test("An option hovers in its panel's own colour, is filled while selected, and an emoji tab is square", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/emoji")
    await page.getByRole("button", { name: "Choose a currency" }).click()
    const euro = page.getByRole("option", { name: /Euro/ })
    const yen = page.getByRole("option", { name: /Japanese yen/ })
    await yen.hover()
    const [hover, selected, panel] = await Promise.all([
      yen.evaluate((element) => getComputedStyle(element).backgroundColor),
      euro.evaluate((element) => getComputedStyle(element).backgroundColor),
      yen.evaluate((element) => {
        const probe = document.createElement("span")
        // The picker is glass, whose rows hover in a tint of the panel (glass.css), not the accent.
        probe.style.backgroundColor = "var(--lc-row-hover-bg)"
        element.parentElement.append(probe)
        return getComputedStyle(probe).backgroundColor
      }),
    ])
    expect(hover).toBe(panel)
    expect(selected).not.toBe("rgba(0, 0, 0, 0)")
    expect(selected).not.toBe(panel)
    const tab = page.getByRole("link", { name: "Asia" })
    const box = await tab.boundingBox()
    expect(Math.abs(box.width - box.height)).toBeLessThan(1)
  })
})
