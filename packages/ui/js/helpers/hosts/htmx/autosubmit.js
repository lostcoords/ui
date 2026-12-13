// htmx's half of autosubmit: the form requests htmx reports.
import { submitEnded, submitStarted } from "lostcoords/ui/helpers/autosubmit"
import { onSubmission } from "lostcoords/ui/helpers/hosts/htmx/submissions"

onSubmission({
  start: (submission) => submitStarted(submission.form, submission),
  end: (submission) => submitEnded(submission.form, submission, submission.success),
})
