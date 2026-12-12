module Lostcoords::Ui
  module FileDrop
    extend Component
    component classes: %w[lc-file-drop], slots: %w[file-drop file-drop-button file-drop-files file-drop-hint file-drop-title], controllers: %w[lc-file-drop]
    element :label
    option :name, "Builds the input; a block renders your own instead (form.file_drop passes the form's), which must have class lc-sr-only"
    option :title, "The zone's heading, which names the input", required: true
    option :hint, "A line under the title"
    option :button, "A decorative button's text inside the label, which already names the input"
    option :icon, "The badge's Heroicon", default: "arrow-up-tray"
    option :accept, "The file types it takes"
    flag :multiple, "Takes several files"
    option :error, "Marks the input invalid and shows under the zone"
    flag :disabled, "Disables the input"
    option :input_attributes, "Attributes for the input name: builds", default: {}
    aria "aria-invalid", "On the file input while the field has errors, with aria-describedby naming them"
  end

  module FileDropHelper
    # A dashed drop zone: a label around a visually hidden file input. A click opens the file dialog
    # and a dropped file goes to the input, which then fires input and change as if it had been
    # picked; the zone lists the chosen files.
    def lc_file_drop(**options, &block)
      FileDrop.parse(options) => [ { name:, title:, hint:, button:, icon:, accept:, multiple:, error:, disabled:, input_attributes: }, attributes ]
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
