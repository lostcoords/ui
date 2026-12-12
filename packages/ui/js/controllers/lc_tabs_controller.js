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
    for (const candidate of tabs) candidate.setAttribute("aria-selected", String(candidate === tab))
    rove(tabs, tab)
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
