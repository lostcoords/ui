import { LcController } from "../helpers/controller.js"
import { navigate, rove } from "../helpers/roving_focus.js"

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
