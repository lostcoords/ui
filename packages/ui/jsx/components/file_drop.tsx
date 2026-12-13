/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes } from "../attributes.ts"
import type { LcFileDropProps } from "../generated/types.ts"
import { Fragment, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { fileFieldTag, lcLabel, present } from "../support.tsx"
import { t } from "../translate.ts"
import { fieldMessages, messages } from "./field.tsx"
import { LcIconBadge } from "./icon_badge.tsx"
import { LcIconButton } from "./icon_button.tsx"

/** Ruby's truthiness, where 0 is a limit: anything but nil and false. */
const given = (value: unknown) => value != null && value !== false

/** The options lc-file-drop reads from its element: the limits, and the sentences that name a refusal, which hold {name} and {max} for the script to fill in. */
export function fileDropOptions(maxBytes: unknown, maxTotal: unknown, maxEdge: unknown) {
  return {
    lc_file_drop_max_bytes: maxBytes,
    lc_file_drop_max_total: maxTotal,
    lc_file_drop_max_edge: maxEdge,
    lc_file_drop_too_large: given(maxBytes) ? t("lostcoords.ui.file_drop.too_large") : null,
    lc_file_drop_total_too_large: given(maxTotal)
      ? t("lostcoords.ui.file_drop.total_too_large")
      : null,
    lc_file_drop_wrong_type: t("lostcoords.ui.file_drop.wrong_type"),
    lc_file_drop_remove_label: t("lostcoords.ui.file_drop.remove"),
  }
}

/** What the script copies for each chosen file: its name and size, a remove button, and with preview: a thumbnail. */
function row(preview: boolean) {
  return (
    <template data-slot="file-drop-template">
      <li data-slot="file-drop-file">
        {preview ? <img alt="" hidden="hidden" data-slot="file-drop-thumb" /> : null}
        <span data-slot="file-drop-name"></span>
        <span class="lc-text--muted" data-slot="file-drop-size"></span>
        <LcIconButton
          label={t("lostcoords.ui.file_drop.remove")}
          icon="x-mark"
          size="sm"
          data={{ slot: "file-drop-remove" }}
        />
      </li>
    </template>
  )
}

/**
 * A dashed drop zone: a label around a visually hidden file input, which the script fills with the
 * files dropped on it. Pass name for the input, or the input as the children.
 */
export function LcFileDrop({ children, ...props }: LcFileDropProps): Html {
  const [o, rest] = parse("file_drop", "LcFileDrop", props)
  lcLabel(o.title, "title")
  const block = present(children)
  if (o.name && block)
    throw new TypeError("LcFileDrop: pass name or children that render the file input, not both")
  if (!o.name && !block)
    throw new TypeError("LcFileDrop needs name or children that render the file input")

  const errors = messages(o.error)
  const inputId = (o.inputAttributes.id as string | undefined)?.trim()
  const errorId =
    o.name && errors.length
      ? `${
          inputId ||
          String(o.name)
            .replace(/[^\w-]+/g, "_")
            .replace(/_$/, "")
        }-error`
      : null
  const input = {
    class: "lc-sr-only",
    data: { lc_upload_label: t("lostcoords.ui.file_drop.uploading") },
    accept: o.accept,
    multiple: o.multiple,
    disabled: o.disabled,
    aria: { invalid: errors.length ? true : null, describedby: errorId },
  }
  const field = block
    ? children
    : fileFieldTag(String(o.name), attributes(input, o.inputAttributes))
  const zone = (
    <label
      {...attributes(
        {
          class: "lc-file-drop",
          data: {
            slot: "file-drop",
            invalid: errors.length ? true : null,
            controller: "lc-file-drop",
            ...fileDropOptions(o.maxBytes, o.maxTotal, o.maxEdge),
          },
        },
        rest,
      )}
    >
      <LcIconBadge icon={o.icon} size="lg" shape="round" tone="primary" aria={{ hidden: true }} />
      <span class="lc-heading lc-heading--subheading" data-slot="file-drop-title">
        {o.title}
      </span>
      {present(o.hint) ? (
        <span class="lc-text lc-text--small lc-text--muted" data-slot="file-drop-hint">
          {o.hint}
        </span>
      ) : null}
      {present(o.button) ? (
        <span class="lc-button lc-button--sm" aria-hidden="true" data-slot="file-drop-button">
          {o.button}
        </span>
      ) : null}
      <span
        class="lc-text lc-text--small lc-text--destructive"
        role="alert"
        hidden="hidden"
        data-slot="file-drop-error"
      ></span>
      <ul class="lc-text lc-text--small" data-slot="file-drop-files"></ul>
      {row(Boolean(o.preview))}
      {field}
    </label>
  )
  return (
    <>
      {zone}
      {fieldMessages(errorId?.replace(/-error$/, ""), null, errors)}
    </>
  )
}
