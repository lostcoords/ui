/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes } from "../attributes.ts"
import type { TabsPanelPartProps, TabsProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"

type Panel = { value: string; label: Child; content: Child; attributes: Attrs }

/** The builder lc_tabs yields: each panel adds a tab and its panel. */
export class TabsBuilder {
  readonly panels: Panel[] = []
  readonly signatures = { panel: ["label"] }

  /** Records a panel; lcTabs() renders the tab list and panels after the content ran. */
  panel = (props: TabsPanelPartProps, content?: Child | ((builder?: never) => Child)): null => {
    const { label, ...given } = props
    const [{ value }, rest] = parse("tabs", "panel", given)
    const name = String(value ?? label)
    if (label == null || label === "") throw new TypeError("tab label must not be blank")
    if (this.panels.some((panel) => panel.value === name))
      throw new TypeError(`duplicate tab value: ${name}`)
    this.panels.push({
      value: name,
      label: label as Child,
      content: typeof content === "function" ? content() : content,
      attributes: rest,
    })
    return null
  }
}

/** Panels of one view behind a row of tabs. Arrow keys move between tabs and select as they go. */
export function lcTabs(props: TabsProps, content?: (builder: TabsBuilder) => Child): Html {
  const [{ id, label, value, tab_param: tabParam, list_attributes: listAttributes }, rest] = parse(
    "tabs",
    "lc_tabs",
    props,
  )
  lcLabel(id, "id")
  lcLabel(label, "label")
  const builder = new TabsBuilder()
  if (typeof content === "function") content(builder)
  const { panels } = builder
  if (panels.length === 0) throw new TypeError("lc_tabs needs at least one panel")
  if (tabParam != null) lcLabel(tabParam, "tab_param")
  const selected = String(value ?? (panels[0] as Panel).value)
  if (!panels.some((panel) => panel.value === selected))
    throw new TypeError(`value: ${JSON.stringify(selected)} names no panel`)

  const list = (
    <div
      {...attributes(
        {
          class: "lc-toggle-group lc-toggle-group--segmented",
          data: { slot: "tabs-list", lc_selected: "" },
        },
        listAttributes ?? {},
        { role: "tablist", aria: { label } },
      )}
    >
      {panels.map((panel, index) => {
        const active = panel.value === selected
        return (
          <button
            {...attributes({
              type: "button",
              role: "tab",
              id: `${id}-${index}-tab`,
              tabindex: active ? 0 : -1,
              aria: { selected: active, controls: `${id}-${index}-panel` },
              data: { slot: "tabs-trigger", value: panel.value },
            })}
          >
            {panel.label}
          </button>
        )
      })}
    </div>
  )
  const rendered = panels.map((panel, index) => {
    const defaults = {
      role: "tabpanel",
      id: `${id}-${index}-panel`,
      tabindex: 0,
      hidden: panel.value !== selected,
      aria: { labelledby: `${id}-${index}-tab` },
      data: { slot: "tabs-panel" },
    }
    return <div {...attributes(defaults, panel.attributes)}>{panel.content}</div>
  })
  return (
    <div
      {...attributes(
        {
          id,
          class: "lc-tabs",
          data: { slot: "tabs", controller: "lc-tabs", lc_tabs_param: tabParam },
        },
        rest,
      )}
    >
      {list}
      {rendered}
    </div>
  )
}
