/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass, merge } from "../attributes.ts"
import type {
  LcSheetCloseProps,
  LcSheetFooterProps,
  LcSheetHeaderProps,
  LcSheetProps,
} from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { collect, part, scoped } from "../support.tsx"
import { t } from "../translate.ts"
import { LcIconButton } from "./icon_button.tsx"

const blank = (value: unknown) => value == null || value === false || value === ""

/** What LcSheet collects: a Header and a Footer that stay pinned while the content scrolls, and the Close button. Dialogs render the Close through it. */
export const sheetParts = {
  /** A bar over the content that stays while it scrolls. */
  Header: ({ children, ...props }: LcSheetHeaderProps): Html => (
    <header {...attributes({ data: { slot: "sheet-header" } }, props)}>{children}</header>
  ),

  /** Goes in the header: the x every sheet closes from, an icon button that closes it as data-lc-dialog-close does. */
  Close: ({ label, ...given }: LcSheetCloseProps): Html => (
    <LcIconButton
      label={label}
      icon="x-mark"
      {...merge(
        { class: "lc-sheet-close", data: { slot: "sheet-close", lc_dialog_close: "" } },
        given,
      )}
    />
  ),

  /** A bar under the content that stays while it scrolls. */
  Footer: ({ children, ...props }: LcSheetFooterProps): Html => (
    <footer {...attributes({ data: { slot: "sheet-footer" } }, props)}>{children}</footer>
  ),
}

type SheetOptions = {
  detents?: string | string[]
  size?: string | null
  open?: boolean
  edge?: string | null
  pageUrl?: string | null
  keepInFrame?: boolean
  /** false leaves the sheet's controller off for the caller to attach. */
  controller?: boolean
}

/** The sheet's own element, a <dialog>: sheetDialog, which LcDialog builds on. */
export function sheetDialog(sheet: SheetOptions, attrs: Attrs, content: Child): Html {
  const { size: given, open, edge, pageUrl, keepInFrame } = sheet
  const detents = ([] as string[]).concat(sheet.detents ?? "fit").join(" ")
  const aria = merge({}, attrs).aria as Attrs | undefined
  if (blank(aria?.label) && blank(aria?.labelledby))
    throw new TypeError("a sheet needs a name: aria-label or aria-labelledby")
  if (edge && detents !== "fit") throw new TypeError("a drawer has no detents; drop detents")
  if (!open && (pageUrl || keepInFrame))
    throw new TypeError("pageUrl and keepInFrame are for a sheet that arrives open")
  const size = given ?? (edge ? "sm" : null)
  const classes = [
    "lc-sheet",
    edge ? `lc-sheet--${edge}` : null,
    size ? lcClass("lc-dialog", size) : null,
  ]
  const data = {
    slot: "sheet",
    controller: sheet.controller === false ? null : "lc-sheet",
    lc_sheet_detents: detents,
    lc_sheet_open: open ? true : null,
    lc_sheet_page_url: pageUrl,
    lc_sheet_keep_in_frame: keepInFrame ? true : null,
  }
  const grabber =
    detents === "medium large" ? (
      <button
        type="button"
        aria-label={t("lostcoords.ui.sheet.expand")}
        aria-expanded="false"
        data-slot="sheet-grabber"
        data-expand-label={t("lostcoords.ui.sheet.expand")}
        data-collapse-label={t("lostcoords.ui.sheet.collapse")}
      />
    ) : null
  return (
    <dialog {...attributes({ class: classes, data }, attrs)}>
      {grabber}
      {content}
    </dialog>
  )
}

/** A modal dialog whose content is yours, header and all: on phones a sheet on the bottom edge that a swipe down dismisses, from sm up a dialog. */
function Sheet({ children, ...props }: LcSheetProps): Html {
  const [options, rest] = parse("sheet", "LcSheet", props)
  const body = children == null ? null : collect(children, "LcSheet", sheetParts).all
  return sheetDialog(options, rest, body)
}

export const LcSheet = Object.assign(scoped(Sheet), {
  Header: part<LcSheetHeaderProps>("LcSheet", "Header"),
  Close: part<LcSheetCloseProps>("LcSheet", "Close"),
  Footer: part<LcSheetFooterProps>("LcSheet", "Footer"),
})
