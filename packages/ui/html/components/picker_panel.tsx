/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass } from "../attributes.ts"
import type {
  PickerPanelBodyPartProps,
  PickerPanelFooterPartProps,
  PickerPanelProps,
  PickerPanelSearchPartProps,
  PickerPanelTabsPartProps,
} from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { captureContent, lcLabel } from "../support.tsx"
import { glassClasses } from "./glass.tsx"
import { sheetDialog } from "./sheet.tsx"

type Part<P> = (props?: P, content?: Child | (() => Child)) => Html

/** The builder lc_picker_panel yields: a search field, tabs, the scrolling body and a footer, in the order they are called. */
export class PickerPanelBuilder {
  readonly signatures = {}

  search: Part<PickerPanelSearchPartProps> = (props = {}, content) =>
    this.part("div", "search", props, content)
  tabs: Part<PickerPanelTabsPartProps> = (props = {}, content) =>
    this.part("div", "tabs", props, content)
  body: Part<PickerPanelBodyPartProps> = (props = {}, content) =>
    this.part("div", "body", props, content)
  footer: Part<PickerPanelFooterPartProps> = (props = {}, content) =>
    this.part("footer", "footer", props, content)

  private part(tag: string, name: string, props: Attrs, content?: Child | (() => Child)): Html {
    return h(
      tag,
      attributes({ data: { slot: `picker-panel-${name}` } }, props),
      captureContent(content ?? null, undefined as never),
    )
  }
}

/** The panel a picker opens: a search field over tabs over a scrolling body of options, in a modal dialog. */
export function lcPickerPanel(
  props: PickerPanelProps,
  content?: (builder: PickerPanelBuilder) => Child,
): Html {
  const [{ id, label, size }, rest] = parse("picker_panel", "lc_picker_panel", props)
  lcLabel(id, "id")
  lcLabel(label, "label")
  const body = typeof content === "function" ? content(new PickerPanelBuilder()) : null
  const defaults = {
    class: [lcClass("lc-picker-panel", size === "md" ? null : size), glassClasses("picker")],
    data: { slot: "picker-panel", side: "bottom", align: "start" },
  }
  const [sheet, attrs] = parse(
    "sheet",
    "lc_sheet",
    attributes(defaults, rest, { id, aria: { label } }) as Attrs,
  )
  return sheetDialog(sheet, attrs, body)
}
