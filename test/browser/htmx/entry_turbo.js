// What a Rails page's bundle holds, for the case site: Turbo, then the kit's Turbo host with the loaders the htmx entry
// has (the cases' pages have no importmap to load the controllers). An importmap names this file "lostcoords/ui", so a
// spec reaches `started()` as it does on the docs site.
import "@hotwired/turbo-rails"
import "lostcoords/ui/helpers/hosts/turbo"
import "lostcoords/ui/helpers/hosts/loaders"
import "lostcoords/ui/helpers/core"

export { started } from "lostcoords/ui/helpers/features"
export { host } from "lostcoords/ui/helpers/host"
