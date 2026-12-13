/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass } from "../attributes.ts"
import type {
  LcPickerPanelBodyProps,
  LcPickerPanelFooterProps,
  LcPickerPanelProps,
  LcPickerPanelSearchProps,
  LcPickerPanelTabsProps,
} from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { collect, lcLabel, part as partOf, scoped } from "../support.tsx"
import { glassClasses } from "./glass.tsx"
import { sheetDialog } from "./sheet.tsx"

const element = (
  tag: string,
  name: string,
  { children, ...props }: object & { children?: Child },
): Html =>
  h(tag, attributes({ data: { slot: `picker-panel-${name}` } }, props as Attrs), children as Child)

/** What LcPickerPanel collects: a Search field, Tabs, the scrolling Body and a Footer, in the order they are placed. */
const pickerPanelParts = {
  Search: (props: LcPickerPanelSearchProps): Html => element("div", "search", props),
  Tabs: (props: LcPickerPanelTabsProps): Html => element("div", "tabs", props),
  Body: (props: LcPickerPanelBodyProps): Html => element("div", "body", props),
  Footer: (props: LcPickerPanelFooterProps): Html => element("footer", "footer", props),
}

/** The panel a picker opens: a search field over tabs over a scrolling body of options, in a modal dialog. */
function PickerPanel({ children, ...props }: LcPickerPanelProps): Html {
  const [{ id, label, size }, rest] = parse("picker_panel", "LcPickerPanel", props)
  lcLabel(id, "id")
  lcLabel(label, "label")
  const body = collect(children, "LcPickerPanel", pickerPanelParts).all
  const defaults = {
    class: [lcClass("lc-picker-panel", size === "md" ? null : size), glassClasses("picker")],
    data: { slot: "picker-panel", side: "bottom", align: "start" },
  }
  const [sheet, attrs] = parse(
    "sheet",
    "LcSheet",
    attributes(defaults, rest, { id, aria: { label } }) as Attrs,
  )
  return sheetDialog(sheet, attrs, body)
}

export const LcPickerPanel = Object.assign(scoped(PickerPanel), {
  Search: partOf<LcPickerPanelSearchProps>("LcPickerPanel", "Search"),
  Tabs: partOf<LcPickerPanelTabsProps>("LcPickerPanel", "Tabs"),
  Body: partOf<LcPickerPanelBodyProps>("LcPickerPanel", "Body"),
  Footer: partOf<LcPickerPanelFooterProps>("LcPickerPanel", "Footer"),
})
