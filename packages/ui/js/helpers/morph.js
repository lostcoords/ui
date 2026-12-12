// A Turbo refresh morphs the page against the server's HTML, which carries none of the state a
// controller set on its elements: an open panel, the selected tab, a placed indicator. An element
// keeps the attributes named here through a morph. host.keep is the neutral name; this stays for
// the apps and modules that import it. Returns a function that releases the attributes.
import { host } from "lostcoords/ui/helpers/host"

export const keepThroughMorph = (element, attributeNames) => host.keep(element, attributeNames)
