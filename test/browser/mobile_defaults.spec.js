import { fileURLToPath } from "node:url"
import { expect, test } from "@playwright/test"

const stylesheet = fileURLToPath(
  new URL("../dummy/app/assets/builds/tailwind.css", import.meta.url),
)

async function setThemeFixture(page, theme) {
  await page.setContent(`<!doctype html>
    <html lang="en" data-theme="${theme}"><body>
      <h2 class="lc-heading lc-heading--compact lc-heading--md-heading">Recent activity</h2>
      <button id="page-action" class="lc-button lc-button--secondary">Invite</button>
      <button id="page-icon" class="lc-icon-button lc-icon-button--secondary" aria-label="Search">⌕</button>
      <button id="page-toggle" class="lc-toggle">Select</button>
      <div class="lc-card">
        <button id="card-action" class="lc-button lc-button--secondary">Details</button>
        <button id="card-icon" class="lc-icon-button lc-icon-button--secondary" aria-label="More">⋯</button>
        <button id="card-toggle" class="lc-toggle">Select</button>
        <div class="lc-card lc-card--page">
          <button id="page-card-action" class="lc-button lc-button--secondary">More details</button>
        </div>
      </div>
    </body></html>`)
  await page.addStyleTag({ path: stylesheet })
}

for (const theme of ["light", "dark"]) {
  test(`${theme}: secondary actions and toggles share the fill of their surface`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await setThemeFixture(page, theme)
    const fill = (id) => page.locator(id).evaluate((node) => getComputedStyle(node).backgroundColor)
    const pageFill = await fill("#page-toggle")
    const cardFill = await fill("#card-toggle")

    expect(pageFill).not.toBe(cardFill)
    for (const id of ["#page-action", "#page-icon", "#page-card-action"]) {
      await expect(page.locator(id)).toHaveCSS("background-color", pageFill)
    }
    for (const id of ["#card-action", "#card-icon"]) {
      await expect(page.locator(id)).toHaveCSS("background-color", cardFill)
    }

    const contrasts = await page.locator("button").evaluateAll((buttons) => {
      const context = document.createElement("canvas").getContext("2d")
      function luminance(color) {
        context.clearRect(0, 0, 1, 1)
        context.fillStyle = color
        context.fillRect(0, 0, 1, 1)
        const channels = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map((value) => {
          const channel = value / 255
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
        })
        return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
      }
      return buttons.map((button) => {
        const { backgroundColor, color } = getComputedStyle(button)
        const ink = luminance(color)
        const background = luminance(backgroundColor)
        return {
          id: button.id,
          ratio: (Math.max(ink, background) + 0.05) / (Math.min(ink, background) + 0.05),
        }
      })
    })
    for (const { id, ratio } of contrasts) {
      expect(ratio, id).toBeGreaterThanOrEqual(4.5)
    }
  })
}

test("compact headings scale by size role while preserving heading semantics", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await setThemeFixture(page, "light")
  const title = page.getByRole("heading", { level: 2, name: "Recent activity" })
  await expect(title).toHaveCSS("font-size", "20px")
  await expect(title).toHaveCSS("line-height", "26px")
  await expect(title).toHaveCSS("font-weight", "700")

  await page.setViewportSize({ width: 768, height: 900 })
  await expect(title).toHaveCSS("font-size", "22px")
  await expect(title).toHaveCSS("line-height", "28px")
})

test("quiet focus on a returned control suppresses the surrounding surface outline", async ({
  page,
}) => {
  await setThemeFixture(page, "light")
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      "afterbegin",
      `
      <label id="return-surface"><input data-lc-focus-quiet> Notes</label>
      <style>@layer components.lc { #return-surface:focus-within { outline: 2px solid; } }</style>`,
    )
  })
  await page.keyboard.press("Tab")
  const input = page.getByRole("textbox", { name: "Notes" })
  const label = page.locator("#return-surface")
  await expect(input).toBeFocused()
  await expect(label).toHaveCSS("outline-style", "none")
  await input.evaluate((element) => element.removeAttribute("data-lc-focus-quiet"))
  await expect(label).toHaveCSS("outline-style", "solid")
})

test.describe("compact segmented controls on touch screens", () => {
  test.use({ hasTouch: true })

  test("each segment can be tapped right up to the seam", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await setThemeFixture(page, "dark")
    await page.evaluate(() => {
      document.body.insertAdjacentHTML(
        "beforeend",
        `
        <div class="lc-toggle-group lc-toggle-group--segmented" aria-label="View" style="margin-block: 24px">
          <button data-slot="toggle-group-item" data-icon-only aria-label="List">≡</button>
          <button data-slot="toggle-group-item" data-icon-only aria-label="Calendar">▦</button>
        </div>`,
      )
      document.querySelector("[aria-label=View]").addEventListener("click", (event) => {
        document.body.dataset.choice = event.target.closest("button")?.getAttribute("aria-label")
      })
    })
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true)
    const list = await page.getByRole("button", { name: "List" }).boundingBox()
    const calendar = await page.getByRole("button", { name: "Calendar" }).boundingBox()

    expect(list.width).toBeGreaterThanOrEqual(44)
    expect(calendar.width).toBeGreaterThanOrEqual(44)
    expect(calendar.x).toBeGreaterThanOrEqual(list.x + list.width)
    await page.touchscreen.tap(list.x + list.width - 1, list.y + list.height / 2)
    await expect(page.locator("body")).toHaveAttribute("data-choice", "List")
    await page.touchscreen.tap(calendar.x + 1, calendar.y + calendar.height / 2)
    await expect(page.locator("body")).toHaveAttribute("data-choice", "Calendar")
  })
})

test("grouped fields and sheet headers paint the corner shape of their frame", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.setContent(`<!doctype html>
    <html lang="en"><body>
      <dialog id="edit-sheet" class="lc-dialog lc-sheet" open data-lc-sheet-detents="large">
        <header data-slot="sheet-header"><h2 class="lc-heading" data-slot="dialog-title">Edit record</h2></header>
        <ul class="lc-list-group">
          <li hidden><div class="lc-list-row">Hidden row</div></li>
          <li><div id="field" class="lc-list-row lc-list-field">Name</div></li>
          <li><div id="row" class="lc-list-row"><button class="lc-list-item">Details</button></div></li>
        </ul>
        <ul class="lc-list-group lc-list-group--plain">
          <li><div id="plain" class="lc-list-row">Plain row</div></li>
        </ul>
      </dialog>
      <div style="--lc-sheet-bg: rgb(238, 239, 240)">
        <dialog class="lc-dialog lc-sheet" open>
          <div data-slot="dialog-content">
            <header data-slot="dialog-header">Invite people</header>
            <div data-slot="dialog-body">Invite options</div>
          </div>
        </dialog>
      </div>
    </body></html>`)
  await page.addStyleTag({ path: stylesheet })
  const shape = await page.evaluate(() => CSS.supports("corner-shape", "squircle"))
  const field = page.locator("#field")
  const row = page.locator("#row")
  const sheet = page.locator("#edit-sheet")
  const header = sheet.locator("[data-slot=sheet-header]")
  const dialog = page.getByRole("dialog").filter({ hasText: "Invite options" })
  const dialogHeader = dialog.locator("[data-slot=dialog-header]")

  for (const surface of [sheet, header, dialog, dialogHeader]) {
    await expect(surface).toHaveCSS("border-top-left-radius", shape ? "48px" : "36px")
  }
  for (const surface of [dialog, dialogHeader]) {
    await expect(surface).toHaveCSS("background-color", "rgb(238, 239, 240)")
  }
  const title = header.getByRole("heading", { name: "Edit record" })
  await expect(title).toHaveCSS("font-size", "20px")
  await expect(title).toHaveCSS("line-height", "26px")

  expect(
    await field.evaluate((node) => Number.parseFloat(getComputedStyle(node).borderTopLeftRadius)),
  ).toBeGreaterThan(0)
  for (const surface of [row, row.locator("button")]) {
    expect(
      await surface.evaluate((node) =>
        Number.parseFloat(getComputedStyle(node).borderBottomRightRadius),
      ),
    ).toBeGreaterThan(0)
  }
  if (shape) {
    const expected = await page.evaluate(() => {
      const probe = document.createElement("div")
      document.body.append(probe)
      const computed = (value) => {
        probe.style.setProperty("corner-shape", value)
        return getComputedStyle(probe).getPropertyValue("corner-shape")
      }
      return { squircle: computed("squircle"), round: computed("round") }
    })
    for (const surface of [
      field,
      row,
      row.locator("button"),
      sheet,
      header,
      dialog,
      dialogHeader,
    ]) {
      await expect(surface).toHaveCSS("corner-shape", expected.squircle)
    }
    await expect(page.locator("#plain")).toHaveCSS("corner-shape", expected.round)
  }
})
