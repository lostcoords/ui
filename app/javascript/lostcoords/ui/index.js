import { Turbo } from "@hotwired/turbo-rails"
import { announceStream } from "lostcoords/ui/helpers/announce"
import { delegateCollapsibles } from "lostcoords/ui/helpers/collapsible"
import { confirm } from "lostcoords/ui/helpers/confirm"
import { delegateCopy } from "lostcoords/ui/helpers/copy"
import { guardDisabled } from "lostcoords/ui/helpers/disabled"
import { delegateHotkeys } from "lostcoords/ui/helpers/hotkeys"
import { delegateLazyFrames } from "lostcoords/ui/helpers/lazy_frame"
import { startPolling } from "lostcoords/ui/helpers/poll"
import { guardRootLanguage } from "lostcoords/ui/helpers/root_language"
import { delegateTheme } from "lostcoords/ui/helpers/theme"
import { delegateTooltips } from "lostcoords/ui/helpers/tooltip"
import { guardUnsaved } from "lostcoords/ui/helpers/unsaved"
import { delegateValidation } from "lostcoords/ui/helpers/validate"
import { delegateViewTransitions } from "lostcoords/ui/helpers/view_transition"

// The host's one import: `import "lostcoords/ui"`. It starts every document-level behaviour below:
// listeners on the document that serve each component wherever it is on the page, so a component
// repeated many times costs no controller each. Each helper says what it does. Controllers load
// through the host's own loader: lazyLoadControllersFrom("controllers", application).
guardDisabled()
delegateTooltips()
delegateCollapsibles()
delegateCopy()
delegateValidation()
guardUnsaved()
delegateLazyFrames()
startPolling()
delegateTheme()
delegateViewTransitions()
guardRootLanguage()
Turbo.config.forms.confirm = confirm
delegateHotkeys()
Turbo.StreamActions.lc_announce = announceStream
