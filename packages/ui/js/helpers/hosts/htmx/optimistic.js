// htmx's half of optimistic: its form requests, as the core (helpers/optimistic) shows and takes back.

import { onSubmission } from "lostcoords/ui/helpers/hosts/htmx/submissions"
import { ended, started } from "lostcoords/ui/helpers/optimistic"

onSubmission({
  start: ({ form }) => started(form),
  end: ({ form, success, status, error, reported }) =>
    ended(form, { success, status, error, reported }),
})
