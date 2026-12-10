import { Turbo } from "@hotwired/turbo-rails"
import { announceStream } from "lostcoords/ui/helpers/announce"
import { delegateAutosubmit } from "lostcoords/ui/helpers/autosubmit"
import { delegateCollapsibles } from "lostcoords/ui/helpers/collapsible"
import { confirm } from "lostcoords/ui/helpers/confirm"
import { delegateCooldowns } from "lostcoords/ui/helpers/cooldown"
import { delegateCopy } from "lostcoords/ui/helpers/copy"
import { guardDisabled } from "lostcoords/ui/helpers/disabled"
import { delegateHotkeys } from "lostcoords/ui/helpers/hotkeys"
import { delegateInView } from "lostcoords/ui/helpers/in_view"
import { delegateLazyFrames } from "lostcoords/ui/helpers/lazy_frame"
import { preloadModules } from "lostcoords/ui/helpers/module_preload"
import { delegateOptimistic } from "lostcoords/ui/helpers/optimistic"
import { markPlatform } from "lostcoords/ui/helpers/platform"
import { startPolling } from "lostcoords/ui/helpers/poll"
import { delegateRequests } from "lostcoords/ui/helpers/requests"
import { guardRootLanguage } from "lostcoords/ui/helpers/root_language"
import { delegateTagInputs } from "lostcoords/ui/helpers/tag_input"
import { delegateTheme } from "lostcoords/ui/helpers/theme"
import { delegateTooltips } from "lostcoords/ui/helpers/tooltip"
import { guardUnsaved } from "lostcoords/ui/helpers/unsaved"
import { delegateValidation } from "lostcoords/ui/helpers/validate"
import { delegateViewTransitions } from "lostcoords/ui/helpers/view_transition"

// The host's one import: `import "lostcoords/ui"`. It starts every document-level behaviour below:
// listeners on the document that serve each component wherever it is on the page, so a component
// repeated many times costs no controller each. Each helper says what it does. Controllers load
// through the host's own loader: lazyLoadControllersFrom("controllers", application).
preloadModules()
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
delegateRequests()
delegateAutosubmit()
delegateOptimistic()
markPlatform()
delegateTagInputs()
delegateCooldowns()
delegateInView()
Turbo.config.forms.confirm = confirm
delegateHotkeys()
Turbo.StreamActions.lc_announce = announceStream
