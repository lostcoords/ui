import { composing } from "lostcoords/ui/helpers/composing"
import { isDialogOpen, openDialog } from "lostcoords/ui/helpers/dialog"

const DIALOG_ID = "lc-confirm"
const SHEET = "lc-sheet"
const SHORT_LABEL = 24
const DESTRUCTIVE =
  "[data-turbo-confirm-tone=destructive], .lc-button--destructive, .lc-icon-button--destructive, .lc-menu-item--destructive"
const MENU = '[role="menu"][popover]'

// Turbo.config.forms.confirm = confirm. The submitter, then the form, can set
// data-turbo-confirm-description, data-turbo-confirm-accept, data-turbo-confirm-tone and
// data-turbo-confirm-phrase: a text to type before the accept button works.
// Without an accept label, a short submitter label replaces "Confirm".
export function confirm(message, element, submitter) {
  const nodes = [submitter, element].filter((node) => node instanceof Element)
  const read = (name) => nodes.map((node) => node.dataset[name]).find(Boolean) || null
  const label = (submitter || element)?.textContent?.trim().replace(/\s+/g, " ")
  return ask(message, {
    description: read("turboConfirmDescription"),
    phrase: read("turboConfirmPhrase"),
    accept: read("turboConfirmAccept") || (label && label.length <= SHORT_LABEL ? label : null),
    destructive: nodes.some((node) => node.matches(DESTRUCTIVE)),
    anchor: nodes[0]?.closest(MENU),
  })
}

// lc_confirm_dialog sits in the layout of every page, and most pages never ask: it renders without
// its sheet controller, which the first question attaches, so a page loads the sheet's code only
// once something asks. The dialog opens at once; the controller takes it over as it connects.
// Turbo carries the permanent dialog, controller and all, from page to page.
function attachSheet(dialog) {
  const controllers = (dialog.dataset.controller ?? "").split(/\s+/).filter(Boolean)
  if (!controllers.includes(SHEET)) dialog.dataset.controller = [...controllers, SHEET].join(" ")
}

// phrase: the accept button stays disabled until this text is typed, exactly.
// anchor: from sm up the dialog opens beside this element, as a menu's follow-up does.
export function ask(
  message,
  { description = null, accept = null, destructive = false, phrase = null, anchor = null } = {},
) {
  const dialog = document.getElementById(DIALOG_ID)
  if (!dialog) return Promise.resolve(window.confirm(message))
  if (isDialogOpen(dialog)) return Promise.resolve(false)
  attachSheet(dialog)

  dialog.querySelector("[data-slot=confirm-dialog-message]").textContent = message
  const details = dialog.querySelector("[data-slot=confirm-dialog-description]")
  details.textContent = description || ""
  details.hidden = !description
  for (const button of dialog.querySelectorAll("[data-slot=confirm-dialog-accept]")) {
    const shown = button.matches(".lc-button--destructive") === destructive
    button.hidden = !shown
    button.dataset.defaultLabel ??= button.textContent.trim()
    button.textContent = (shown && accept) || button.dataset.defaultLabel
  }

  const release = requirePhrase(dialog, phrase)

  return new Promise((resolve) => {
    dialog.returnValue = ""
    // lc-sheet:exit comes first where the sheet holds its close for the exit slide.
    // Closing queues a close event: one still queued when the question is asked again reaches
    // this listener with the dialog open, and belongs to the last question.
    const answer = (event) => {
      if (event?.type === "close" && dialog.open) return
      dialog.removeEventListener("close", answer)
      dialog.removeEventListener("lc-sheet:exit", answer)
      release()
      resolve(dialog.returnValue === "confirm")
    }
    dialog.addEventListener("close", answer)
    dialog.addEventListener("lc-sheet:exit", answer)
    openDialog(dialog, { anchor })
  })
}

// Shows the phrase field and holds the visible accept button until it holds the phrase. Enter in
// the field presses that button, not the form's first submit button, which is Cancel's cross.
// Returns what puts the field away again.
function requirePhrase(dialog, phrase) {
  const slot = dialog.querySelector("[data-slot=confirm-dialog-phrase]")
  const input = slot.querySelector("input")
  slot.hidden = !phrase
  // The field takes focus as the dialog opens (helpers/dialog leaves an autofocus control alone).
  input.autofocus = Boolean(phrase)
  input.value = ""
  if (!phrase) return () => {}

  const label = slot.querySelector("label")
  label.dataset.template ??= label.textContent
  label.textContent = label.dataset.template.replace("{phrase}", phrase)
  const button = dialog.querySelector("[data-slot=confirm-dialog-accept]:not([hidden])")
  const matches = () => input.value.trim() === phrase
  const sync = () => {
    button.disabled = !matches()
  }
  const enter = (event) => {
    if (event.key !== "Enter" || composing(event)) return
    event.preventDefault()
    if (matches()) button.click()
  }
  sync()
  input.addEventListener("input", sync)
  input.addEventListener("keydown", enter)
  return () => {
    input.removeEventListener("input", sync)
    input.removeEventListener("keydown", enter)
    button.disabled = false
    slot.hidden = true
  }
}
