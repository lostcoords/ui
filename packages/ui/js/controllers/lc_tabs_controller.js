import { LcController } from "lostcoords/ui/helpers/controller"
import { navigate, rove } from "lostcoords/ui/helpers/roving_focus"

// The ARIA tabs pattern. Arrow keys move along the tab list and select as they go; Home and End
// jump to the ends. The server renders its own selected tab, so a refresh's morph leaves the
// reader's choice alone. With a param (tab_param:), each tab chosen is written to the page's
// address as that query parameter, over the current history entry rather than a new one: a tab is
// where you are on the page, not a place Back should walk through.
export default class extends LcController {
  static attrs = { param: String }
  static on = {
    click: { "tabs-trigger": "select" },
    keydown: { "tabs-trigger": "navigate" },
  }

  setup() {
    this.keepAttributes(this.tabs, ["aria-selected", "tabindex"])
    this.keepAttributes(this.panels, ["hidden"])
    this.index = this.tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true")
    this.listen(this.element, "focusin", (event) => {
      this.focused = event.target
    })
    this.watch = new MutationObserver((records) => {
      // Changes inside a panel don't change the list.
      if (
        records.some(
          ({ target }) =>
            target === this.element ||
            target.matches('[data-slot="tabs-list"], [data-slot="tabs-trigger"]'),
        )
      )
        this.repair()
    })
    this.watch.observe(this.element, {
      childList: true,
      subtree: true,
      attributeFilter: ["disabled", "aria-disabled"],
    })
  }

  teardown() {
    this.watch.disconnect()
  }

  // A stream can remove the tab and its panel in either order. Choose the next
  // complete pair, or the nearest one before it if there is no successor.
  repair() {
    const tabs = this.tabs
    const panels = new Set(this.panels.map((panel) => panel.id))
    const available = (tab) =>
      !tab.matches(':disabled, [aria-disabled="true"], [hidden]') &&
      panels.has(tab.getAttribute("aria-controls"))
    const selected = tabs.findIndex(
      (tab) => tab.getAttribute("aria-selected") === "true" && available(tab),
    )
    if (selected >= 0) {
      this.index = selected
      return
    }
    const next =
      tabs.slice(this.index).find(available) ?? tabs.slice(0, this.index).findLast(available)
    if (!next) return
    this.show(next)
    const lost =
      this.focused && (!this.focused.isConnected || this.focused.closest("[hidden], :disabled"))
    if (lost && document.activeElement === document.body) next.focus({ preventScroll: true })
  }

  get tabs() {
    return this.parts("tabs-trigger")
  }

  get panels() {
    return this.parts("tabs-panel")
  }

  select(_event, tab) {
    this.show(tab)
  }

  navigate(event) {
    const tab = navigate(event, this.tabs, { orientation: "horizontal", wrap: true })
    if (tab) this.show(tab)
  }

  show(tab) {
    const tabs = this.tabs
    this.index = tabs.indexOf(tab)
    // Finish the focusability writes before aria-selected starts moving the indicator.
    rove(tabs, tab)
    for (const candidate of tabs) candidate.setAttribute("aria-selected", String(candidate === tab))
    // A tab is selected, so the tab list draws its sliding fill (lc_tabs renders it so too).
    const list = tab.closest('[role="tablist"]')
    if (list && !list.hasAttribute("data-lc-selected"))
      list.toggleAttribute("data-lc-selected", true)
    const panelId = tab.getAttribute("aria-controls")
    for (const panel of this.panels) panel.hidden = panel.id !== panelId
    if (this.param) this.remember(tab.dataset.value)
    this.dispatch("change", { cancelable: false, detail: { value: tab.dataset.value } })
  }

  remember(value) {
    const url = new URL(location.href)
    url.searchParams.set(this.param, value)
    history.replaceState(history.state, "", url)
  }
}
