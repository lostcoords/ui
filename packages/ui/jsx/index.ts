// @lostcoords/ui/jsx: the kit's markup in TypeScript, as JSX components named for their Ruby helpers
// (`lc_button` is `<LcButton>`) that write the same HTML the Ruby helper does (spec/cases holds both to it).

import type { JsonValue } from "./spec.ts"

/**
 * The hx-* attributes of the kit's components. Any `hx-` name takes a string, a number, a boolean or a JSON value
 * (`hx-vals`, `hx-headers`) until an app says more: its htmx types are merged in, and a component then checks them.
 *
 *     declare module "@lostcoords/ui/jsx" {
 *       interface HtmxAttributes {
 *         "hx-get"?: Path
 *         "hx-swap"?: "innerHTML" | "outerHTML"
 *       }
 *     }
 *
 * It is declared here, not re-exported, because TypeScript merges only into the module that declares an interface.
 */
export interface HtmxAttributes {
  [name: `hx-${string}`]: string | number | boolean | JsonValue | undefined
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
