/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes } from "../attributes.ts"
import type { LcModalFrameProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { t } from "../translate.ts"

/**
 * The element dialogs load into over whatever page is showing: a link or button with
 * `hx-get="/settings" hx-target="#modal"` swaps the dialog in (an LcDialog or LcSheet with `open`), and it
 * opens as it arrives. Render it once, near the end of the body. (Rails' `lc_modal_frame` is a Turbo frame.)
 */
export function LcModalFrame({ children, ...props }: LcModalFrameProps): Html {
  const [{ id, remoteDialog }, rest] = parse("modal_frame", "LcModalFrame", props)
  lcLabel(id, "id")
  const data = {
    lc_modal_frame: "",
    ...(remoteDialog && {
      lc_remote_dialog_body: remoteDialog === "fit" ? "fit" : "",
      lc_loading: t("lostcoords.ui.lazy_frame.loading"),
      lc_load_error: t("lostcoords.ui.lazy_frame.error"),
      lc_retry: t("lostcoords.ui.lazy_frame.retry"),
    }),
  }
  return <div {...attributes({}, rest, { id, data })}>{children}</div>
}
