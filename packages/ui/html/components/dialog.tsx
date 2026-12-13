/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, flat, lcClass, merge } from "../attributes.ts"
import type { DialogProps } from "../generated/types.ts"
import { type Child, Fragment, Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel, present } from "../support.tsx"
import { t } from "../translate.ts"
import { lcButton as button } from "./button.tsx"
import { glassClasses } from "./glass.tsx"
import { lcIcon as iconComponent } from "./icon.tsx"

type Lazy = Child | ((builder?: never) => Child)
const resolve = (content?: Lazy): Child => (typeof content === "function" ? content() : content)
const blank = (value: unknown) => value == null || value === false || value === ""

/** The classes of an icon button alone, as lc_icon_button_classes writes them. */
function iconButtonClasses(look: Record<string, unknown>, quiet: boolean): string {
  const [{ size, icon_size: iconSize, shape, variant, tone, elevated }] = parse(
    "icon_button",
    "lc_icon_button",
    look,
  )
  if (elevated && variant === "glass")
    throw new TypeError(
      "elevated: lifts a button off what is behind it; a glass one already floats",
    )
  const iconStep = iconSize ?? size
  const classes = lcClass(
    "lc-icon-button",
    variant,
    tone === "default" ? null : tone,
    size,
    iconStep === size ? null : `icon-${iconStep}`,
    shape === "round" ? null : shape,
    elevated ? "elevated" : null,
    quiet ? "quiet" : null,
  )
  return [classes, variant === "glass" ? glassClasses("bar") : null].filter(Boolean).join(" ")
}

/** Parts::Sheet#close: the sheet's close button, an icon button with an x-mark. */
function sheetClose(label: string, given: Attrs): Html {
  const { size, ...rest } = merge(
    { size: "sm", class: "lc-sheet-close", data: { slot: "sheet-close", lc_dialog_close: "" } },
    given,
  ) as Attrs
  const classes = iconButtonClasses({ size }, false)
  if (blank(label)) throw new TypeError("lc_icon_button requires a nonblank accessible label")
  return (
    <button
      {...flat(
        merge(
          { type: "button", class: classes, aria: { label }, data: { slot: "icon-button" } },
          rest,
        ),
      )}
    >
      {iconComponent({ name: "x-mark" })}
    </button>
  )
}

/** The builder lc_dialog yields: footer, close, and trigger for your own opener. */
class DialogBuilder {
  renderedTrigger: Html | null = null
  readonly wiring: Attrs
  readonly signatures = { close: ["label"] }
  constructor(id: string) {
    this.wiring = { aria: { haspopup: "dialog", controls: id }, data: { lc_dialog_open: id } }
  }

  /** The row of actions at the end of the dialog. */
  footer = (props: Attrs = {}, content?: Lazy): Html => (
    <div {...attributes({ data: { slot: "dialog-footer" } }, props)}>{resolve(content)}</div>
  )

  /** A button that closes the dialog: "Cancel" unless given a label. */
  close = (props: Attrs = {}, content?: Lazy): Html => {
    const { label, ...options } = props
    return button(
      merge(
        { variant: "secondary", data: { lc_dialog_close: "", slot: "dialog-close" } },
        options,
      ) as Attrs,
      resolve(content) ?? ((label as string) || t("lostcoords.ui.dialog.cancel")),
    )
  }

  /** Renders your own trigger: the function gets the attributes that wire an element to open the dialog, ready to spread. */
  trigger = (props: Attrs = {}, content?: (attributes: Record<string, string>) => Child): null => {
    if (typeof content !== "function")
      throw new TypeError("trigger needs a block that renders the trigger element")
    this.renderedTrigger = new Html(
      h("", null, content(flat(merge(props, {}, this.wiring)))).toString(),
    )
    return null
  }
}

export type { DialogBuilder }

/** The dialog's own element, a sheet; the sheet's checks (lc_sheet_dialog). */
function sheetDialog(sheet: Record<string, any>, attrs: Attrs, content: Child): Html {
  const { size: given, open, edge, page_url: pageUrl, keep_in_frame: keepInFrame } = sheet
  const detents = ([] as string[]).concat(sheet.detents).join(" ")
  const normalized = merge({}, attrs)
  const aria = normalized.aria as Attrs | undefined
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
    controller: "lc-sheet",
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

/** A modal dialog with a title, a close button and the button that opens it. On phones it is a sheet. */
export function lcDialog(
  props: DialogProps,
  content?: Child | ((builder: DialogBuilder) => Child),
): Html {
  const [options, rest] = parse("dialog", "lc_dialog", props)
  const {
    id,
    title,
    description,
    label,
    trigger,
    trigger_variant: triggerVariant,
    trigger_size: triggerSize,
    icon,
    variant,
    anchored,
    detents,
    open,
    edge,
    page_url: pageUrl,
    keep_in_frame: keepInFrame,
    close_label: closeLabel,
    title_align: titleAlign,
    side,
    align,
    trigger_attributes: triggerAttributes,
  } = options
  let { size } = options
  lcLabel(id, "id")
  lcLabel(title, "title")
  if (anchored && variant === "context")
    throw new TypeError("a context dialog is anchored already; drop anchored:")
  if ((side || align) && !(variant === "context" || anchored))
    throw new TypeError("side: and align: place a context or anchored dialog")
  if (edge && (anchored || variant === "context"))
    throw new TypeError("a drawer is a modal dialog; drop variant: :context and anchored:")
  if (variant === "modal") size ??= edge ? "sm" : "md"
  const parts = new DialogBuilder(id)
  const body = typeof content === "function" ? content(parts) : content
  const noTrigger = trigger === false
  if (noTrigger && parts.renderedTrigger)
    throw new TypeError("dialog.trigger can't be used with trigger: false")
  if (noTrigger && triggerAttributes && Object.keys(triggerAttributes).length)
    throw new TypeError("trigger: false renders no trigger; drop trigger_attributes:")
  if (trigger === "icon" && !present(icon)) throw new TypeError("trigger: :icon needs an icon:")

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
      {sheetClose(closeLabel || t("lostcoords.ui.dialog.close", { title }), {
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
    { detents, size, open, edge, page_url: pageUrl, keep_in_frame: keepInFrame },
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
      opener = button(
        { variant: triggerVariant ?? "secondary", size: triggerSize, icon, ...flat(wiring) },
        label,
      )
    else {
      const glyph = trigger instanceof Html ? trigger : iconComponent({ name: icon })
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
