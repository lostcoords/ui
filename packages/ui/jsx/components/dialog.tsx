/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, flat, merge } from "../attributes.ts"
import type {
  LcDialogCloseProps,
  LcDialogFooterProps,
  LcDialogProps,
  LcDialogTriggerProps,
} from "../generated/types.ts"
import { type Child, Fragment, Html, h, nothing, render } from "../jsx.ts"
import { parse } from "../spec.ts"
import { collect, lcLabel, part, present, scoped } from "../support.tsx"
import { t } from "../translate.ts"
import { LcButton } from "./button.tsx"
import { LcIcon } from "./icon.tsx"
import { iconButtonClasses } from "./icon_button.tsx"
import { sheetDialog, sheetParts } from "./sheet.tsx"

/** What LcDialog collects: Footer, Close, and Trigger for your own opener. */
class DialogParts {
  renderedTrigger: Html | null = null
  readonly wiring: Attrs
  constructor(id: string) {
    this.wiring = { aria: { haspopup: "dialog", controls: id }, data: { lc_dialog_open: id } }
  }

  /** The row of actions at the end of the dialog. */
  Footer = ({ children, ...props }: LcDialogFooterProps): Html => (
    <div {...attributes({ data: { slot: "dialog-footer" } }, props)}>{children}</div>
  )

  /** A button that closes the dialog: "Cancel" unless given a label. */
  Close = ({ label, ...options }: LcDialogCloseProps): Html => (
    <LcButton
      {...merge(
        { variant: "secondary", data: { lc_dialog_close: "", slot: "dialog-close" } },
        options,
      )}
    >
      {label || t("lostcoords.ui.dialog.cancel")}
    </LcButton>
  )

  /** Renders your own trigger: its children, or a function of the attributes that wire an element to open the dialog, ready to spread. */
  Trigger = ({ children, ...props }: LcDialogTriggerProps): Html => {
    const wired = flat(merge(props, {}, this.wiring))
    // collect hands a function child over in a list.
    const given = Array.isArray(children) && children.length === 1 ? children[0] : children
    this.renderedTrigger = new Html(
      render(typeof given === "function" ? given(wired) : (given as Child)),
    )
    return nothing
  }
}

/** A modal dialog with a title, a close button and the button that opens it. On phones it is a sheet. */
function Dialog({ children, ...props }: LcDialogProps): Html {
  const [options, rest] = parse("dialog", "LcDialog", props)
  const {
    id,
    title,
    description,
    label,
    trigger,
    triggerVariant,
    triggerSize,
    icon,
    variant,
    anchored,
    detents,
    open,
    edge,
    pageUrl,
    keepInFrame,
    closeLabel,
    titleAlign,
    side,
    align,
    triggerAttributes,
  } = options
  let { size } = options
  lcLabel(id, "id")
  lcLabel(title, "title")
  if (anchored && variant === "context")
    throw new TypeError("a context dialog is anchored already; drop anchored")
  if ((side || align) && !(variant === "context" || anchored))
    throw new TypeError("side and align place a context or anchored dialog")
  if (edge && (anchored || variant === "context"))
    throw new TypeError('a drawer is a modal dialog; drop variant="context" and anchored')
  if (variant === "modal") size ??= edge ? "sm" : "md"
  const parts = new DialogParts(id)
  const body = collect(children, "LcDialog", {
    Footer: parts.Footer,
    Close: parts.Close,
    Trigger: parts.Trigger,
  }).all
  const noTrigger = trigger === false
  if (noTrigger && parts.renderedTrigger)
    throw new TypeError("a Trigger can't be used with trigger={false}")
  if (noTrigger && triggerAttributes && Object.keys(triggerAttributes).length)
    throw new TypeError("trigger={false} renders no trigger; drop triggerAttributes")
  if (trigger === "icon" && !present(icon)) throw new TypeError('trigger="icon" needs an icon')

  const header = (
    <header
      {...flat({
        data: { slot: "dialog-header", align: titleAlign === "center" ? "center" : null },
      })}
    >
      <div>
        <h2 id={`${id}-title`} class="lc-heading lc-heading--subheading" data-slot="dialog-title">
          {title}
        </h2>
        {present(description) ? (
          <p
            id={`${id}-description`}
            class="lc-text lc-text--small lc-text--muted"
            data-slot="dialog-description"
          >
            {description}
          </p>
        ) : null}
      </div>
      {sheetParts.Close({
        label: closeLabel || t("lostcoords.ui.dialog.close", { title }),
        size: "sm",
        data: { slot: "dialog-dismiss" },
      })}
    </header>
  )
  const placed = variant === "context" || anchored
  const look =
    variant === "context"
      ? "lc-dialog lc-dialog--context"
      : anchored
        ? "lc-dialog lc-dialog--anchored"
        : null
  const defaults = {
    class: look,
    aria: { describedby: present(description) ? `${id}-description` : null },
    data: { slot: "dialog", lc_dialog_context: placed ? "" : null, side, align },
  }
  const required = { id, aria: { labelledby: `${id}-title` } }
  const panel = sheetDialog(
    { detents, size, open, edge, pageUrl, keepInFrame },
    merge(defaults, rest, required),
    <div data-slot="dialog-content">
      {header}
      <div data-slot="dialog-body">{body}</div>
    </div>,
  )
  if (noTrigger) return panel

  let opener: Child = parts.renderedTrigger
  if (!opener) {
    lcLabel(label, "label")
    const wiring = merge(
      merge({ data: { slot: "dialog-trigger" } }, triggerAttributes ?? {}),
      {},
      parts.wiring,
    )
    if (trigger === "button")
      opener = (
        <LcButton
          variant={triggerVariant ?? "secondary"}
          size={triggerSize}
          icon={icon}
          {...flat(wiring)}
        >
          {label}
        </LcButton>
      )
    else {
      const glyph = trigger instanceof Html ? trigger : <LcIcon name={icon as string} />
      const classes = iconButtonClasses(
        { size: triggerSize, variant: triggerVariant },
        triggerVariant == null,
      )
      opener = (
        <button
          {...flat(
            merge(
              { type: "button", class: classes, aria: { label }, data: { slot: "icon-button" } },
              wiring,
            ),
          )}
        >
          {glyph}
        </button>
      )
    }
  }
  return (
    <>
      {opener}
      {panel}
    </>
  )
}

export const LcDialog = Object.assign(scoped(Dialog), {
  Footer: part<LcDialogFooterProps>("LcDialog", "Footer"),
  Close: part<LcDialogCloseProps>("LcDialog", "Close"),
  Trigger: part<LcDialogTriggerProps>("LcDialog", "Trigger"),
})
