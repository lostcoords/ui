require_relative "avatar_helper"
require_relative "button_helper"
require_relative "dialog_helper"
require_relative "icon_button_helper"
require_relative "menu_helper"

module Lostcoords::Ui
  module AvatarUpload
    extend Component
  end

  module AvatarUploadHelper
    # A person's photo with a button that picks a new one, and a drop target for one. A picked or
    # dropped image opens a crop dialog in the avatar's round shape: drag, pinch or scroll to fit it,
    # or use the arrow keys and + and −, and the zoom slider; rotate: adds quarter turns and a
    # straighten slider. Use Photo draws the crop to a canvas, crop_size: pixels square, and puts
    # that image in the file input in place of the picked file (DataTransfer), so the form uploads a
    # small, square image with no EXIF data, and Active Storage's direct upload sends that file as it
    # sends any other. The input's change fires then, not on the pick, so a form that saves on
    # change (data-lc-autosubmit) saves the crop. remove: renders a checkbox that hides the photo and
    # asks the server to purge it. Without JavaScript the input uploads the file as picked. A
    # cropped photo dispatches lc-avatar-upload:change with { file }.
    #
    # Without a photo the avatar shows initials:, or person:'s, on color:. initials_from: makes them
    # follow a name field; lc-avatar-upload:initials fires first with { name, initials }, and a
    # listener may set detail.initials to the app's own. A radio or select inside with
    # data-action="lc-avatar-upload#color" fills the avatar with its data-lc-avatar-color, or its
    # value, and its data-lc-avatar-ink.
    #
    #   <%= lc_form_with model: @user do |form| %>
    #     <%= form.avatar_upload :avatar, person: @user.name, remove: :remove_avatar, direct_upload: true %>
    #   <% end %>
    def lc_avatar_upload(**options, &block)
      AvatarUpload.parse(options) => [ { name:, person:, src:, initials:, color:, avatar_attributes:, trigger:, label:, remove:, remove_confirm:, initials_from:,
        accept:, crop_size:, rotate:, size:, error:, disabled:, input_attributes: }, attributes ]
      lc_label!(name, :name)
      errors = Array(error).compact_blank
      base = input_attributes[:id].presence || name.to_s.gsub(/[^\w-]+/, "_").delete_suffix("_")
      error_id = "#{base}-error" if errors.any?

      input = file_field_tag(name, **lc_attributes({ id: base, class: "lc-sr-only", accept: accept, disabled: disabled, aria: { label: (label unless trigger == :button) },
        data: { lc_upload_label: lc_t("lostcoords.ui.file_drop.uploading"), slot: "avatar-upload-input" } },
        lc_attributes({ aria: { invalid: (true if errors.any?), describedby: error_id } }, input_attributes)))
      removal = check_box_tag(remove, "1", false, id: "#{base}-remove", class: "lc-sr-only", disabled: disabled, data: (trigger == :button ? { slot: "avatar-upload-toggle" } : {})) if remove
      own = capture(&block) if block
      avatar = own.presence || lc_avatar(person, **lc_attributes({ initials: initials, src: src.presence, color: color, size: size }, avatar_attributes))

      parts = case trigger
      when :button then [ tag.div(avatar, data: { slot: "avatar-upload-avatar" }), lc_avatar_upload_buttons(input, removal, label) ]
      when :icon then [ lc_avatar_upload_badge(base, avatar, input, removal, label, disabled) ]
      else [ tag.div(avatar, data: { slot: "avatar-upload-avatar" }), input, (tag.span(removal, hidden: true, data: { slot: "avatar-upload-remove" }) if removal) ]
      end
      root = { class: "lc-avatar-upload", data: { slot: "avatar-upload", state: (src.present? ? "photo" : "empty"), invalid: (true if errors.any?), controller: "lc-avatar-upload",
        lc_avatar_upload_crop_size: crop_size, lc_avatar_upload_original: src.presence, lc_avatar_upload_initials_from: initials_from,
        lc_avatar_upload_remove_confirm: remove_confirm } }
      upload = tag.div(**lc_attributes(root, attributes)) do
        safe_join([
          *parts.compact,
          tag.p(class: "lc-text lc-text--small lc-text--muted", role: "status", data: { slot: "avatar-upload-message", unreadable: lc_t("lostcoords.ui.avatar_upload.unreadable") }),
          lc_avatar_upload_editor(base, rotate)
        ])
      end
      safe_join([ upload, *lc_field_messages(error_id&.delete_suffix("-error"), nil, errors) ])
    end

    private
      # Choose Photo, with the input inside it, and Remove Photo, a pressed toggle.
      def lc_avatar_upload_buttons(input, removal, label)
        choose = tag.label(**lc_attributes(lc_button_root({ variant: :secondary, tone: :default, size: :sm, block: false }), { data: { slot: "avatar-upload-choose" } })) do
          safe_join([ lc_icon("camera", data: { icon: "inline-start" }), label, input ])
        end
        remove = if removal
          tag.label(**lc_attributes(lc_button_root({ variant: :ghost, tone: :default, size: :sm, block: false }), { data: { slot: "avatar-upload-remove" } })) do
            safe_join([ removal, lc_icon("trash", data: { icon: "inline-start" }), lc_t("lostcoords.ui.avatar_upload.remove") ])
          end
        end
        tag.div(safe_join([ choose, remove ].compact), data: { slot: "avatar-upload-actions" })
      end

      # The avatar with a camera badge on its corner: a label for the input, and with remove: a menu
      # of Change and Remove that takes its place while there is a photo.
      def lc_avatar_upload_badge(base, avatar, input, removal, label, disabled)
        t = ->(key) { lc_t("lostcoords.ui.avatar_upload.#{key}") }
        menu = if removal
          lc_menu(id: "#{base}-menu", label: t.(:menu), align: :start, data: { slot: "avatar-upload-menu" }) do |options|
            options.trigger { |wiring| lc_avatar_badge("camera", label: t.(:menu), as: :button, disabled: disabled, **wiring) }
            safe_join([
              lc_menu_option(t.(:change), icon: "camera", data: { slot: "avatar-upload-menu-change" }),
              lc_menu_option(t.(:remove), icon: "trash", tone: :destructive, data: { slot: "avatar-upload-menu-remove" })
            ])
          end
        end
        badge = lc_avatar_badge("camera", label: label, as: :label, for: base, data: { slot: "avatar-upload-icon" })
        tag.div(data: { slot: "avatar-upload-avatar" }) do
          safe_join([ avatar, menu, badge, input, (tag.span(removal, hidden: true, data: { slot: "avatar-upload-remove" }) if removal) ].compact)
        end
      end

      # The crop dialog: the photo inside the avatar's circle, zoom (and rotate:'s turns and
      # straighten), and Cancel and Use Photo.
      def lc_avatar_upload_editor(base, rotate)
        t = ->(key) { lc_t("lostcoords.ui.avatar_upload.#{key}") }
        tool = ->(key, icon, data) { lc_icon_button(t.(key), icon: icon, data: data) }
        turns = if rotate
          tag.div(data: { slot: "avatar-upload-rotate" }) do
            safe_join([
              tool.(:rotate_left, "arrow-uturn-left", { slot: "avatar-upload-turn-left" }),
              tag.input(type: "range", min: -45, max: 45, step: 0.5, value: 0, autocomplete: "off", aria: { label: t.(:straighten) },
                data: { slot: "avatar-upload-straighten" }),
              tool.(:rotate_right, "arrow-uturn-right", { slot: "avatar-upload-turn-right" })
            ])
          end
        end
        lc_dialog(id: "#{base}-crop", title: t.(:crop), trigger: false, size: :sm) do |dialog|
          safe_join([
            tag.div(tag.img(alt: "", draggable: "false", data: { slot: "avatar-upload-image" }),
              role: "application", tabindex: 0, aria: { label: t.(:stage), describedby: "#{base}-crop-hint" },
              data: { slot: "avatar-upload-stage", lc_sheet_no_drag: "" }),
            tag.p(t.(:hint), id: "#{base}-crop-hint", class: "lc-text lc-text--small lc-text--muted", data: { slot: "avatar-upload-hint" }),
            tag.div(data: { slot: "avatar-upload-zoom" }) do
              safe_join([
                tool.(:zoom_out, "magnifying-glass-minus", { slot: "avatar-upload-zoom-out" }),
                tag.input(type: "range", min: 1, max: 4, step: 0.01, value: 1, autocomplete: "off", aria: { label: t.(:zoom) },
                  data: { slot: "avatar-upload-zoom-slider" }),
                tool.(:zoom_in, "magnifying-glass-plus", { slot: "avatar-upload-zoom-in" })
              ])
            end,
            turns,
            dialog.footer do
              safe_join([ dialog.close, lc_button(t.(:apply), data: { slot: "avatar-upload-apply" }) ])
            end
          ].compact)
        end
      end
  end
end
