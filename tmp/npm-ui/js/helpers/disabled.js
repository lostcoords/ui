const DISABLED = ':disabled, [aria-disabled="true"]'

export function isDisabled(element) {
  return Boolean(element?.closest?.(DISABLED))
}

export function guardDisabled() {
  document.addEventListener(
    "click",
    (event) => {
      if (event.target.closest?.('[aria-disabled="true"]')) event.preventDefault()
    },
    { capture: true },
  )
}
