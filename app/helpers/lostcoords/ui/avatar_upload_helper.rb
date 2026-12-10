require_relative "avatar_helper"
require_relative "button_helper"
require_relative "dialog_helper"

module Lostcoords::Ui
  module AvatarUpload
    extend Component
    component classes: %w[lc-avatar-upload], slots: %w[avatar-upload avatar-upload-actions avatar-upload-choose avatar-upload-hint avatar-upload-image avatar-upload-message avatar-upload-remove avatar-upload-stage avatar-upload-zoom],
      controllers: %w[lc-avatar-upload], events: %w[lc-avatar-upload:change]
    option :name, "The file input's name, such as \"user[avatar]\"; form.avatar_upload passes the attribute's", required: true
    option :person, "The name the avatar stands for: its initials and its accessible name"
    option :src, "The photo it has now"
    option :label, "The text of the button that picks a photo, which names the file input", default: -> { Support.t("lostcoords.ui.avatar_upload.choose") }
    option :remove, "The name of a checkbox that asks the server to remove the photo, such as \"user[remove_avatar]\"; shown while there is one"
    option :accept, "The file types it takes", default: "image/*"
    option :crop_size, "The width and height of the cropped image it uploads, in pixels; a smaller photo is never scaled up", [ Integer ], default: 512
    option :size, "The avatar's size, as on lc_avatar", Avatar.values(:size), default: :xl
    option :error, "As on lc_field; marks the input invalid"
    flag :disabled, "Disables picking and removing"
    option :input_attributes, "Attributes for the file input, such as direct_upload: true", default: {}
    key %w[ArrowLeft ArrowRight ArrowUp ArrowDown], "On the photo, moves it as a drag would"
    key %w[Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown], "Moves the photo five times as far"
    key %w[+ -], "Zooms in or out"
    key "0", "Shows the whole photo again"
    key "Escape", "Closes the crop dialog and keeps the photo the field had"
    aria "<dialog>", "The crop dialog, a modal dialog"
    aria "role=application", "The photo in the crop dialog, named and described by its keys, so a screen reader passes the keys to it"
    aria "aria-invalid", "On the file input while the field has errors, with aria-describedby naming them"
    aria "role=status", "Reads out what went wrong with a photo"
  end

  module AvatarUploadHelper
    # A person's photo with a button that picks a new one, and a drop target for one. A picked or
    # dropped image opens a crop dialog in the avatar's round shape: drag, pinch or scroll to fit it,
    # or use the arrow keys and + and −, and the zoom slider. Use photo draws the crop to a canvas,
    # crop_size: pixels square, and puts that image in the file input in place of the picked file
    # (DataTransfer), so the form uploads a small, square image with no EXIF data, and Active
    # Storage's direct upload sends that file as it sends any other. remove: renders a checkbox that
    # hides the photo and asks the server to purge it. Without JavaScript the input uploads the file
    # as picked. A cropped photo dispatches lc-avatar-upload:change with { file }.
    #
    #   <%= lc_form_with model: @user do |form| %>
    #     <%= form.avatar_upload :avatar, person: @user.name, remove: :remove_avatar, direct_upload: true %>
    #   <% end %>
    def lc_avatar_upload(**options)
      AvatarUpload.parse(options) => [ { name:, person:, src:, label:, remove:, accept:, crop_size:, size:, error:, disabled:, input_attributes: }, attributes ]
      lc_label!(name, :name)
      errors = Array(error).compact_blank
      base = input_attributes[:id].presence || name.to_s.gsub(/[^\w-]+/, "_").delete_suffix("_")
      error_id = "#{base}-error" if errors.any?

      input = file_field_tag(name, **lc_attributes({ id: base, class: "lc-sr-only", accept: accept, disabled: disabled,
        aria: { invalid: (true if errors.any?), describedby: error_id }, data: { lc_avatar_upload_target: "input", action: "lc-avatar-upload#pick" } }, input_attributes))
      button = lc_button_root(variant: :secondary, tone: :default, size: :sm, block: false)
      choose = tag.label(**lc_attributes(button, { data: { slot: "avatar-upload-choose" } })) do
        safe_join([ lc_icon("camera", data: { icon: "inline-start" }), label, input ])
      end
      removal = if remove
        look = lc_button_root(variant: :ghost, tone: :default, size: :sm, block: false)
        tag.label(**lc_attributes(look, { data: { slot: "avatar-upload-remove" } })) do
          safe_join([ check_box_tag(remove, "1", false, id: "#{base}-remove", class: "lc-sr-only", disabled: disabled, data: { lc_avatar_upload_target: "remove", action: "lc-avatar-upload#remove" }),
            lc_icon("trash", data: { icon: "inline-start" }), lc_t("lostcoords.ui.avatar_upload.remove") ])
        end
      end
      root = { class: "lc-avatar-upload", data: { slot: "avatar-upload", state: (src.present? ? "photo" : "empty"), invalid: (true if errors.any?), controller: "lc-avatar-upload",
        lc_avatar_upload_crop_size_value: crop_size, lc_avatar_upload_original_value: src.presence, action: "dragover->lc-avatar-upload#over dragleave->lc-avatar-upload#leave drop->lc-avatar-upload#drop" } }
      upload = tag.div(**lc_attributes(root, attributes)) do
        safe_join([
          lc_avatar(person, src: src.presence, size: size, data: { lc_avatar_upload_target: "avatar" }),
          tag.div(safe_join([ choose, removal ].compact), data: { slot: "avatar-upload-actions" }),
          tag.p(class: "lc-text lc-text--small lc-text--muted", role: "status", data: { slot: "avatar-upload-message", lc_avatar_upload_target: "message", unreadable: lc_t("lostcoords.ui.avatar_upload.unreadable") }),
          lc_avatar_upload_editor(base)
        ])
      end
      safe_join([ upload, *lc_field_messages(error_id&.delete_suffix("-error"), nil, errors) ])
    end

    private
      # The crop dialog: the photo inside the avatar's circle, the zoom slider, and Cancel and Use photo.
      def lc_avatar_upload_editor(base)
        t = ->(key) { lc_t("lostcoords.ui.avatar_upload.#{key}") }
        lc_dialog(id: "#{base}-crop", title: t.(:crop), trigger: false, size: :sm, close_action: "lc-avatar-upload#cancel", data: { lc_avatar_upload_target: "dialog" }) do |dialog|
          safe_join([
            tag.div(tag.img(alt: "", draggable: "false", data: { slot: "avatar-upload-image", lc_avatar_upload_target: "image" }),
              role: "application", tabindex: 0, aria: { label: t.(:stage), describedby: "#{base}-crop-hint" },
              data: { slot: "avatar-upload-stage", lc_avatar_upload_target: "stage", lc_sheet_no_drag: "",
                action: "pointerdown->lc-avatar-upload#press wheel->lc-avatar-upload#wheel:!passive keydown->lc-avatar-upload#nudge" }),
            tag.p(t.(:hint), id: "#{base}-crop-hint", class: "lc-text lc-text--small lc-text--muted", data: { slot: "avatar-upload-hint" }),
            tag.div(data: { slot: "avatar-upload-zoom" }) do
              safe_join([
                lc_icon("magnifying-glass-minus", variant: :mini),
                tag.input(type: "range", min: 1, max: 4, step: 0.01, value: 1, aria: { label: t.(:zoom) }, data: { lc_avatar_upload_target: "zoom", action: "lc-avatar-upload#zoom" }),
                lc_icon("magnifying-glass-plus", variant: :mini)
              ])
            end,
            dialog.footer do
              safe_join([ dialog.close, lc_button(t.(:apply), data: { action: "lc-avatar-upload#apply" }) ])
            end
          ])
        end
      end
  end
end
