/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { merge } from "../attributes.ts"
import type { HotkeysDialogProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { t } from "../translate.ts"
import { lcDialog } from "./dialog.tsx"

/** Its id, always: a button of yours opens it with data-lc-dialog-open="lc-hotkeys". */
export const HOTKEYS_ID = "lc-hotkeys"

/** The dialog ? opens, listing every keyboard shortcut a person can use on the page. Render it once in the layout. */
export function lcHotkeysDialog(props: HotkeysDialogProps = {}): Html {
  const [{ title }, attributes] = parse("hotkeys_dialog", "lc_hotkeys_dialog", props)
  const defaults = {
    data: {
      lc_hotkeys_then: t("lostcoords.ui.hotkeys.then"),
      lc_hotkeys_or: t("lostcoords.ui.hotkeys.or"),
    },
  }
  return lcDialog(
    { id: HOTKEYS_ID, title, trigger: false, ...merge(defaults, attributes) },
    <div data-slot="hotkeys-dialog-groups" />,
  )
}
