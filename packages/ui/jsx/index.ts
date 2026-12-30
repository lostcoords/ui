// @lostcoords/ui/jsx: the kit's markup in TypeScript, as JSX components named for their Ruby helpers
// (`lc_button` is `<LcButton>`) that write the same HTML the Ruby helper does (spec/cases holds both to it).

/**
 * htmx 4's swap styles, with the aliases it reads (`before`, `after`, `prepend`, `append`). An extension that
 * swaps in its own way (`handle_swap`) adds its style here:
 *
 *     declare module "@lostcoords/ui/jsx" {
 *       interface HtmxSwapStyles {
 *         "slide": true
 *       }
 *     }
 */
export interface HtmxSwapStyles {
  innerHTML: true
  outerHTML: true
  innerMorph: true
  outerMorph: true
  outerSync: true
  textContent: true
  beforebegin: true
  afterbegin: true
  beforeend: true
  afterend: true
  before: true
  after: true
  prepend: true
  append: true
  delete: true
  none: true
}

/** A swap style of htmx 4. */
export type HtmxSwapStyle = Extract<keyof HtmxSwapStyles, string>

/** A swap style, with or without modifiers, such as `"outerHTML transition:true"`. */
export type HtmxSwap = HtmxSwapStyle | `${HtmxSwapStyle} ${string}`

type HtmxMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "QUERY"

/** An attribute that htmx reads as the text "true" or "false". */
type HtmxBoolean = boolean | "true" | "false"

/**
 * The hx-* attributes of htmx 4 (4.0.2's list), as a component takes them. A value is checked where htmx reads a
 * fixed set (`hx-swap`, `hx-method`, `hx-boost`), and a props object refuses a name outside them (TypeScript checks
 * no hyphenated JSX name a component lacks). A flag such as `hx-preserve` takes `true`: htmx reads it by its
 * presence, so `false` would still set it.
 *
 * An app or a host adds what an extension reads by merging into it:
 *
 *     declare module "@lostcoords/ui/jsx" {
 *       interface HtmxAttributes {
 *         "hx-ext-thing"?: string
 *       }
 *     }
 *
 * It is declared here, not re-exported, because TypeScript merges only into the module that declares an interface.
 */
export interface HtmxAttributes {
  /** Issues a GET request to the URL and swaps the response. */
  "hx-get"?: string
  "hx-post"?: string
  "hx-put"?: string
  "hx-patch"?: string
  "hx-delete"?: string
  "hx-query"?: string
  /** The URL of a request whose method is `hx-method`. */
  "hx-action"?: string
  "hx-method"?: HtmxMethod | Lowercase<HtmxMethod>
  /** Which events trigger the request, such as `"click once"` or `"keyup changed delay:300ms"`. */
  "hx-trigger"?: string
  /** How the response goes into the target. */
  "hx-swap"?: HtmxSwap
  /** Where the response goes: a CSS selector, `this`, or `closest …`, `find …`, `next …`, `previous …`. */
  "hx-target"?: string
  /** Swaps the same response into each element that the selector matches. */
  "hx-targets"?: string
  /** The part of the response to swap. */
  "hx-select"?: string
  /** Elements of the response to swap into the page out of band. */
  "hx-select-oob"?: string
  /** Swaps this element of a response out of band: `true`, a swap style, or `style:selector`. */
  "hx-swap-oob"?: true | "true" | HtmxSwap | `${HtmxSwapStyle}:${string}`
  /** Inline JavaScript on an event: prefer `hx-on:click` and the other `hx-on:` names. */
  "hx-on"?: string
  /** Values to add to the request, as HCON or JSON text. */
  "hx-vals"?: string
  /** Headers to add to the request, as HCON or JSON text. */
  "hx-headers"?: string
  /** Request config, as HCON or JSON text. */
  "hx-config"?: string
  /** Other elements whose values go with the request. */
  "hx-include"?: string
  /** Pushes a URL into history after the request: `true`, `false`, or a URL. */
  "hx-push-url"?: HtmxBoolean | string
  /** Replaces the URL in history after the request: `true`, `false`, or a URL. */
  "hx-replace-url"?: HtmxBoolean | string
  "hx-encoding"?: "multipart/form-data" | "application/x-www-form-urlencoded"
  /** The elements that get the `htmx-request` class during the request. */
  "hx-indicator"?: string
  /** Turns links and forms into htmx requests. */
  "hx-boost"?: HtmxBoolean
  /** How requests of elements wait for each other: `drop`, `abort`, `replace`, `queue first`, … */
  "hx-sync"?: string
  /** A question to confirm before the request. */
  "hx-confirm"?: string
  /** A question whose answer goes in the HX-Prompt header. */
  "hx-prompt"?: string
  /** Runs HTML constraint validation before the request. */
  "hx-validate"?: HtmxBoolean
  /** The elements to disable during the request, as a selector. */
  "hx-disable"?: string
  /** No htmx on this element and its children. */
  "hx-ignore"?: true
  /** Keeps this element, by its id, across swaps. */
  "hx-preserve"?: true
  /** A morph swap leaves this element as it is. */
  "hx-morph-skip"?: true
  /** A morph swap changes this element's attributes, not its children. */
  "hx-morph-skip-children"?: true
  /** The element that a history restore swaps. */
  "hx-history-elt"?: true
  "hx-preload"?: string
  "hx-pending"?: string
  /** Swap behaviour for status codes; prefer `hx-status:404` and the other `hx-status:` names. */
  "hx-status"?: string
  "hx-sse:connect"?: string
  "hx-sse:close"?: string
  "hx-ws:connect"?: string
  "hx-ws:send"?: true | string
  "hx-head"?: string
  "hx-browser-indicator"?: HtmxBoolean
  "hx-ptag"?: string
  /** `false` keeps the page out of the history cache. */
  "hx-history"?: HtmxBoolean
  "hx-nonce"?: string
  /** A reactive expression of the hx-live extension. */
  "hx-live"?: string
  /** JavaScript to run on an event, as `hx-on:click` or `hx-on::after-request`. */
  [name: `hx-on:${string}`]: string | undefined
  /** A binding of the hx-live extension, such as `hx-live:text`. */
  [name: `hx-live:${string}`]: string | undefined
  /** The swap of a status code, such as `hx-status:404`. */
  [name: `hx-status:${string}`]: string | undefined
  /** An attribute that children inherit (`hx-target:inherited`), or that adds to an inherited one (`hx-vals:append`). */
  [name: `hx-${string}:inherited` | `hx-${string}:append`]: string | boolean | undefined
}

/**
 * An app can merge its logical image names into this interface to type-check LcImage's source.
 *
 *     declare module "@lostcoords/ui/jsx" {
 *       interface ImageSources {
 *         "logo.svg": true
 *       }
 *     }
 */
// biome-ignore lint/suspicious/noEmptyInterface: Apps augment this interface with their logical asset names.
export interface ImageSources {}

export type ImageSource = keyof ImageSources extends never
  ? string
  : Extract<keyof ImageSources, string>

export { type Attrs, attributes, classNames, flat, lcClass, merge } from "./attributes.ts"
export * from "./components/alert.tsx"
export * from "./components/app_header.tsx"
export * from "./components/avatar.tsx"
export * from "./components/avatar_badge.tsx"
export * from "./components/avatar_stack.tsx"
export * from "./components/avatar_upload.tsx"
export * from "./components/badge.tsx"
export * from "./components/breadcrumb.tsx"
export * from "./components/button.tsx"
export * from "./components/card.tsx"
export * from "./components/carousel.tsx"
export * from "./components/checkbox.tsx"
export * from "./components/choice.tsx"
export * from "./components/choice_group.tsx"
export * from "./components/code_block.tsx"
export * from "./components/collapsible.tsx"
export * from "./components/columns.tsx"
export * from "./components/combobox.tsx"
export * from "./components/combobox_option.tsx"
export * from "./components/combobox_results.tsx"
export * from "./components/confirm_dialog.tsx"
export * from "./components/container.tsx"
export * from "./components/copy_button.tsx"
export * from "./components/description_list.tsx"
export * from "./components/dialog.tsx"
export * from "./components/dock.tsx"
export * from "./components/emoji_picker.tsx"
export * from "./components/empty_state.tsx"
export * from "./components/error_summary.tsx"
export { LcField } from "./components/field.tsx"
export * from "./components/fieldset.tsx"
export * from "./components/file_drop.tsx"
export * from "./components/form.tsx"
export * from "./components/form_steps.tsx"
export * from "./components/glass.tsx"
export * from "./components/heading.tsx"
export * from "./components/hotkeys_dialog.tsx"
export * from "./components/icon.tsx"
export * from "./components/icon_badge.tsx"
export * from "./components/icon_button.tsx"
export * from "./components/image.tsx"
export * from "./components/infinite_scroll.tsx"
export * from "./components/inline.tsx"
export * from "./components/input.tsx"
export * from "./components/kbd.tsx"
export * from "./components/lazy_frame.tsx"
export * from "./components/link.tsx"
export * from "./components/list_choice.tsx"
export * from "./components/list_field.tsx"
export * from "./components/list_group.tsx"
export * from "./components/list_item.tsx"
export * from "./components/list_motion.tsx"
export * from "./components/list_row.tsx"
export * from "./components/list_section.tsx"
export * from "./components/menu.tsx"
export * from "./components/menu_group.tsx"
export * from "./components/menu_item.tsx"
export * from "./components/meter.tsx"
export * from "./components/modal_frame.tsx"
export * from "./components/nav_list.tsx"
export * from "./components/page.tsx"
export * from "./components/pager.tsx"
export * from "./components/pagination.tsx"
export * from "./components/panel.tsx"
export { lcMenuTriggerAttributes, lcPopoverTriggerAttributes } from "./components/panel_trigger.tsx"
export * from "./components/picker_panel.tsx"
export * from "./components/popover.tsx"
export * from "./components/progress.tsx"
export * from "./components/prose.tsx"
export * from "./components/radio.tsx"
export * from "./components/rating.tsx"
export * from "./components/reorder.tsx"
export * from "./components/row_link.tsx"
export * from "./components/search.tsx"
export * from "./components/search_group.tsx"
export * from "./components/search_result.tsx"
export * from "./components/section.tsx"
export * from "./components/section_header.tsx"
export * from "./components/select.tsx"
export * from "./components/select_trigger.tsx"
export * from "./components/separator.tsx"
export * from "./components/sheet.tsx"
export * from "./components/sidebar.tsx"
export * from "./components/skeleton.tsx"
export * from "./components/skip_link.tsx"
export * from "./components/snap_sheet.tsx"
export * from "./components/spinner.tsx"
export * from "./components/split.tsx"
export * from "./components/stack.tsx"
export * from "./components/stepper.tsx"
export * from "./components/swatches.tsx"
export * from "./components/switch.tsx"
export * from "./components/table.tsx"
export * from "./components/tabs.tsx"
export * from "./components/tag_input.tsx"
export * from "./components/text.tsx"
export * from "./components/textarea.tsx"
export * from "./components/theme.tsx"
export * from "./components/toast.tsx"
export * from "./components/toast_region.tsx"
export * from "./components/toc.tsx"
export * from "./components/toggle.tsx"
export * from "./components/toggle_group.tsx"
export * from "./components/toggle_group_item.tsx"
export * from "./components/tooltip.tsx"
export * from "./components/view_transition.tsx"
export type * from "./generated/types.ts"
export {
  connectHost,
  type Host,
  hostOf,
  type ImageAsset,
  type Query,
  queryOf,
  resetHost,
} from "./host.ts"
export {
  closesDialog,
  opensDialog,
  TOAST_EVENT,
  TOAST_REGION_ID,
  type ToastEvent,
  type ToastTone,
  toastEvent,
  toastOob,
} from "./htmx.ts"
export {
  type Child,
  escapeHtml,
  Fragment,
  Html,
  h,
  isSafeHtml,
  nothing,
  raw,
  SAFE,
  type SafeHtml,
} from "./jsx.ts"
export { normalize } from "./normalize.ts"
export { type Attributes, type ElementAttributes, parse } from "./spec.ts"
export { linkTo } from "./support.tsx"
export { connectLocale, type Translate } from "./translate.ts"
