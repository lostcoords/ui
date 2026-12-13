/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass, merge } from "../attributes.ts"
import type {
  SheetClosePartProps,
  SheetFooterPartProps,
  SheetHeaderPartProps,
  SheetProps,
} from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { captureContent } from "../support.tsx"
import { t } from "../translate.ts"
import { lcIconButton } from "./icon_button.tsx"

type Lazy = Child | (() => Child)
const blank = (value: unknown) => value == null || value === false || value === ""

/** The builder lc_sheet yields: a header and a footer that stay pinned while the content scrolls, and the close button. */
export class SheetBuilder {
  readonly signatures = { close: ["label"] }
  private resolve = (content?: Lazy): Child => (typeof content === "function" ? content() : content)

  header = (props: SheetHeaderPartProps = {}, content?: Lazy): Html => (
    <header {...attributes({ data: { slot: "sheet-header" } }, props)}>
      {this.resolve(content)}
    </header>
  )

  /** Goes in the header: the x every sheet closes from, an icon button that closes it as data-lc-dialog-close does. */
  close = (props: SheetClosePartProps): Html => {
    const { label, ...given } = props
    return lcIconButton({
      label: label as string,
      icon: "x-mark",
      ...merge(
        { class: "lc-sheet-close", data: { slot: "sheet-close", lc_dialog_close: "" } },
        given,
      ),
    })
  }

  footer = (props: SheetFooterPartProps = {}, content?: Lazy): Html => (
    <footer {...attributes({ data: { slot: "sheet-footer" } }, props)}>
      {this.resolve(content)}
    </footer>
  )
}

type SheetOptions = {
  detents?: string | string[]
  size?: string | null
  open?: boolean
  edge?: string | null
  page_url?: string | null
  keep_in_frame?: boolean
  /** false leaves the sheet's controller off for the caller to attach. */
  controller?: boolean
}

/** The sheet's own element, a <dialog>: lc_sheet_dialog, which lc_dialog builds on. */
export function sheetDialog(sheet: SheetOptions, attrs: Attrs, content: Child): Html {
  const { size: given, open, edge, page_url: pageUrl, keep_in_frame: keepInFrame } = sheet
  const detents = ([] as string[]).concat(sheet.detents ?? "fit").join(" ")
  const aria = merge({}, attrs).aria as Attrs | undefined
  if (blank(aria?.label) && blank(aria?.labelledby))
    throw new TypeError("a sheet needs a name: aria: { label: } or aria: { labelledby: }")
  if (edge && detents !== "fit") throw new TypeError("a drawer has no detents; drop detents:")
  if (!open && (pageUrl || keepInFrame))
    throw new TypeError("page_url: and keep_in_frame: are for a sheet that arrives open:")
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
export function lcSheet(
  props: SheetProps,
  content?: Child | ((builder: SheetBuilder) => Child),
): Html {
  const [options, rest] = parse("sheet", "lc_sheet", props)
  const body = content == null ? null : captureContent(content, new SheetBuilder())
  return sheetDialog(options, rest, body)
}
