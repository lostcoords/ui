import { ended, started } from "../../optimistic.js"

document.addEventListener("turbo:submit-start", ({ detail: { formSubmission } }) =>
  started(formSubmission.formElement),
)
document.addEventListener("turbo:submit-end", ({ detail }) => {
  const { formSubmission, success, error, fetchResponse } = detail
  ended(formSubmission.formElement, {
    success,
    status: fetchResponse?.statusCode ?? null,
    error: error ?? null,
    reported: Boolean(
      error || fetchResponse?.serverError || fetchResponse?.header("Lc-Failure") === "processing",
    ),
  })
})
