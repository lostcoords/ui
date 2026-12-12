// Turbo's half of optimistic: its submissions, as the core (helpers/optimistic) shows and takes back.
import { ended, started } from "lostcoords/ui/helpers/optimistic"

document.addEventListener("turbo:submit-start", ({ detail: { formSubmission } }) =>
  started(formSubmission.formElement),
)
document.addEventListener("turbo:submit-end", ({ detail }) => {
  const { formSubmission, success, error, fetchResponse } = detail
  ended(formSubmission.formElement, {
    success,
    status: fetchResponse?.statusCode ?? null,
    error: error ?? null,
    // A 5xx or a lost connection has its own toast already, with Retry; a 409 that says it is still
    // processing is sent again by the kit.
    reported: Boolean(
      error || fetchResponse?.serverError || fetchResponse?.header("Lc-Failure") === "processing",
    ),
  })
})
