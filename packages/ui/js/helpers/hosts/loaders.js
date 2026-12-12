// How the htmx host loads the kit's Stimulus controllers and helpers (the bundler's half; the
// browser's, under an importmap, is helpers/lazy_controllers and the feature list's import(name)).
// The page's Application is window.Stimulus, and the host starts its own when the page has none. A
// controller registers the first time its data-controller is on the page, once Stimulus has been told
// no other loader did, and Stimulus connects the elements already there as it registers. Each
// controller and each helper is a chunk of its own (helpers/hosts/controllers lists them), so the
// host's build needs code splitting, or one bundle holds the whole kit.
//
// This runs before helpers/core, which starts looking for the page's features: a feature that began
// loading before the loaders were here would import its module by a name only a browser resolves.
import { Application } from "@hotwired/stimulus"
import { bundled } from "lostcoords/ui/helpers/features"
import { CONTROLLERS, MODULES } from "lostcoords/ui/helpers/hosts/controllers"

const application = (window.Stimulus ??= Application.start())

// A press, a key or an input meant for a controller that is still loading waits for it.
const HOLD = ["click", "keydown", "input"]

bundled(
  MODULES,
  CONTROLLERS.map(({ identifier, load }) => {
    const selector = `[data-controller~='${identifier}']`
    return {
      selector,
      hold: HOLD,
      claims: (event) => Boolean(event.target.closest?.(selector)),
      async load() {
        if (application.router.modulesByIdentifier.has(identifier)) return
        const { default: controller } = await load()
        if (!application.router.modulesByIdentifier.has(identifier))
          application.register(identifier, controller)
      },
    }
  }),
)
