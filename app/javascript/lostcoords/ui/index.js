import { Turbo } from "@hotwired/turbo-rails"
import { confirm } from "lostcoords/ui/helpers/confirm"
import { guardDisabled } from "lostcoords/ui/helpers/disabled"

// The host's one import: `import "lostcoords/ui"`. It makes aria-disabled controls inert to a
// click and routes Turbo's data-turbo-confirm through lc_confirm_dialog. Controllers load through
// the host's own loader: lazyLoadControllersFrom("controllers", application).
guardDisabled()
Turbo.config.forms.confirm = confirm
