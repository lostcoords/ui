/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
// What LcMenu, LcPopover and LcSplitButton share: a trigger and the panel it opens in the top layer, in a host marked data-lc-menu or data-lc-popover.
import { type Attrs, attributes, flat, merge } from "../attributes.ts"
import type { LcButtonProps, LcPopoverTriggerProps } from "../generated/types.ts"
import { type Child, Html, h, nothing, render } from "../jsx.ts"
import { pieceAttrs, rootAttrs } from "../root.ts"
import { collect, lcLabel } from "../support.tsx"
import { LcButton } from "./button.tsx"
import { glassClasses } from "./glass.tsx"
import { LcIcon } from "./icon.tsx"
import { iconButtonRoot } from "./icon_button.tsx"

/** How each kind of panel is marked: the host carries the mark. A button whose aria-controls names the panel opens it, so the trigger carries nothing else. */
export const WIRING = {
  menu: {
    role: "menu",
    class: "lc-menu",
    host: { lc_menu: "" },
  },
  popover: {
    role: "dialog",
    class: "lc-popover",
    host: { lc_popover: "" },
  },
} as const

export type PanelKind = keyof typeof WIRING

/** The default trigger, a function of the panel's wiring. */
export type DefaultTrigger = (wiring: Attrs) => Child

/** What LcMenu and LcPopover collect: Trigger renders your own element as the trigger, in place of the default one. */
class PanelParts {
  renderedTrigger: Html | null = null
  constructor(private readonly wiring: Attrs) {}

  /** Renders your own trigger: its children, or a function of the attributes that wire an element to the panel, ready to spread. */
  Trigger = ({ children, ...props }: LcPopoverTriggerProps): Html => {
    const wired = flat(merge(props, {}, this.wiring))
    // collect hands a function child over in a list.
    const given = Array.isArray(children) && children.length === 1 ? children[0] : children
    this.renderedTrigger = new Html(
      render(typeof given === "function" ? given(wired) : (given as Child)),
    )
    return nothing
  }
}

/** The default trigger as a function of the panel's wiring, or null for trigger={false}. variant: null, when the caller asked for none, is a secondary button or a quiet ghost icon. */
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
      return (
        <LcButton
          variant={(variant ?? "secondary") as LcButtonProps["variant"]}
          size={size as LcButtonProps["size"]}
          {...(chevron ? { icon: "chevron-down", iconPosition: "end" } : {})}
          {...wiring}
        >
          {label}
        </LcButton>
      )
    return (
      <button
        {...attributes(
          {
            ...iconButtonRoot({ size, variant }, variant == null),
            type: "button",
            aria: { label },
          },
          wiring,
        )}
      >
        {custom ? (trigger as Html) : <LcIcon name={icon} />}
      </button>
    )
  }
}

type PanelOptions = {
  owner: string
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
  content?: Child
}

/** The trigger and the panel. Without a default trigger only the panel renders, for a caller that marks an element around it and wires its own triggers. */
export function panel(options: PanelOptions): Html {
  const { owner, id, label, kind, side, align, title, defaultTrigger, content } = options
  lcLabel(id, "id")
  lcLabel(label, "label")
  const standalone = defaultTrigger === null
  const triggerAttributes = options.triggerAttributes ?? {}
  if (standalone && Object.keys(triggerAttributes).length > 0)
    throw new TypeError("trigger={false} renders no trigger")
  const marks = WIRING[kind]
  const role = marks.role
  const wiring = {
    id: `${id}-trigger`,
    aria: { haspopup: role, expanded: false, controls: id },
  }
  const parts = new PanelParts(wiring)
  const body = collect(content, owner, { Trigger: parts.Trigger }).all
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
  }
  const defaults = {
    class: `${marks.class} ${glassClasses("menu")}`,
    data: { side, align },
  }
  const heading = title ? (
    <h2 {...rootAttrs("heading", { size: "subheading" }, {}, { id: `${id}-title` })}>{title}</h2>
  ) : null
  const own = standalone
    ? merge(options.panelAttributes, options.attributes)
    : options.panelAttributes
  const box = (
    <div {...pieceAttrs("panel", "panel", {}, own, defaults, required)}>
      {heading}
      {body}
    </div>
  )
  if (standalone) return box
  return (
    <div
      {...pieceAttrs("panel", "host", {}, options.attributes, undefined, {
        data: { ...marks.host, ...(options.hostData ?? {}) },
      })}
    >
      {trigger}
      {box}
    </div>
  )
}
