/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, flat, lcClass, merge } from "../attributes.ts"
import type { LcCopyButtonProps } from "../generated/types.ts"
import { type Child, type Html, h, raw } from "../jsx.ts"
import { parse } from "../spec.ts"
import { t } from "../translate.ts"
import { buttonRoot } from "./button.tsx"
import { glyphOf } from "./icon.tsx"
import { iconButtonClasses } from "./icon_button.tsx"

/** Its icons, one per state, drawn in one <svg>: the stylesheet shows the state's. */
const ICONS: Record<string, string> = {
  idle: "document-duplicate",
  copied: "check",
  error: "arrow-path",
}
const SHARE_ICON = "arrow-up-on-square"
const SHARE_KEYS = ["title", "text", "url"]

/** One <svg> with each state's icon in it, its paths marked with their state. A share button's resting icon is the share sheet's, unless icon names another. */
function copyIcon(share: Attrs | null, icon: string | null): Html {
  const names = { ...ICONS, idle: icon || (share ? SHARE_ICON : (ICONS.idle as string)) }
  const glyphs = Object.entries(names).map(([state, name]) => [state, glyphOf(name)] as const)
  const body = glyphs
    .map(([state, glyph]) => glyph.body.replaceAll("<path ", `<path data-copy-state="${state}" `))
    .join("")
  const first = (glyphs[0] as readonly [string, ReturnType<typeof glyphOf>])[1]
  return <svg {...flat({ ...first.attributes, class: "lc-icon" })}>{raw(body)}</svg>
}

/** What navigator.share takes: a title, a text and a URL, at least a text or a URL. */
function shareData(share: unknown): Record<string, string> {
  if (share == null || typeof share !== "object" || Array.isArray(share))
    throw new TypeError("LcCopyButton: share must be an object of title, text and url")
  const unknown = Object.keys(share).filter((key) => !SHARE_KEYS.includes(key))
  if (unknown.length)
    throw new TypeError(
      `LcCopyButton: unknown share keys ${unknown.join(", ")}; share takes title, text and url`,
    )
  const data = Object.fromEntries(
    Object.entries(share as Record<string, unknown>)
      .map(([key, value]) => [key, String(value ?? "")] as const)
      .filter(([, value]) => value.trim() !== ""),
  )
  if (!data.url && !data.text)
    throw new TypeError("LcCopyButton: share needs a nonblank url or text")
  return data
}

/** Copies a value or an element's text, and says so for two seconds. */
export function LcCopyButton({ label: given, ...props }: LcCopyButtonProps): Html {
  const [options, rest] = parse("copy_button", "LcCopyButton", props)
  const {
    value: givenValue,
    source,
    copiedLabel,
    copiedStatus,
    errorLabel,
    resetAfter,
    iconOnly,
    iconOnlyUntil,
    icon,
    block,
    keepLabel,
    size,
    buttonAttributes,
  } = options
  let { variant } = options
  const share = options.share == null ? null : shareData(options.share)
  let value = givenValue
  if (share && value == null && source == null) value = share.url ?? share.text
  if ((value == null) === (source == null))
    throw new TypeError("LcCopyButton needs either value or source")
  if (source != null && String(source).trim() === "")
    throw new TypeError("LcCopyButton: source must be a nonblank element ID")
  if (typeof resetAfter !== "number" || !Number.isFinite(resetAfter) || resetAfter <= 0)
    throw new TypeError("LcCopyButton: resetAfter must be a positive number of milliseconds")
  if (block && (iconOnly || iconOnlyUntil))
    throw new TypeError(
      "LcCopyButton: block fills the row with a labelled button; an iconOnly button keeps its size",
    )
  if (keepLabel && iconOnly)
    throw new TypeError(
      "LcCopyButton: keepLabel keeps a visible label; an iconOnly button has none",
    )
  if (iconOnly && iconOnlyUntil)
    throw new TypeError(
      "LcCopyButton: iconOnlyUntil shows an icon below a breakpoint; iconOnly is an icon at every width",
    )

  const label =
    given ?? t(share ? "lostcoords.ui.copy_button.share" : "lostcoords.ui.copy_button.label")
  const onlyIcon = iconOnly === true
  variant ??= onlyIcon ? "ghost" : "secondary"
  const look = onlyIcon
    ? { class: iconButtonClasses({ size, variant }), data: { slot: "icon-button" } }
    : buttonRoot({ variant, tone: "default", size, block })
  const button = merge(merge(look, { type: "button", aria: { label } }), buttonAttributes, {
    type: "button",
  })
  const ariaLabel = (button.aria as Attrs | undefined)?.label
  if (ariaLabel == null || String(ariaLabel).trim() === "")
    throw new TypeError("LcCopyButton requires a nonblank accessible label")

  const content = onlyIcon ? (
    <span aria-hidden="true" data-slot="copy-content">
      {copyIcon(share, icon)}
    </span>
  ) : (
    <span
      {...flat({
        aria: { hidden: true },
        data: {
          slot: "copy-content",
          icon: "inline-start",
          idle: label,
          copied: keepLabel ? null : copiedLabel,
          error: keepLabel ? null : errorLabel,
        },
      })}
    >
      <span data-slot="copy-label">
        {copyIcon(share, icon)}
        <span data-slot="copy-text">{label}</span>
      </span>
    </span>
  )
  const status = (
    <span
      {...flat({
        class: "lc-sr-only",
        role: "status",
        aria: { atomic: true },
        data: {
          lc_copy_status: "",
          copied: copiedStatus || copiedLabel,
          error: t("lostcoords.ui.copy_button.error"),
        },
      })}
    ></span>
  )
  const root = {
    class: lcClass(
      "lc-copy",
      block ? "block" : null,
      iconOnlyUntil ? `icon-until-${iconOnlyUntil}` : null,
    ),
    data: {
      slot: "copy",
      state: "idle",
      lc_copy_value: value,
      lc_copy_source: source,
      lc_copy_share: share,
      lc_copy_reset_after: resetAfter,
    },
  }
  // Where the clipboard refuses, the kit shows the text here, selected, to copy by hand. A source: is on the page already.
  const fallback: Child =
    source == null ? (
      <input
        {...flat({
          type: "text",
          readonly: true,
          hidden: true,
          autocomplete: "off",
          spellcheck: "false",
          class: lcClass("lc-input", size === "md" ? null : size),
          aria: { label: t("lostcoords.ui.copy_button.fallback") },
          data: { slot: "copy-fallback" },
        })}
      />
    ) : null
  return (
    <span {...attributes(root, rest)}>
      {fallback}
      <button {...flat(button)}>{content}</button>
      {status}
    </span>
  )
}
