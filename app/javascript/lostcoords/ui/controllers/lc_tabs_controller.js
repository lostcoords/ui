import { Controller } from "@hotwired/stimulus"
import { keepThroughMorph } from "lostcoords/ui/helpers/morph"
import { navigate } from "lostcoords/ui/helpers/roving_focus"

// The ARIA tabs pattern. Arrow keys move along the tab list and select as they go; Home and End
// jump to the ends. The server renders its own selected tab, so a refresh's morph leaves the
// reader's choice alone.
export default class extends Controller {
  static targets = ["tab", "panel"]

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
    for (const candidate of this.tabTargets) {
      const selected = candidate === tab
      candidate.setAttribute("aria-selected", String(selected))
      candidate.tabIndex = selected ? 0 : -1
    }
    // A tab is selected, so the tab list draws its sliding fill (lc_tabs renders it so too).
    const list = tab.closest('[role="tablist"]')
    if (list && !list.hasAttribute("data-lc-selected"))
      list.toggleAttribute("data-lc-selected", true)
    const panelId = tab.getAttribute("aria-controls")
    for (const panel of this.panelTargets) panel.hidden = panel.id !== panelId
    this.dispatch("change", { detail: { value: tab.dataset.value } })
  }
}
