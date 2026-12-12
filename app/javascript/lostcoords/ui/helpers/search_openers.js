import { isDisabled } from "lostcoords/ui/helpers/disabled"

// An element with data-lc-search-open="<id>" opens the lc_search whose dialog has that id, as
// data-lc-dialog-open opens a dialog: a magnifier beside the bar, a "search a station" button, a
// link in a toast. It presses the search's own trigger, so the search opens as that press would:
// its controller starts on first use (helpers/lazy_controllers), an anchored one drops down from
// its box, and focus goes back to the element that opened it. `import "lostcoords/ui"` starts this
// once such markup is on the page (helpers/features).
export function delegateSearchOpeners() {
  document.addEventListener("click", pressed)
}

function pressed(event) {
  if (event.defaultPrevented) return
  const opener = event.target.closest?.("[data-lc-search-open]")
  if (!opener || isDisabled(opener)) return
  const id = opener.getAttribute("data-lc-search-open")
  const trigger = [...document.querySelectorAll("[data-slot=search-trigger]")].find(
    (element) => element.getAttribute("aria-controls") === id,
  )
  if (!trigger) return
  event.preventDefault()
  trigger.click()
}
