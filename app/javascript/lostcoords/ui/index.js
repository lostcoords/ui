import { Turbo } from "@hotwired/turbo-rails"
import { announceStream } from "lostcoords/ui/helpers/announce"
import { delegateCollapsibles } from "lostcoords/ui/helpers/collapsible"
import { confirm } from "lostcoords/ui/helpers/confirm"
import { delegateCopy } from "lostcoords/ui/helpers/copy"
import { guardDisabled } from "lostcoords/ui/helpers/disabled"
import { delegateHotkeys } from "lostcoords/ui/helpers/hotkeys"
import { delegateLazyFrames } from "lostcoords/ui/helpers/lazy_frame"
import { startPolling } from "lostcoords/ui/helpers/poll"
import { delegateTooltips } from "lostcoords/ui/helpers/tooltip"
import { guardUnsaved } from "lostcoords/ui/helpers/unsaved"
import { delegateValidation } from "lostcoords/ui/helpers/validate"

// The host's one import: `import "lostcoords/ui"`. It makes aria-disabled controls inert to a
// click, shows every lc_tooltip, animates every lc_collapsible and copies from every lc_copy_button
// through listeners on the document, and routes Turbo's data-turbo-confirm through
// lc_confirm_dialog. It shows a failed lc_lazy_frame's retry, appends each page of an
// lc_infinite_scroll, reloads every turbo-frame with data-lc-poll, validates lc_form_with(validate:)
// forms live and guards and keeps the drafts of lc_form_with(warn_unsaved:, draft:) forms, presses
// every data-lc-hotkey and opens lc_hotkeys_dialog on ?, and reads out turbo_stream.lc_announce.
// Controllers load through the host's own loader: lazyLoadControllersFrom("controllers", application).
guardDisabled()
delegateTooltips()
delegateCollapsibles()
delegateCopy()
delegateValidation()
guardUnsaved()
delegateLazyFrames()
startPolling()
Turbo.config.forms.confirm = confirm
delegateHotkeys()
Turbo.StreamActions.lc_announce = announceStream
