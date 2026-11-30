module Lostcoords::Ui
  module FileDropHelper
    # A dashed drop zone: a label around a visually hidden file input. A click opens the file dialog
    # and a dropped file goes to the input, which then fires input and change as if it had been
    # picked; the zone lists the chosen files. name: builds the input with accept:, multiple: and
    # input_attributes:, such as a controller target; a block renders your own input instead
    # (form.file_drop passes the form's), and must give it class "lc-sr-only". button: adds a
    # decorative button inside the label, which the label already names. error: marks the input
    # invalid and shows under the zone.
    def lc_file_drop(name: nil, title:, hint: nil, button: nil, icon: "arrow-up-tray", accept: nil, multiple: false, error: nil, disabled: false, input_attributes: {}, **attributes, &block)
      lc_label!(title, :title)
      raise ArgumentError, "Pass name: or a block that renders the file input, not both" if name && block
      raise ArgumentError, "lc_file_drop needs name: or a block that renders the file input" unless name || block

      errors = Array(error).compact_blank
      error_id = "#{input_attributes[:id].presence || name.to_s.gsub(/[^\w-]+/, "_").delete_suffix("_")}-error" if name && errors.any?
      input = { class: "lc-sr-only", accept: accept, multiple: multiple, disabled: disabled, aria: { invalid: (true if errors.any?), describedby: error_id } }
      field = block ? capture(&block) : file_field_tag(name, **lc_attributes(input, input_attributes))
      wiring = { controller: "lc-file-drop", action: "dragover->lc-file-drop#over dragleave->lc-file-drop#leave drop->lc-file-drop#drop change->lc-file-drop#list" }
      zone = tag.label(**lc_attributes({ class: "lc-file-drop", data: { slot: "file-drop", invalid: (true if errors.any?), **wiring } }, attributes)) do
        safe_join([
          lc_icon_badge(icon: icon, size: :lg, shape: :circle, tone: :primary, aria: { hidden: true }),
          tag.span(title, class: "lc-heading lc-heading--subheading", data: { slot: "file-drop-title" }),
          (tag.span(hint, class: "lc-text lc-text--small lc-text--muted", data: { slot: "file-drop-hint" }) if hint.present?),
          (tag.span(button, class: "lc-button lc-button--sm", aria: { hidden: true }, data: { slot: "file-drop-button" }) if button.present?),
          tag.span(class: "lc-text lc-text--small", data: { slot: "file-drop-files", lc_file_drop_target: "files" }),
          field
        ].compact)
      end
      safe_join([ zone, *lc_field_messages(error_id&.delete_suffix("-error"), nil, errors) ])
    end
  end
end
