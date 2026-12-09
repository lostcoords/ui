import { Turbo } from "@hotwired/turbo-rails"
import { confirm } from "lostcoords/ui/helpers/confirm"
import { guardDisabled } from "lostcoords/ui/helpers/disabled"
import { delegateTooltips } from "lostcoords/ui/helpers/tooltip"

// The host's one import: `import "lostcoords/ui"`. It makes aria-disabled controls inert to a
// click, shows every lc_tooltip from listeners on the document, and routes Turbo's
// data-turbo-confirm through lc_confirm_dialog. Controllers load through the host's own loader:
// lazyLoadControllersFrom("controllers", application).
guardDisabled()
delegateTooltips()
Turbo.config.forms.confirm = confirm
