import { composing } from "lostcoords/ui/helpers/composing"
import { delegateCopy } from "lostcoords/ui/helpers/copy"
import { guardDisabled } from "lostcoords/ui/helpers/disabled"
import { startFeatures } from "lostcoords/ui/helpers/features"
import { preloadModules } from "lostcoords/ui/helpers/module_preload"
import { foldNumerals } from "lostcoords/ui/helpers/numerals"
import { markPlatform } from "lostcoords/ui/helpers/platform"
import { delegateRequests } from "lostcoords/ui/helpers/requests"
import { guardRootLanguage } from "lostcoords/ui/helpers/root_language"
import { showToast } from "lostcoords/ui/helpers/toast"

// What every host starts, whichever swaps the page: `import "lostcoords/ui"` (the Turbo host) and
// `import "@lostcoords/ui/hosts/htmx"` each import their adapter and then this. It starts the kit's document-level behaviours:
// listeners on the document that serve each component wherever it is on the page, so a component
// repeated many times costs no controller each. Each helper says what it does. Controllers load
// through the host's own loader: lazyLoadControllersFrom("controllers", application).
//
// This core runs on every page, so it holds only what can't wait for a page's markup: the module
// preloads each Turbo visit brings, the guards on aria-disabled clicks and on <html lang>, which
// Turbo writes before any event, the request layer, which follows every request from its start,
// the platform mark, and copy buttons, whose click must reach the clipboard or the share sheet
// while it still counts as the person's. The host's confirm and its announcements (the lc_announce stream
// action, an lc:announce event) load their modules when first used. Every other helper loads once its markup is on the page
// (helpers/features); a lazy frame's request waits for its helper there.
preloadModules()
guardDisabled()
delegateCopy()
guardRootLanguage()
foldNumerals()
delegateRequests()
// A toast from a script, or from a server's HX-Trigger: lc:toast on the document, and lc:announce
// for a message to screen readers, { message, politeness }, which loads its module when it first
// comes.
document.addEventListener("lc:toast", ({ detail }) => showToast(detail))
document.addEventListener("lc:announce", ({ detail }) =>
  import("lostcoords/ui/helpers/announce").then(({ announce }) =>
    announce(detail?.message ?? detail?.value, detail?.politeness),
  ),
)
// Tab can leave a partly visible stop at the scroll edge. Show all of it, including
// a list row whose link delegates its focus outline to the row.
document.addEventListener("keyup", (event) => {
  if (event.key !== "Tab" || composing(event)) return
  const { target } = event
  if (
    target.matches(":focus-visible") &&
    target.closest(
      ".lc-scroll-x, .lc-scroll-y, .lc-scroll-room, [data-lc-remote-dialog-body], .lc-nav-list--horizontal, .lc-toggle-group--scroll, .lc-toggle-group--scroll-narrow, .lc-snap-sheet-body",
    )
  ) {
    const ring = target.closest(".lc-link--stretch")?.closest(".lc-list-row, .lc-card") ?? target
    ring.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" })
  }
})
markPlatform()
startFeatures()
