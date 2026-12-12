// The htmx host's entry, for a page a bundler builds (`import "@lostcoords/ui/hosts/htmx"`, after
// `import "htmx.org"`): htmx's adapter (helpers/hosts/htmx), the loaders for the kit's controllers
// and helpers (helpers/hosts/loaders), and the core every host starts (helpers/core), in that order.
import "lostcoords/ui/helpers/hosts/htmx"
import "lostcoords/ui/helpers/hosts/loaders"
import "lostcoords/ui/helpers/core"

export { started } from "lostcoords/ui/helpers/features"
