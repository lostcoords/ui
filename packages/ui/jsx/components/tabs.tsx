/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes } from "../attributes.ts"
import type { LcTabsPanelProps, LcTabsProps } from "../generated/types.ts"
import { type Child, type Html, h, nothing } from "../jsx.ts"
import { parse } from "../spec.ts"
import { collect, lcLabel, part, scoped } from "../support.tsx"

type Panel = { value: string; label: Child; content: Child; attributes: Attrs }

/** What LcTabs collects: each Panel adds a tab and its panel, which LcTabs renders after its parts ran. */
const tabsParts = (panels: Panel[]) => ({
  Panel: ({ children, label, ...props }: LcTabsPanelProps): Html => {
    const [{ value }, rest] = parse("tabs", "Panel", props)
    const name = String(value ?? label)
    if (label == null || label === "")
      throw new TypeError("LcTabs: a Panel's label must not be blank")
    if (panels.some((panel) => panel.value === name))
      throw new TypeError(`LcTabs: duplicate tab value ${name}`)
    panels.push({ value: name, label, content: children, attributes: rest })
    return nothing
  },
})

/** Panels (`<LcTabs.Panel>`) of one view behind a row of tabs. Arrow keys move between tabs and select as they go. */
function Tabs({ children, ...props }: LcTabsProps): Html {
  const [{ id, label, value, tabParam, listAttributes }, rest] = parse("tabs", "LcTabs", props)
  lcLabel(id, "id")
  lcLabel(label, "label")
  const panels: Panel[] = []
  collect(children, "LcTabs", tabsParts(panels))
  if (panels.length === 0) throw new TypeError("LcTabs needs at least one Panel")
  if (tabParam != null) lcLabel(tabParam, "tabParam")
  const selected = String(value ?? (panels[0] as Panel).value)
  if (!panels.some((panel) => panel.value === selected))
    throw new TypeError(`LcTabs: value ${JSON.stringify(selected)} names no Panel`)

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

export const LcTabs = Object.assign(scoped(Tabs), {
  Panel: part<LcTabsPanelProps>("LcTabs", "Panel"),
})
