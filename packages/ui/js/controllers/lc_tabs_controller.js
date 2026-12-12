import { Controller } from "@hotwired/stimulus"
import { keepThroughMorph } from "lostcoords/ui/helpers/morph"
import { navigate, rove } from "lostcoords/ui/helpers/roving_focus"

// The ARIA tabs pattern. Arrow keys move along the tab list and select as they go; Home and End
// jump to the ends. The server renders its own selected tab, so a refresh's morph leaves the
// reader's choice alone. With a param (tab_param:), each tab chosen is written to the page's
// address as that query parameter, over the current history entry rather than a new one: a tab is
// where you are on the page, not a place Back should walk through.
export default class extends Controller {
  static targets = ["tab", "panel"]
  static values = { param: String }

  connect() {
    this.releases = [
      ...this.tabTargets.map((tab) => keepThroughMorph(tab, ["aria-selected", "tabindex"])),
      ...this.panelTargets.map((panel) => keepThroughMorph(panel, ["hidden"])),
    ]
  }

  disconnect() {
    for (const release of this.releases) release()
  }

  select(event) {
    this.show(event.currentTarget)
  }

  navigate(event) {
    const tab = navigate(event, this.tabTargets, { orientation: "horizontal", wrap: true })
    if (tab) this.show(tab)
  }

  show(tab) {
    for (const candidate of this.tabTargets)
      candidate.setAttribute("aria-selected", String(candidate === tab))
    rove(this.tabTargets, tab)
    // A tab is selected, so the tab list draws its sliding fill (lc_tabs renders it so too).
    const list = tab.closest('[role="tablist"]')
    if (list && !list.hasAttribute("data-lc-selected"))
      list.toggleAttribute("data-lc-selected", true)
    const panelId = tab.getAttribute("aria-controls")
    for (const panel of this.panelTargets) panel.hidden = panel.id !== panelId
    if (this.paramValue) this.remember(tab.dataset.value)
    this.dispatch("change", { cancelable: false, detail: { value: tab.dataset.value } })
  }

  remember(value) {
    const url = new URL(location.href)
    url.searchParams.set(this.paramValue, value)
    history.replaceState(history.state, "", url)
  }
}
