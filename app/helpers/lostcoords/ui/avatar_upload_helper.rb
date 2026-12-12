require_relative "avatar_helper"
require_relative "button_helper"
require_relative "dialog_helper"
require_relative "icon_button_helper"
require_relative "menu_helper"

module Lostcoords::Ui
  module AvatarUpload
    extend Component
    component classes: %w[lc-avatar-upload], slots: %w[avatar-upload avatar-upload-actions avatar-upload-avatar avatar-upload-choose avatar-upload-hint avatar-upload-icon avatar-upload-image avatar-upload-menu avatar-upload-message avatar-upload-remove avatar-upload-rotate avatar-upload-stage avatar-upload-zoom],
      attributes: %w[data-lc-avatar-color data-lc-avatar-ink], controllers: %w[lc-avatar-upload],
      actions: %w[lc-avatar-upload#choose lc-avatar-upload#color]
    event "lc-avatar-upload:change", "A picture is chosen, cropped or removed", detail: { file: "The File, or null once removed" }
    event "lc-avatar-upload:initials", "The initials follow the typed name", detail: { name: "The name typed", initials: "The initials shown; a listener may replace them" }
    element :div
    argument :block, "The avatar in place of the kit's, such as a colour picker's button around an lc_avatar; blank, the kit renders its own"
    option :name, "The file input's name, such as \"user[avatar]\"; form.avatar_upload passes the attribute's", required: true
    option :person, "The name the avatar stands for: its initials and its accessible name"
    option :src, "The photo it has now"
    option :initials, "The avatar's initials, which otherwise come from person:, as on lc_avatar"
    option :color, "The avatar's fill under the initials, as on lc_avatar, such as the member's colour"
    option :avatar_attributes, "Attributes for the avatar, such as a style that sets --lc-avatar-color for a light colour", default: {}
    option :trigger, "button: a button beside the avatar picks a photo, and one removes it; icon: a camera icon on the avatar's corner, named by label:, picks one, and opens a menu of Change and Remove while there is a photo and remove:; false: no trigger, for your own <label for> the input or an element inside with data-action=\"lc-avatar-upload#choose\"", [ :button, :icon, false ]
    option :label, "The text of the button that picks a photo, which names the file input", default: -> { Support.t("lostcoords.ui.avatar_upload.choose") }
    option :remove, "The name of a checkbox that asks the server to remove the photo, such as \"user[remove_avatar]\"; shown while there is one"
    option :remove_confirm, "A question the icon's menu's Remove asks first, in the kit's confirm dialog, such as \"Remove your photo?\""
    option :initials_from, "The id of a text field, such as the name field, whose value the initials follow as it is typed"
    option :accept, "The file types it takes", default: "image/*"
    option :crop_size, "The width and height of the cropped image it uploads, in pixels; a smaller photo is never scaled up", [ Integer ], default: 512
    flag :rotate, "Adds quarter turns and a straighten slider to the crop"
    option :size, "The avatar's size, as on lc_avatar", Avatar.values(:size), default: :xl
    option :error, "As on lc_field; marks the input invalid"
    flag :disabled, "Disables picking and removing"
    option :input_attributes, "Attributes for the file input, such as direct_upload: true", default: {}
    removed :trigger, "use trigger: :icon", "0.24.0", value: :badge
    key %w[ArrowLeft ArrowRight ArrowUp ArrowDown], "On the photo, moves it as a drag would"
    key %w[Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown], "Moves the photo five times as far"
    key %w[+ -], "Zooms in or out"
    key "0", "Shows the whole photo again, upright"
    key "Escape", "Closes the crop dialog and keeps the photo the field had"
    aria "<dialog>", "The crop dialog, a modal dialog"
    aria "role=application", "The photo in the crop dialog, named and described by its keys, so a screen reader passes the keys to it"
    aria "aria-invalid", "On the file input while the field has errors, with aria-describedby naming them"
    aria "role=status", "Reads out what went wrong with a photo"
  end

  module AvatarUploadHelper
    # A person's photo with a button that picks a new one, and a drop target for one. A picked or
    # dropped image opens a crop dialog in the avatar's round shape: drag, pinch or scroll to fit it,
    # or use the arrow keys and + and −, and the zoom slider; rotate: adds quarter turns and a
    # straighten slider. Use photo draws the crop to a canvas, crop_size: pixels square, and puts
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
        data: { lc_upload_label: lc_t("lostcoords.ui.file_drop.uploading"), lc_avatar_upload_target: "input", action: "input->lc-avatar-upload#hold change->lc-avatar-upload#pick" } },
        lc_attributes({ aria: { invalid: (true if errors.any?), describedby: error_id } }, input_attributes)))
      removal = check_box_tag(remove, "1", false, id: "#{base}-remove", class: "lc-sr-only", disabled: disabled, data: { lc_avatar_upload_target: "remove", action: ("lc-avatar-upload#remove" if trigger == :button) }) if remove
      own = capture(&block) if block
      avatar = own.presence || lc_avatar(person, **lc_attributes({ initials: initials, src: src.presence, color: color, size: size }, avatar_attributes))

      parts = case trigger
      when :button then [ tag.div(avatar, data: { slot: "avatar-upload-avatar", lc_avatar_upload_target: "avatar" }), lc_avatar_upload_buttons(input, removal, label) ]
      when :icon then [ lc_avatar_upload_badge(base, avatar, input, removal, label, disabled) ]
      else [ tag.div(avatar, data: { slot: "avatar-upload-avatar", lc_avatar_upload_target: "avatar" }), input, (tag.span(removal, hidden: true, data: { slot: "avatar-upload-remove" }) if removal) ]
      end
      root = { class: "lc-avatar-upload", data: { slot: "avatar-upload", state: (src.present? ? "photo" : "empty"), invalid: (true if errors.any?), controller: "lc-avatar-upload",
        lc_avatar_upload_crop_size_value: crop_size, lc_avatar_upload_original_value: src.presence, lc_avatar_upload_initials_from_value: initials_from,
        lc_avatar_upload_remove_confirm_value: remove_confirm,
        action: "dragover->lc-avatar-upload#over dragleave->lc-avatar-upload#leave drop->lc-avatar-upload#drop" } }
      upload = tag.div(**lc_attributes(root, attributes)) do
        safe_join([
          *parts.compact,
          tag.p(class: "lc-text lc-text--small lc-text--muted", role: "status", data: { slot: "avatar-upload-message", lc_avatar_upload_target: "message", unreadable: lc_t("lostcoords.ui.avatar_upload.unreadable") }),
          lc_avatar_upload_editor(base, rotate)
        ])
      end
      safe_join([ upload, *lc_field_messages(error_id&.delete_suffix("-error"), nil, errors) ])
    end

    private
      # Choose a photo, with the input inside it, and Remove photo, a pressed toggle.
      def lc_avatar_upload_buttons(input, removal, label)
        choose = tag.label(**lc_attributes(lc_button_root(variant: :secondary, tone: :default, size: :sm, block: false), { data: { slot: "avatar-upload-choose" } })) do
          safe_join([ lc_icon("camera", data: { icon: "inline-start" }), label, input ])
        end
        remove = if removal
          tag.label(**lc_attributes(lc_button_root(variant: :ghost, tone: :default, size: :sm, block: false), { data: { slot: "avatar-upload-remove" } })) do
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
              lc_menu_option(t.(:change), icon: "camera", data: { action: "lc-avatar-upload#choose" }),
              lc_menu_option(t.(:remove), icon: "trash", tone: :destructive, data: { action: "lc-avatar-upload#discard" })
            ])
          end
        end
        badge = lc_avatar_badge("camera", label: label, as: :label, for: base, data: { slot: "avatar-upload-icon" })
        tag.div(data: { slot: "avatar-upload-avatar", lc_avatar_upload_target: "avatar" }) do
          safe_join([ avatar, menu, badge, input, (tag.span(removal, hidden: true, data: { slot: "avatar-upload-remove" }) if removal) ].compact)
        end
      end

      # The crop dialog: the photo inside the avatar's circle, zoom (and rotate:'s turns and
      # straighten), and Cancel and Use photo.
      def lc_avatar_upload_editor(base, rotate)
        t = ->(key) { lc_t("lostcoords.ui.avatar_upload.#{key}") }
        tool = ->(key, icon, action) { lc_icon_button(t.(key), icon: icon, data: { action: "lc-avatar-upload##{action}" }) }
        turns = if rotate
          tag.div(data: { slot: "avatar-upload-rotate" }) do
            safe_join([
              tool.(:rotate_left, "arrow-uturn-left", "turnLeft"),
              tag.input(type: "range", min: -45, max: 45, step: 0.5, value: 0, autocomplete: "off", aria: { label: t.(:straighten) },
                data: { lc_avatar_upload_target: "straighten", action: "input->lc-avatar-upload#straighten change->lc-avatar-upload#hold" }),
              tool.(:rotate_right, "arrow-uturn-right", "turnRight")
            ])
          end
        end
        lc_dialog(id: "#{base}-crop", title: t.(:crop), trigger: false, size: :sm, data: { lc_avatar_upload_target: "dialog" }) do |dialog|
          safe_join([
            tag.div(tag.img(alt: "", draggable: "false", data: { slot: "avatar-upload-image", lc_avatar_upload_target: "image" }),
              role: "application", tabindex: 0, aria: { label: t.(:stage), describedby: "#{base}-crop-hint" },
              data: { slot: "avatar-upload-stage", lc_avatar_upload_target: "stage", lc_sheet_no_drag: "",
                action: "pointerdown->lc-avatar-upload#press wheel->lc-avatar-upload#wheel:!passive keydown->lc-avatar-upload#nudge" }),
            tag.p(t.(:hint), id: "#{base}-crop-hint", class: "lc-text lc-text--small lc-text--muted", data: { slot: "avatar-upload-hint" }),
            tag.div(data: { slot: "avatar-upload-zoom" }) do
              safe_join([
                tool.(:zoom_out, "magnifying-glass-minus", "zoomOut"),
                tag.input(type: "range", min: 1, max: 4, step: 0.01, value: 1, autocomplete: "off", aria: { label: t.(:zoom) },
                  data: { lc_avatar_upload_target: "zoom", action: "input->lc-avatar-upload#zoom change->lc-avatar-upload#hold" }),
                tool.(:zoom_in, "magnifying-glass-plus", "zoomIn")
              ])
            end,
            turns,
            dialog.footer do
              safe_join([ dialog.close, lc_button(t.(:apply), data: { action: "lc-avatar-upload#apply" }) ])
            end
          ].compact)
        end
      end
  end
end
