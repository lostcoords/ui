import "./helpers/hosts/turbo.js"
import { delegateCopy } from "./helpers/copy.js"
import { guardDisabled } from "./helpers/disabled.js"
import { startFeatures } from "./helpers/features.js"
import { preloadModules } from "./helpers/module_preload.js"
import { markPlatform } from "./helpers/platform.js"
import { delegateRequests } from "./helpers/requests.js"
import { guardRootLanguage } from "./helpers/root_language.js"
import { showToast } from "./helpers/toast.js"

export { started } from "./helpers/features.js"

preloadModules()
guardDisabled()
delegateCopy()
guardRootLanguage()
delegateRequests()
document.addEventListener("lc:toast", ({ detail }) => showToast(detail))
markPlatform()
startFeatures()
