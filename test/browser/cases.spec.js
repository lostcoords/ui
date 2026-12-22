// The interactions of spec/cases/*.yml, run on a page for each case under both hosts: the Turbo site in the three
// engines, the htmx site in the htmx project (the `host` and `site` options of playwright.config.js). The behaviour
// is written once, in the case file; this file is its only runner. The case files' grammar is documented in
// lib/lostcoords/ui/cases.rb.
import { existsSync, readFileSync } from "node:fs"
import { test as base, expect } from "@playwright/test"
import { checkImeKey } from "./ime.js"
import { tab } from "./tab.js"

const test = base.extend({
  host: ["turbo", { option: true }],
  site: ["", { option: true }],
})

// build.mjs writes the interactions of the cases, with the page each runs on, beside the sites.
const listing = new URL("../dummy/tmp/htmx-site/cases/interactions.json", import.meta.url)
const interactions = existsSync(listing) ? JSON.parse(readFileSync(listing, "utf8")) : []

if (interactions.length === 0)
  test("the case pages are built (bin/browser-test builds them)", () => {
    throw new Error(
      "test/dummy/tmp/htmx-site/cases/interactions.json is missing or empty: run bin/browser-test",
    )
  })

// Every [data-controller] on the page has its controller connected, and every kit helper whose markup the page has
// has started: a page is ready when Stimulus and the entry say so, not when it has loaded.
async function ready(page) {
  await page.waitForFunction(() => {
    const application = window.Stimulus
    if (!application) return false
    return [...document.querySelectorAll("[data-controller]")].every((element) =>
      element.dataset.controller
        .split(/\s+/)
        .filter(Boolean)
        .every((name) => application.getControllerForElementAndIdentifier(element, name)),
    )
  })
  await page.evaluate(() => import("lostcoords/ui").then((ui) => ui.started()))
}

// A locator, as the case file spells it: a role and its name (or a text, a label or a selector, which alone or beside
// those narrows them), inside another locator, and the nth of what matches.
function locate(page, spec) {
  const scope = spec.within ? locate(page, spec.within) : page
  const exact = spec.exact ?? true
  let found
  if (spec.role) {
    const options = { name: spec.name, exact }
    for (const state of ["checked", "expanded", "pressed", "selected", "disabled", "level"])
      if (spec[state] !== undefined) options[state] = spec[state]
    found = scope.getByRole(spec.role, options)
  } else if (spec.text !== undefined) found = scope.getByText(spec.text, { exact })
  else if (spec.label !== undefined) found = scope.getByLabel(spec.label, { exact })
  else if (spec.selector)
    return spec.nth === undefined
      ? scope.locator(spec.selector)
      : scope.locator(spec.selector).nth(spec.nth)
  else throw new Error(`a locator needs a role, text, label or selector: ${JSON.stringify(spec)}`)
  // A selector beside a role, text or label narrows it to the elements that are also that (an input, of the comboboxes).
  if (spec.selector) found = found.and(scope.locator(spec.selector))
  return spec.nth === undefined ? found : found.nth(spec.nth)
}

// What the page's events a case names recorded, so an `event:` step can ask for them.
const record = (page, names) =>
  page.evaluate((names) => {
    window.lcEvents = []
    for (const name of names)
      document.addEventListener(name, (event) => {
        let detail = null
        try {
          detail = JSON.parse(JSON.stringify(event.detail ?? null))
        } catch {}
        window.lcEvents.push({ name, detail })
      })
  }, names)

const includes = (actual, wanted) =>
  Object.entries(wanted).every(([key, value]) =>
    value && typeof value === "object"
      ? includes(actual?.[key] ?? {}, value)
      : actual?.[key] === value,
  )

async function check(page, step) {
  const { on, ...wanted } = step
  const target = locate(page, on)
  for (const [kind, value] of Object.entries(wanted)) {
    switch (kind) {
      case "visible":
        await (value ? expect(target).toBeVisible() : expect(target).toBeHidden())
        break
      case "focused":
        await (value ? expect(target).toBeFocused() : expect(target).not.toBeFocused())
        break
      case "text":
        await expect(target).toHaveText(value)
        break
      case "contains":
        await expect(target).toContainText(value)
        break
      case "value":
        await expect(target).toHaveValue(value)
        break
      case "checked":
        await (value ? expect(target).toBeChecked() : expect(target).not.toBeChecked())
        break
      case "count":
        await expect(target).toHaveCount(value)
        break
      case "open":
        await expect(target).toHaveJSProperty("open", value)
        break
      case "attribute":
        for (const [name, attribute] of Object.entries(value))
          await (attribute === null
            ? expect(target).not.toHaveAttribute(name, /.*/)
            : expect(target).toHaveAttribute(name, attribute))
        break
      case "class":
        await expect(target).toHaveClass(new RegExp(`(^|\\s)${value}(\\s|$)`))
        break
      default:
        throw new Error(`unknown expectation ${kind}`)
    }
  }
}

async function run(page, step) {
  const [verb] = Object.keys(step)
  const argument = step[verb]
  switch (verb) {
    case "focus":
      return locate(page, argument).focus()
    case "click":
      return locate(page, argument).click()
    case "hover":
      return locate(page, argument).hover()
    case "press": {
      const key = typeof argument === "string" ? argument : argument.key
      if (argument.on) await locate(page, argument.on).focus()
      await checkImeKey(page, key)
      if (key === "Tab" || key === "Shift+Tab") return tab(page, { shift: key === "Shift+Tab" })
      return page.keyboard.press(key)
    }
    case "fill":
      return locate(page, argument.on).fill(argument.value)
    case "expect":
      return check(page, argument)
    case "absent":
      return expect(locate(page, argument)).toHaveCount(0)
    case "event":
      return expect
        .poll(async () => {
          const seen = await page.evaluate(
            (name) =>
              window.lcEvents.filter((event) => event.name === name).map((event) => event.detail),
            argument.name,
          )
          return seen.some((detail) => !argument.detail || includes(detail ?? {}, argument.detail))
        })
        .toBe(true)
    default:
      throw new Error(`unknown step ${verb}`)
  }
}

for (const entry of interactions) {
  test(`${entry.component} ${entry.case}: ${entry.name}`, async ({ page, host, site }) => {
    test.info().annotations.push({ type: "host", description: host })
    await page.goto(`${site}${entry.page}`)
    await ready(page)
    const names = entry.steps.filter((step) => step.event).map((step) => step.event.name)
    if (names.length) await record(page, names)
    for (const step of entry.steps) await run(page, step)
  })
}
