import { submitted } from "../../dialog_openers.js"

document.addEventListener("turbo:submit-end", ({ target, detail }) =>
  submitted(target, detail.success),
)
