// What a tsf page's bundle holds: htmx, then the kit's htmx host. An importmap names this file
// "lostcoords/ui", so a spec reaches `started()` as it does on the docs site.
import "htmx.org"
// htmx's own preload extension, which a link opts into with hx-preload (the modal link's press-time prefetch).
import "htmx.org/dist/ext/hx-preload.js"
// and its server-sent events (the Errors guide's stream that fetches the list again at each connection).
import "htmx.org/dist/ext/hx-sse.js"

export { host } from "lostcoords/ui/helpers/host"
export { started } from "lostcoords/ui/htmx"

export const remoteDialogs = () => import("lostcoords/ui/helpers/remote_dialog")
