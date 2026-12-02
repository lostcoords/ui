import { expect, settled, test, visit } from "./support.js"

// The layout at the sizes the component specs don't use: a phone on its side, a tablet, and a
// 1280px desktop zoomed to 200% (WCAG 1.4.4), which is 640 by 400 and so the wide layout at its
// narrowest and shortest; then the same pages with WCAG 1.4.12's text spacing on a
// phone. Cheap checks only, in Chromium: nothing scrolls sideways, no button is cut off or lies on
// another, and an open surface's close button and primary action can be reached. No screenshots:
// bin/visual-diff and the release screenshots look at the pixels.
test.skip(({ browserName }) => browserName !== "chromium", "the layout is checked in Chromium")

const opener = (selector) => async (page) => {
  const trigger = page.locator(selector).first()
  await trigger.scrollIntoViewIfNeeded()
  await trigger.click()
}

// Each page, and how to open its surface: the dialog, sheet or picker its checks look inside.
const PAGES = {
  shell: { path: "blocks/mobile_navigation/preview" },
  dialog: {
    path: "components/dialog",
    open: opener('#example-2 [data-example-preview] button[data-action="lc-dialog#open"]'),
    surface: "#example-2 [data-example-preview] dialog",
  },
  sheet: {
    path: "components/dialog",
    open: opener(
      "[data-controller~='lc-dialog']:has(dialog[data-lc-sheet-detents-value='medium large']) > button",
    ),
    surface: "dialog[data-lc-sheet-detents-value='medium large']",
  },
  picker: {
    path: "components/emoji",
    open: opener("[data-slot=emoji-picker-trigger]"),
    surface: "dialog.lc-picker-panel[open]",
    // The catalog loads once it opens; its spinner runs until then.
    ready: "dialog.lc-picker-panel[open] [data-picker-catalog] button",
  },
  form: { path: "components/field" },
}

const SIZES = {
  "a phone on its side": { viewport: { width: 568, height: 320 } },
  "a tablet": { viewport: { width: 768, height: 1024 } },
  "a desktop zoomed to 200%": { viewport: { width: 640, height: 400 } },
}

// WCAG 1.4.12: the spacing a reader may set, which the layout must take without losing anything.
const TEXT_SPACING = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
p { margin-block-end: 2em !important; }`

const load = async (page, { path, open, surface, ready }, css) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await visit(page, path)
  if (css) await page.addStyleTag({ content: css })
  if (open) {
    await open(page)
    await expect(page.locator(surface).first()).toBeVisible()
  }
  if (ready) await expect(page.locator(ready).first()).toBeVisible()
  else await settled(page)
}

// What is wrong with the page, as a list of sentences; empty when nothing is.
const problems = (page, surface) =>
  page.evaluate((surface) => {
    const found = []
    const root =
      (surface && document.querySelector(surface)) ||
      document.querySelector("main") ||
      document.body
    const shown = (element) =>
      element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
      element.getClientRects().length > 0
    const name = (element) =>
      `${element.tagName.toLowerCase()} "${(element.getAttribute("aria-label") || element.textContent).trim().slice(0, 30)}"`
    // A control inside a sideways scroller may sit outside the screen until it is scrolled to.
    const scrolled = (element) => {
      for (
        let box = element.parentElement;
        box && box !== root.parentElement;
        box = box.parentElement
      ) {
        if (/auto|scroll/.test(getComputedStyle(box).overflowX)) return true
      }
      return false
    }

    const width = document.documentElement.clientWidth
    if (document.documentElement.scrollWidth > width + 1)
      found.push(
        `the page scrolls sideways: ${document.documentElement.scrollWidth}px in ${width}px`,
      )

    const buttons = [
      ...root.querySelectorAll(".lc-button, .lc-icon-button, .lc-select-trigger, .lc-toggle"),
    ]
      .filter(shown)
      .filter((button) => !scrolled(button))
    for (const button of buttons) {
      const box = button.getBoundingClientRect()
      if (box.left < -1 || box.right > width + 1)
        found.push(`${name(button)} is cut off by the screen`)
      if (button.tagName !== "INPUT" && button.scrollWidth > button.clientWidth + 1)
        found.push(`${name(button)} cuts off its label`)
    }
    for (const [index, a] of buttons.entries()) {
      for (const b of buttons.slice(index + 1)) {
        if (a.contains(b) || b.contains(a)) continue
        const one = a.getBoundingClientRect()
        const two = b.getBoundingClientRect()
        const across = Math.min(one.right, two.right) - Math.max(one.left, two.left)
        const down = Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top)
        if (across > 1 && down > 1) found.push(`${name(a)} lies on ${name(b)}`)
      }
    }

    // A surface's close button and its primary action can be reached: scrolled to, each is what a
    // tap at its centre lands on.
    if (surface) {
      const keys = [
        root.querySelector("[data-slot=dialog-dismiss], .lc-sheet-close"),
        root.querySelector(".lc-button--primary, [type=submit]"),
      ].filter((key) => key && shown(key))
      for (const key of keys) {
        key.scrollIntoView({ block: "nearest", inline: "nearest" })
        const box = key.getBoundingClientRect()
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
        if (!hit || !(key === hit || key.contains(hit))) found.push(`${name(key)} can't be reached`)
      }
    }
    return found
  }, surface)

for (const [size, { viewport }] of Object.entries(SIZES)) {
  test.describe(size, () => {
    test.use({ viewport })

    for (const [name, setup] of Object.entries(PAGES)) {
      test(`the ${name} lays out`, async ({ page }) => {
        await load(page, setup)
        expect(await problems(page, setup.surface)).toEqual([])
      })
    }
  })
}

test.describe("text spacing on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  for (const [name, setup] of Object.entries(PAGES)) {
    test(`the ${name} takes wider text spacing`, async ({ page }) => {
      await load(page, setup, TEXT_SPACING)
      expect(await problems(page, setup.surface)).toEqual([])
    })
  }
})
