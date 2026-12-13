/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
// What lc_menu, lc_popover and lc_split_button share (panel_helper.rb): a trigger and the panel it opens in the top layer, in a host marked data-lc-menu or data-lc-popover.
import { type Attrs, attributes, flat, merge } from "../attributes.ts"
import type { ButtonProps } from "../generated/types.ts"
import { type Child, Html, h, render } from "../jsx.ts"
import { lcLabel } from "../support.tsx"
import { lcButton } from "./button.tsx"
import { glassClasses } from "./glass.tsx"
import { lcIcon } from "./icon.tsx"
import { iconButtonClasses } from "./icon_button.tsx"

/** How each kind of panel is wired: the host carries the mark, the trigger and the panel are its targets, and the trigger's action toggles it. */
export const WIRING = {
  menu: {
    role: "menu",
    class: "lc-menu",
    host: { lc_menu: "" },
    trigger: { lc_menu_target: "trigger", action: "lc-menu#toggle" },
    panel: { lc_menu_target: "popover" },
  },
  popover: {
    role: "dialog",
    class: "lc-popover",
    host: { lc_popover: "" },
    trigger: { lc_popover_target: "trigger", action: "lc-popover#toggle" },
    panel: { lc_popover_target: "popover" },
  },
} as const

export type PanelKind = keyof typeof WIRING

/** The default trigger, a function of the panel's wiring. */
export type DefaultTrigger = (wiring: Attrs) => Child

/** The builder lc_menu and lc_popover yield: trigger renders your own element as the trigger, in place of the default one. */
export class PanelBuilder {
  renderedTrigger: Html | null = null
  constructor(private readonly wiring: Attrs) {}

  trigger = (props: Attrs = {}, content?: (attributes: Record<string, string>) => Child): null => {
    if (typeof content !== "function")
      throw new TypeError("trigger needs a block that renders the trigger element")
    this.renderedTrigger = new Html(render(content(flat(merge(props, {}, this.wiring)))))
    return null
  }
}

/** The default trigger as a function of the panel's wiring, or null for trigger: false. variant: null, when the caller asked for none, is a secondary button or a quiet ghost icon. */
export function panelTrigger(
  label: string,
  trigger: unknown,
  icon: string,
  variant: string | null,
  size: string,
  chevron = false,
): DefaultTrigger | null {
  if (trigger === false) return null
  const custom = trigger instanceof Html
  const kind = custom ? "custom" : trigger
  return (wiring) => {
    if (kind === "button")
      return lcButton(
        {
          variant: variant ?? "secondary",
          size,
          ...(chevron ? { icon: "chevron-down", icon_position: "end" } : {}),
          ...wiring,
        } as ButtonProps,
        label,
      )
    const classes = iconButtonClasses({ size, variant }, variant == null)
    return (
      <button
        {...attributes(
          { type: "button", class: classes, aria: { label }, data: { slot: "icon-button" } },
          wiring,
        )}
      >
        {custom ? (trigger as Html) : lcIcon({ name: icon })}
      </button>
    )
  }
}

type PanelOptions = {
  id: string
  label: string
  kind: PanelKind
  side: string
  align: string
  attributes: Attrs
  panelAttributes: Attrs
  defaultTrigger: DefaultTrigger | null
  title?: string | null
  triggerAttributes?: Attrs
  hostData?: Attrs
  content?: Child | ((builder: PanelBuilder) => Child)
}

/** The trigger and the panel. Without a default trigger only the panel renders, for a caller that marks an element around it and wires its own triggers. */
export function panel(options: PanelOptions): Html {
  const { id, label, kind, side, align, title, defaultTrigger, content } = options
  lcLabel(id, "id")
  lcLabel(label, "label")
  const standalone = defaultTrigger === null
  const triggerAttributes = options.triggerAttributes ?? {}
  if (standalone && Object.keys(triggerAttributes).length > 0)
    throw new TypeError("trigger: false renders no trigger")
  const marks = WIRING[kind]
  const role = marks.role
  const wiring = {
    id: `${id}-trigger`,
    aria: { haspopup: role, expanded: false, controls: id },
    data: marks.trigger,
  }
  const parts = new PanelBuilder(wiring)
  const body = typeof content === "function" ? content(parts) : content
  const trigger = standalone
    ? null
    : (parts.renderedTrigger ?? defaultTrigger(merge(triggerAttributes, {}, wiring)))
  const name = title
    ? { labelledby: `${id}-title` }
    : standalone
      ? { label }
      : { labelledby: `${id}-trigger` }
  const required = {
    id,
    role,
    popover: "manual",
    tabindex: role === "dialog" ? -1 : null,
    aria: name,
    data: marks.panel,
  }
  const defaults = {
    class: `lc-panel ${marks.class} ${glassClasses("menu")}`,
    data: { side, align },
  }
  const heading = title ? (
    <h2 id={`${id}-title`} class="lc-heading lc-heading--subheading">
      {title}
    </h2>
  ) : null
  const own = standalone
    ? merge(options.panelAttributes, options.attributes)
    : options.panelAttributes
  const box = (
    <div {...attributes(defaults, own, required)}>
      {heading}
      {body}
    </div>
  )
  if (standalone) return box
  return (
    <div
      {...attributes({ class: "lc-panel-host" }, options.attributes, {
        data: { ...marks.host, ...(options.hostData ?? {}) },
      })}
    >
      {trigger}
      {box}
    </div>
  )
}
