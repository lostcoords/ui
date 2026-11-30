import { COMPONENT_PAGES, expect, tab, test, visit } from "./support.js"

test.describe("tab walk", () => {
  test.use({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" })

  // Pages that fail today, each with the finding that owns the fix. A key is a page, or a page
  // and an engine ("components/list_group@webkit"). Delete the line when the finding is fixed.
  const KNOWN = {
    "components/list_group@webkit":
      "QUALITY-4: in WebKit a focused date field in a list field draws no ring on its row",
  }

  // Tab on the last control hands focus to the browser's own UI, and that is how the walk sees
  // its end. Playwright's Firefox has no such UI: focus stays on the last control, which looks
  // the same as a trap. quality.md scopes the walk to Chromium and WebKit for this reason.
  test.skip(
    ({ browserName }) => browserName === "firefox",
    "Firefox under Playwright keeps focus on the last control, so the end of the walk cannot be seen",
  )

  // Starts the record of the walk in the page and returns every element Tab should stop on:
  // visible, enabled and in the tab order. A radio group counts once (its checked radio, or its
  // first), as the browser gives it one stop.
  //
  // The page keeps the record itself, from focus events and from the end of each Tab press, so
  // the test can send presses in batches: a page takes about 150, most of them through the docs
  // navigation, and each is slow under Playwright's trace. A stop notes whether a focus
  // indicator is drawn for it: an outline or a ring on the element, on the label that stands
  // for a hidden input, on an ancestor within three levels, or on the next sibling. A native
  // date field moves focus between its parts (month, day, year) without leaving the field, so
  // it is one stop however many presses it takes. Focus has left the page when an element
  // loses focus to nothing, or a press ends with nothing focused.
  const start = (page) =>
    page.evaluate(() => {
      const walk = (window.__walk = { stops: [], left: false, count: 0 })
      const number = (element) => (element.dataset.walk ||= String(++walk.count))
      const what = (element) => {
        const name = (
          element.getAttribute("aria-label") ||
          element.textContent ||
          element.name ||
          ""
        )
          .trim()
          .replace(/\s+/g, " ")
          .slice(0, 40)
        return `${element.tagName.toLowerCase()} "${name}" in ${element.closest("section[id]")?.id ?? "the page chrome"}`
      }
      const drawn = (element) => {
        const style = getComputedStyle(element)
        return (
          (style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) > 0) ||
          (style.boxShadow !== "none" &&
            /\b[1-9]\d*px\b.*\b0px\b|0px 0px 0px [1-9]/.test(style.boxShadow))
        )
      }
      const ring = (element) => {
        const hidden = element.matches(
          "input.sr-only, input[class*='sr-only'], input[class*='opacity-0'], input[class*='absolute']",
        )
        const around = [element]
        if (hidden) around.push(element.closest("label") || element.parentElement)
        let ancestor = element.parentElement
        for (let level = 0; level < 3 && ancestor; level++, ancestor = ancestor.parentElement)
          around.push(ancestor)
        if (element.nextElementSibling) around.push(element.nextElementSibling)
        return around.filter(Boolean).some(drawn)
      }
      const record = (element) => {
        if (walk.left || element.dataset.walk === walk.stops.at(-1)?.id) return
        let ringed = ring(element)
        if (!ringed) {
          // A ring that fades in is still a ring: judge it once its transition has ended.
          for (const animation of document.getAnimations()) {
            try {
              animation.finish()
            } catch {}
          }
          ringed = ring(element)
        }
        walk.stops.push({ id: number(element), what: what(element), ring: ringed })
      }
      const outside = () =>
        !document.activeElement ||
        document.activeElement === document.body ||
        document.activeElement === document.documentElement
      document.addEventListener("focusin", (event) => record(event.target), true)
      document.addEventListener(
        "focusout",
        (event) => {
          if (!event.relatedTarget) walk.left = true
        },
        true,
      )
      // WebKit raises no focusin for a date field, whose focus goes to a part inside it, so the
      // end of each Tab press is read too.
      window.addEventListener(
        "keyup",
        (event) => {
          if (event.key !== "Tab") return
          if (outside()) walk.left = walk.stops.length > 0
          else record(document.activeElement)
        },
        true,
      )

      const selector =
        'a[href], button, input:not([type=hidden]), select, textarea, summary, [tabindex], [contenteditable=""], [contenteditable=true], iframe, audio[controls], video[controls]'
      const groups = new Set()
      return [...document.querySelectorAll(selector)]
        .filter((element) => {
          if (
            element.disabled ||
            element.closest("[inert]") ||
            element.closest("fieldset:disabled")
          )
            return false
          if (!element.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true }))
            return false
          if (element.closest("dialog:not([open])")) return false
          if (element.closest("[popover]:not(:popover-open)")) return false
          const tabindex = element.getAttribute("tabindex")
          if (tabindex !== null && Number(tabindex) < 0) return false
          if (element.tagName === "SUMMARY") {
            if (element !== element.parentElement.querySelector(":scope > summary")) return false
            if (element.parentElement.parentElement.closest("details:not([open])")) return false
          } else if (element.closest("details:not([open])")) return false
          if (element.type === "radio" && element.name) {
            const group = `${element.form?.id || ""}/${element.name}`
            if (groups.has(group)) return false
            const checked = [
              ...document.querySelectorAll(`input[type=radio][name="${CSS.escape(element.name)}"]`),
            ].find((radio) => radio.form === element.form && radio.checked)
            if (checked && checked !== element) return false
            groups.add(group)
          }
          return true
        })
        .map((element) => ({ id: number(element), what: what(element) }))
    })

  for (const path of COMPONENT_PAGES) {
    test(`${path}: every control is reached by Tab, shows a ring, and focus leaves the page at the end`, async ({
      page,
      browserName,
    }) => {
      const known = KNOWN[path] ?? KNOWN[`${path}@${browserName}`]
      test.fixme(Boolean(known), known)
      await page.addInitScript(() => localStorage.setItem("lostcoords-ui:theme", "light"))
      await visit(page, path)
      const controls = await start(page)
      // Three presses for each control covers every native field with parts; a walk that needs
      // more is going round. Presses go out in batches and the page answers once for each batch.
      const batch = 12
      let walk = { stops: [], left: false }
      for (let presses = 0; presses < controls.length * 3 + batch && !walk.left; presses += batch) {
        for (let press = 0; press < batch; press++) await tab(page)
        walk = await page.evaluate(() => window.__walk)
        if (new Set(walk.stops.map((stop) => stop.id)).size < walk.stops.length) break
      }
      const visits = new Map()
      const result = { unreached: [], noRing: [], trap: null, focusLeftThePage: walk.left }
      for (const stop of walk.stops) {
        if (visits.has(stop.id)) {
          result.trap = `Tab comes back to ${stop.what} after ${visits.size} stops`
          break
        }
        visits.set(stop.id, stop)
        if (!stop.ring) result.noRing.push(stop.what)
      }
      if (!walk.left && !result.trap)
        result.trap = `Tab never leaves ${walk.stops.at(-1)?.what ?? "the top of the page"}`
      result.unreached = controls
        .filter((control) => !visits.has(control.id))
        .map((control) => control.what)
      expect(visits.size, "the walk makes at least one stop").toBeGreaterThan(0)
      expect(result).toEqual({ unreached: [], noRing: [], trap: null, focusLeftThePage: true })
    })
  }
})
