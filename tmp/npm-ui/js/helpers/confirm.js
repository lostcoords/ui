import { isDialogOpen, openDialog } from "./dialog.js"

const DIALOG_ID = "lc-confirm"
const SHEET = "lc-sheet"
const SHORT_LABEL = 24
const DESTRUCTIVE =
  "[data-turbo-confirm-tone=destructive], .lc-button--destructive, .lc-icon-button--destructive, .lc-menu-item--destructive"
const MENU = "[data-lc-menu-target~=popover]"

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

function attachSheet(dialog) {
  const controllers = (dialog.dataset.controller ?? "").split(/\s+/).filter(Boolean)
  if (!controllers.includes(SHEET)) dialog.dataset.controller = [...controllers, SHEET].join(" ")
}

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

function requirePhrase(dialog, phrase) {
  const slot = dialog.querySelector("[data-slot=confirm-dialog-phrase]")
  const input = slot.querySelector("input")
  slot.hidden = !phrase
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
    if (event.key !== "Enter") return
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
