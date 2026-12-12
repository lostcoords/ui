// What every htmx spec shares. Import test and expect from here, never from @playwright/test.
import { expect, test } from "@playwright/test"

export { expect, test }

// Every [data-controller] on the page has its controller connected, and every kit helper whose
// markup the page has has started. Both load by selector, in chunks, so a page is not ready when
// it has loaded: it is ready when Stimulus and the entry (an importmap names it "lostcoords/ui", as on
// the docs site) say so.
export async function ready(page) {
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

// Opens a page of the site ("tabs", "stress/tabs", "swaps") and waits until it is ready.
export async function visit(page, path) {
  await page.goto(`/${path}.html`)
  await ready(page)
}

// The kit's chunks a page has asked for, by module name ("lc_tabs_controller", "dialog_openers").
export function chunks(page) {
  const asked = new Set()
  page.on("request", (request) => {
    const match = new URL(request.url()).pathname.match(/\/chunks\/(\w+)-[A-Z0-9]+\.js$/)
    if (match) asked.add(match[1])
  })
  return asked
}

// The toast region's toasts.
export const toasts = (page) => page.locator("#lc-toasts [data-slot=toast]")
