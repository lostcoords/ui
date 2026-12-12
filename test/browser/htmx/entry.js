// What a tsf page's bundle holds: htmx, then the kit's htmx host. An importmap names this file
// "lostcoords/ui", so a spec reaches `started()` as it does on the docs site.
import "htmx.org"

export { host } from "lostcoords/ui/helpers/host"
export { started } from "lostcoords/ui/htmx"
