// Turbo's half of dialog_openers: a form that closes its dialog once Turbo has submitted it.
import { submitted } from "lostcoords/ui/helpers/dialog_openers"

document.addEventListener("turbo:submit-end", ({ target, detail }) =>
  submitted(target, detail.success),
)
