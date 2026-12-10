import { Turbo } from "@hotwired/turbo-rails"
import { delegateCollapsibles } from "lostcoords/ui/helpers/collapsible"
import { confirm } from "lostcoords/ui/helpers/confirm"
import { delegateCopy } from "lostcoords/ui/helpers/copy"
import { guardDisabled } from "lostcoords/ui/helpers/disabled"
import { delegateLazyFrames } from "lostcoords/ui/helpers/lazy_frame"
import { startPolling } from "lostcoords/ui/helpers/poll"
import { delegateTooltips } from "lostcoords/ui/helpers/tooltip"

// The host's one import: `import "lostcoords/ui"`. It makes aria-disabled controls inert to a
// click, shows every lc_tooltip, animates every lc_collapsible and copies from every lc_copy_button
// through listeners on the document, and routes Turbo's data-turbo-confirm through
// lc_confirm_dialog. It shows a failed lc_lazy_frame's retry, appends each page of an
// lc_infinite_scroll and reloads every turbo-frame with data-lc-poll. Controllers load through the
// host's own loader: lazyLoadControllersFrom("controllers", application).
guardDisabled()
delegateTooltips()
delegateCollapsibles()
delegateCopy()
delegateLazyFrames()
startPolling()
Turbo.config.forms.confirm = confirm
