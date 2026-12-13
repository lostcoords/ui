// Kept only for floating_panel.js, which imports it until B31 moves the menu and popover onto
// host.keep; delete this file with that import. An app imports `host` from helpers/host.
import { host } from "lostcoords/ui/helpers/host"

export const keepThroughMorph = (element, attributeNames) => host.keep(element, attributeNames)
