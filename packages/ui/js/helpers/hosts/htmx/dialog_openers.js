// htmx's half of dialog_openers: a form that closes its dialog once htmx has submitted it.
import { submitted } from "lostcoords/ui/helpers/dialog_openers"
import { onSubmission } from "lostcoords/ui/helpers/hosts/htmx/submissions"

onSubmission({ end: ({ form, success }) => submitted(form, success) })
