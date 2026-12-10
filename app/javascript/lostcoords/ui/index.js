import { Turbo } from "@hotwired/turbo-rails"
import { delegateCopy } from "lostcoords/ui/helpers/copy"
import { guardDisabled } from "lostcoords/ui/helpers/disabled"
import { startFeatures } from "lostcoords/ui/helpers/features"
import { delegateLazyFrames } from "lostcoords/ui/helpers/lazy_frame"
import { preloadModules } from "lostcoords/ui/helpers/module_preload"
import { markPlatform } from "lostcoords/ui/helpers/platform"
import { delegateRequests } from "lostcoords/ui/helpers/requests"
import { guardRootLanguage } from "lostcoords/ui/helpers/root_language"

export { started } from "lostcoords/ui/helpers/features"

// The host's one import: `import "lostcoords/ui"`. It starts the kit's document-level behaviours:
// listeners on the document that serve each component wherever it is on the page, so a component
// repeated many times costs no controller each. Each helper says what it does. Controllers load
// through the host's own loader: lazyLoadControllersFrom("controllers", application).
//
// This core runs on every page, so it holds only what can't wait for a page's markup: the module
// preloads each Turbo visit brings, the guards on aria-disabled clicks and on <html lang>, which
// Turbo writes before any event, the request layer and lazy frames, which follow a request from
// its start (a frame's begins as Turbo connects it), the platform mark, and copy buttons, whose
// click must reach the clipboard or the share sheet while it still counts as the person's. Turbo's
// confirm and the lc_announce stream action load their modules when first used. Every other
// helper loads once its markup is on the page (helpers/features).
preloadModules()
guardDisabled()
delegateCopy()
delegateLazyFrames()
guardRootLanguage()
delegateRequests()
markPlatform()
startFeatures()
Turbo.config.forms.confirm = (...args) =>
  import("lostcoords/ui/helpers/confirm").then(({ confirm }) => confirm(...args))
Turbo.StreamActions.lc_announce = function () {
  return import("lostcoords/ui/helpers/announce").then(({ announceStream }) =>
    announceStream.call(this),
  )
}
