import { submitEnded, submitStarted } from "../../autosubmit.js"

document.addEventListener("turbo:submit-start", ({ detail: { formSubmission } }) =>
  submitStarted(formSubmission.formElement, formSubmission),
)
document.addEventListener("turbo:submit-end", ({ detail: { formSubmission, success } }) =>
  submitEnded(formSubmission.formElement, formSubmission, success),
)
