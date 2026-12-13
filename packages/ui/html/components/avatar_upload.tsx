/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { type Attrs, attributes, lcClass, merge } from "../attributes.ts"
import type { IconName } from "../generated/icons.ts"
import type { AvatarUploadProps } from "../generated/types.ts"
import { type Child, Fragment, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { checkBoxTag, fileFieldTag, lcLabel, present } from "../support.tsx"
import { t } from "../translate.ts"
import { lcAvatar } from "./avatar.tsx"
import { lcAvatarBadge } from "./avatar_badge.tsx"
import { lcButton } from "./button.tsx"
import { lcDialog } from "./dialog.tsx"
import { fieldMessages, messages } from "./field.tsx"
import { lcIcon } from "./icon.tsx"
import { lcIconButton } from "./icon_button.tsx"
import { lcMenu } from "./menu.tsx"
import { lcMenuOption } from "./menu_item.tsx"
import type { PanelBuilder } from "./panel.tsx"

const text = (key: string) => t(`lostcoords.ui.avatar_upload.${key}`)

/** The choose and remove buttons around the file input and the remove checkbox. */
function buttons(input: Html, removal: Html | null, label: Child): Html {
  const look = (variant: string) => ({ class: lcClass("lc-button", variant, "sm") })
  const choose = (
    <label {...attributes(look("secondary"), { data: { slot: "avatar-upload-choose" } })}>
      {lcIcon({ name: "camera", data: { icon: "inline-start" } })}
      {label}
      {input}
    </label>
  )
  const remove = removal ? (
    <label {...attributes(look("ghost"), { data: { slot: "avatar-upload-remove" } })}>
      {removal}
      {lcIcon({ name: "trash", data: { icon: "inline-start" } })}
      {text("remove")}
    </label>
  ) : null
  return <div data-slot="avatar-upload-actions">{[choose, remove]}</div>
}

/** The camera badge that opens the file dialog, and with a removal its menu of change and remove. */
function badge(
  base: string,
  avatar: Child,
  input: Html,
  removal: Html | null,
  label: Child,
  disabled: unknown,
): Html {
  const menu = removal
    ? lcMenu(
        {
          id: `${base}-menu`,
          label: text("menu"),
          align: "start",
          data: { slot: "avatar-upload-menu" },
        } as never,
        (parts: PanelBuilder) => [
          parts.trigger({}, (wiring) =>
            lcAvatarBadge({
              icon: "camera",
              label: text("menu"),
              as: "button",
              disabled,
              ...wiring,
            } as never),
          ),
          lcMenuOption({
            label: text("change"),
            icon: "camera",
            data: { slot: "avatar-upload-menu-change" },
          } as never),
          lcMenuOption({
            label: text("remove"),
            icon: "trash",
            tone: "destructive",
            data: { slot: "avatar-upload-menu-remove" },
          } as never),
        ],
      )
    : null
  return (
    <div data-slot="avatar-upload-avatar">
      {avatar}
      {menu}
      {lcAvatarBadge({
        icon: "camera",
        label: label as string,
        as: "label",
        for: base,
        data: { slot: "avatar-upload-icon" },
      })}
      {input}
      {removal ? (
        <span hidden="hidden" data-slot="avatar-upload-remove">
          {removal}
        </span>
      ) : null}
    </div>
  )
}

/** The dialog that crops: the picture on a stage, a zoom, and with rotate: a turn and a straighten slider. */
function editor(base: string, rotate: unknown): Html {
  const tool = (key: string, icon: IconName, slot: string) =>
    lcIconButton({ label: text(key), icon, data: { slot } })
  const turns = rotate ? (
    <div data-slot="avatar-upload-rotate">
      {tool("rotate_left", "arrow-uturn-left", "avatar-upload-turn-left")}
      <input
        {...attributes({
          type: "range",
          min: -45,
          max: 45,
          step: 0.5,
          value: 0,
          autocomplete: "off",
          aria: { label: text("straighten") },
          data: { slot: "avatar-upload-straighten" },
        })}
      />
      {tool("rotate_right", "arrow-uturn-right", "avatar-upload-turn-right")}
    </div>
  ) : null
  return lcDialog(
    { id: `${base}-crop`, title: text("crop"), trigger: false, size: "sm" },
    (dialog) => [
      <div
        {...attributes({
          role: "application",
          tabindex: 0,
          aria: { label: text("stage"), describedby: `${base}-crop-hint` },
          data: { slot: "avatar-upload-stage", lc_sheet_no_drag: "" },
        })}
      >
        <img alt="" draggable="false" data-slot="avatar-upload-image" />
      </div>,
      <p
        id={`${base}-crop-hint`}
        class="lc-text lc-text--small lc-text--muted"
        data-slot="avatar-upload-hint"
      >
        {text("hint")}
      </p>,
      <div data-slot="avatar-upload-zoom">
        {tool("zoom_out", "magnifying-glass-minus", "avatar-upload-zoom-out")}
        <input
          {...attributes({
            type: "range",
            min: 1,
            max: 4,
            step: 0.01,
            value: 1,
            autocomplete: "off",
            aria: { label: text("zoom") },
            data: { slot: "avatar-upload-zoom-slider" },
          })}
        />
        {tool("zoom_in", "magnifying-glass-plus", "avatar-upload-zoom-in")}
      </div>,
      turns,
      dialog.footer({}, () => [
        dialog.close(),
        lcButton({ data: { slot: "avatar-upload-apply" } }, text("apply")),
      ]),
    ],
  )
}

/** A person's photo with a button to change it: the file input, a crop dialog, and an optional remove. */
export function lcAvatarUpload(props: AvatarUploadProps, content?: Child): Html {
  const [
    {
      name,
      person,
      src,
      initials,
      color,
      avatar_attributes: avatarAttributes,
      trigger,
      label,
      remove,
      remove_confirm: removeConfirm,
      initials_from: initialsFrom,
      accept,
      crop_size: cropSize,
      rotate,
      size,
      error,
      disabled,
      input_attributes: inputAttributes,
    },
    rest,
  ] = parse("avatar_upload", "lc_avatar_upload", props)
  lcLabel(name, "name")
  const errors = messages(error)
  const given = typeof inputAttributes.id === "string" ? inputAttributes.id.trim() : ""
  const base = given || sanitize(String(name))
  const errorId = errors.length ? `${base}-error` : null
  const input = fileFieldTag(
    String(name),
    merge(
      {
        id: base,
        class: "lc-sr-only",
        accept,
        disabled,
        aria: { label: trigger === "button" ? null : label },
        data: {
          lc_upload_label: t("lostcoords.ui.file_drop.uploading"),
          slot: "avatar-upload-input",
        },
      },
      merge(
        { aria: { invalid: errors.length ? true : null, describedby: errorId } },
        inputAttributes,
      ),
    ),
  )
  const removal = remove
    ? checkBoxTag(String(remove), "1", false, {
        id: `${base}-remove`,
        class: "lc-sr-only",
        disabled,
        data: trigger === "button" ? { slot: "avatar-upload-toggle" } : {},
      })
    : null
  const hiddenRemoval = removal ? (
    <span hidden="hidden" data-slot="avatar-upload-remove">
      {removal}
    </span>
  ) : null
  const photo = typeof src === "string" ? src.trim() : src
  const avatar = present(content)
    ? content
    : lcAvatar({
        name: person as string,
        ...merge({ initials, src: photo || null, color, size }, avatarAttributes),
      })

  const wrapped = <div data-slot="avatar-upload-avatar">{avatar}</div>
  const parts =
    trigger === "button"
      ? [wrapped, buttons(input, removal, label as Child)]
      : trigger === "icon"
        ? [badge(base, avatar, input, removal, label as Child, disabled)]
        : [wrapped, input, hiddenRemoval]
  const upload = (
    <div
      {...attributes(
        {
          class: "lc-avatar-upload",
          data: {
            slot: "avatar-upload",
            state: photo ? "photo" : "empty",
            invalid: errors.length ? true : null,
            controller: "lc-avatar-upload",
            lc_avatar_upload_crop_size: cropSize,
            lc_avatar_upload_original: photo || null,
            lc_avatar_upload_initials_from: initialsFrom,
            lc_avatar_upload_remove_confirm: removeConfirm,
          },
        },
        rest,
      )}
    >
      {parts}
      <p
        class="lc-text lc-text--small lc-text--muted"
        role="status"
        data-slot="avatar-upload-message"
        data-unreadable={text("unreadable")}
      ></p>
      {editor(base, rotate)}
    </div>
  )
  return (
    <>
      {upload}
      {fieldMessages(errorId?.replace(/-error$/, ""), null, errors)}
    </>
  )
}

function sanitize(name: string): string {
  return name.replace(/[^\w-]+/g, "_").replace(/_$/, "")
}
