const DISABLED = ':disabled, [aria-disabled="true"]'

// Whether a control is off: natively, or with aria-disabled, which keeps it focusable so a person
// can find it and hear why.
export function isDisabled(element) {
  return Boolean(element?.closest?.(DISABLED))
}

// aria-disabled is only a statement; the browser still follows the link, submits the form and
// flips the toggle. One listener makes it true for every control: a click on an aria-disabled
// control does nothing by default. The event still travels, so a host can explain itself.
export function guardDisabled() {
  document.addEventListener(
    "click",
    (event) => {
      if (event.target.closest?.('[aria-disabled="true"]')) event.preventDefault()
    },
    { capture: true },
  )
}
