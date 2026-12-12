// Turbo's half of autosubmit: the submissions Turbo reports.
import { submitEnded, submitStarted } from "lostcoords/ui/helpers/autosubmit"

document.addEventListener("turbo:submit-start", ({ detail: { formSubmission } }) =>
  submitStarted(formSubmission.formElement, formSubmission),
)
document.addEventListener("turbo:submit-end", ({ detail: { formSubmission, success } }) =>
  submitEnded(formSubmission.formElement, formSubmission, success),
)
