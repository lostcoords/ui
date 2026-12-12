module Lostcoords::Ui
  module FileDrop
    extend Component
  end

  module FileDropHelper
    # A dashed drop zone: a label around a visually hidden file input. A click opens the file dialog
    # and a dropped file goes to the input, which then fires input and change as if it had been
    # picked; the zone lists the chosen files, each with a button that removes it. A multiple zone
    # collects: picking or dropping again adds to the list, and the same file twice is one. A file the
    # input's accept: refuses, one over max_bytes:, and one that would take the list past max_total:
    # is left out and the zone says so; the others stay. max_edge: shrinks images before those
    # checks, and preview: draws a thumbnail for each. The input's input and change fire once the
    # list is settled, and lc-file-drop:change fires on the zone with { files }.
    def lc_file_drop(**options, &block)
      FileDrop.parse(options) => [ { name:, title:, hint:, button:, icon:, accept:, multiple:, max_bytes:, max_total:, max_edge:, preview:, error:, disabled:, input_attributes: }, attributes ]
      lc_label!(title, :title)
      raise ArgumentError, "Pass name: or a block that renders the file input, not both" if name && block
      raise ArgumentError, "lc_file_drop needs name: or a block that renders the file input" unless name || block

      errors = Array(error).compact_blank
      error_id = "#{input_attributes[:id].presence || name.to_s.gsub(/[^\w-]+/, "_").delete_suffix("_")}-error" if name && errors.any?
      input = { class: "lc-sr-only", data: { lc_upload_label: lc_t("lostcoords.ui.file_drop.uploading") }, accept: accept, multiple: multiple, disabled: disabled, aria: { invalid: (true if errors.any?), describedby: error_id } }
      field = block ? capture(&block) : file_field_tag(name, **lc_attributes(input, input_attributes))
      wiring = { controller: "lc-file-drop", **lc_file_drop_options(max_bytes, max_total, max_edge) }
      zone = tag.label(**lc_attributes({ class: "lc-file-drop", data: { slot: "file-drop", invalid: (true if errors.any?), **wiring } }, attributes)) do
        safe_join([
          lc_icon_badge(icon: icon, size: :lg, shape: :round, tone: :primary, aria: { hidden: true }),
          tag.span(title, class: "lc-heading lc-heading--subheading", data: { slot: "file-drop-title" }),
          (tag.span(hint, class: "lc-text lc-text--small lc-text--muted", data: { slot: "file-drop-hint" }) if hint.present?),
          (tag.span(button, class: "lc-button lc-button--sm", aria: { hidden: true }, data: { slot: "file-drop-button" }) if button.present?),
          tag.span(class: "lc-text lc-text--small lc-text--destructive", role: "alert", hidden: true, data: { slot: "file-drop-error" }),
          tag.ul(class: "lc-text lc-text--small", data: { slot: "file-drop-files" }),
          lc_file_drop_row(preview),
          field
        ].compact)
      end
      safe_join([ zone, *lc_field_messages(error_id&.delete_suffix("-error"), nil, errors) ])
    end

    private
      # The options lc-file-drop reads from its element: the limits, and the sentences that name a
      # refusal, which hold {name} and {max} for the script to fill in.
      def lc_file_drop_options(max_bytes, max_total, max_edge)
        {
          lc_file_drop_max_bytes: max_bytes, lc_file_drop_max_total: max_total, lc_file_drop_max_edge: max_edge,
          lc_file_drop_too_large: (lc_t("lostcoords.ui.file_drop.too_large") if max_bytes),
          lc_file_drop_total_too_large: (lc_t("lostcoords.ui.file_drop.total_too_large") if max_total),
          lc_file_drop_wrong_type: lc_t("lostcoords.ui.file_drop.wrong_type"),
          lc_file_drop_remove_label: lc_t("lostcoords.ui.file_drop.remove")
        }.compact
      end

      # What the script copies for each chosen file: its name and size, a remove button, and with
      # preview: a thumbnail.
      def lc_file_drop_row(preview)
        tag.template(data: { slot: "file-drop-template" }) do
          tag.li(data: { slot: "file-drop-file" }) do
            safe_join([
              (tag.img(alt: "", hidden: true, data: { slot: "file-drop-thumb" }) if preview),
              tag.span(data: { slot: "file-drop-name" }),
              tag.span(class: "lc-text--muted", data: { slot: "file-drop-size" }),
              lc_icon_button(lc_t("lostcoords.ui.file_drop.remove"), icon: "x-mark", size: :sm, data: { slot: "file-drop-remove" })
            ].compact)
          end
        end
      end
  end
end
