import { Turbo } from "@hotwired/turbo-rails"
import { confirm } from "lostcoords/ui/helpers/confirm"

// The host's one import. It routes Turbo's data-turbo-confirm through lc_confirm_sheet.
// Controllers load through the host's own loader: lazyLoadControllersFrom("controllers", application).
Turbo.config.forms.confirm = confirm
