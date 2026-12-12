import { isDisabled } from "./disabled.js"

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
