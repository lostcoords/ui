/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes } from "../attributes.ts"
import type { LcConfirmDialogProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { t } from "../translate.ts"
import { LcButton } from "./button.tsx"
import { LcInput } from "./input.tsx"
import { sheetDialog, sheetParts } from "./sheet.tsx"

const ID = "lc-confirm"

/**
 * The dialog the host's confirm opens (Turbo's, or htmx's hx-confirm). Render it once in the layout. The
 * cross on phones and Cancel both cancel. It renders without its sheet controller, which the first confirm
 * attaches, so a page that asks nothing loads none of the sheet's code.
 */
export function LcConfirmDialog(props: LcConfirmDialogProps = {}): Html {
  const [, rest] = parse("confirm_dialog", "LcConfirmDialog", props)
  const defaults = {
    class: "lc-dialog lc-dialog--context",
    "hx-preserve": true,
    data: { slot: "confirm-dialog", turbo_permanent: true },
  }
  const required = {
    id: ID,
    role: "alertdialog",
    tabindex: -1,
    aria: { labelledby: `${ID}-message`, describedby: `${ID}-description` },
  }
  return sheetDialog(
    {
      detents: "fit",
      size: null,
      open: false,
      edge: null,
      pageUrl: null,
      keepInFrame: false,
      controller: false,
    },
    attributes(defaults, rest, required),
    <form method="dialog" data-slot="confirm-dialog-content">
      <div data-slot="confirm-dialog-header">
        <p
          id={`${ID}-message`}
          class="lc-heading lc-heading--subheading"
          data-slot="confirm-dialog-message"
        />
        <p
          id={`${ID}-description`}
          class="lc-text lc-text--small lc-text--muted"
          hidden="hidden"
          data-slot="confirm-dialog-description"
        />
      </div>
      {/* Type-to-confirm: shown, with the accept button held until it matches, by data-turbo-confirm-phrase. */}
      <div hidden="hidden" data-slot="confirm-dialog-phrase">
        <label
          for={`${ID}-phrase`}
          class="lc-text lc-text--small"
          data-slot="confirm-dialog-phrase-label"
        >
          {t("lostcoords.ui.confirm.phrase", { phrase: "{phrase}" })}
        </label>
        <LcInput id={`${ID}-phrase`} autocomplete="off" autocapitalize="none" spellcheck={false} />
      </div>
      {/* A submit of the form, as Cancel is, which answers the confirm without helpers/dialog_openers. */}
      {sheetParts.Close({
        label: t("lostcoords.ui.confirm.close"),
        size: "sm",
        type: "submit",
        value: "cancel",
        data: { slot: "confirm-dialog-dismiss", lc_dialog_close: null },
      })}
      <div data-slot="confirm-dialog-actions">
        <LcButton
          variant="secondary"
          block
          type="submit"
          value="cancel"
          data-slot="confirm-dialog-cancel"
        >
          {t("lostcoords.ui.confirm.cancel")}
        </LcButton>
        <LcButton block type="submit" value="confirm" data-slot="confirm-dialog-accept">
          {t("lostcoords.ui.confirm.accept")}
        </LcButton>
        <LcButton
          tone="destructive"
          block
          type="submit"
          value="confirm"
          hidden="hidden"
          data-slot="confirm-dialog-accept"
        >
          {t("lostcoords.ui.confirm.accept")}
        </LcButton>
      </div>
    </form>,
  )
}
