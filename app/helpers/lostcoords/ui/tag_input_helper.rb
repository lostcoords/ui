module Lostcoords::Ui
  module TagInput
    extend Component
  end

  module TagInputHelper
    # Tags as chips in a field. Enter, a comma or a pasted list adds them, Backspace in the empty
    # field removes the last one and each chip has a remove button. Each tag submits as name[]; a
    # tag already there or one past max: is refused and the reason read out. class: places the box;
    # the text field's id, aria: and own attributes, such as lc_field's `**field` or placeholder:,
    # reach the field (Control).
    #
    # Without JavaScript it is one text field holding the tags separated by commas, which submits
    # as one name[] value, so a controller splits what it receives:
    #
    #   params[:place][:tags].flat_map { it.split(",") }.map(&:strip).compact_blank.uniq
    #
    # The chips carry no controller: `import "lostcoords/ui"` handles every tag input from listeners
    # on the document, and takes over from the comma field the first time the person reaches it.
    def lc_tag_input(**options)
      TagInput.parse(options) => [ { name:, value:, suggestions:, max: } => look, attributes ]
      lc_label!(name, :name)
      raise ArgumentError, "Invalid max: #{max}. It takes at least one tag" if max && !max.positive?

      name = name.to_s.end_with?("[]") ? name.to_s : "#{name}[]"
      tags = Array(value).map { |text| text.to_s.strip }.compact_blank.uniq
      box, control = lc_control_attributes(attributes, :input, look[:input_attributes])
      field = lc_piece(TagInput, :field, look, control)
      lc_label!(field[:id] || field.dig(:aria, :label) || field.dig(:aria, :labelledby), :label)
      # The field holds only the tag being typed, so an empty one is no missing answer: it says so instead.
      field.delete(:required)
      list_id = "#{field[:id] || name.parameterize}-suggestions" if suggestions.present?
      within = @_lc_field
      # Read without JavaScript, so it is named and described as the field is.
      fallback = tag.input(**lc_piece(TagInput, :fallback, look, nil, { name: name, value: tags.join(", "), disabled: field[:disabled],
        aria: { labelledby: within&.fetch(:label_id), label: (field.dig(:aria, :label) unless within), describedby: field.dig(:aria, :describedby), invalid: field.dig(:aria, :invalid) } }))
      status = tag.span(**lc_piece(TagInput, :status, look, nil, { class: "lc-sr-only", data: { added: lc_t("lostcoords.ui.tag_input.added", tag: "%{tag}"),
        removed: lc_t("lostcoords.ui.tag_input.removed", tag: "%{tag}"), duplicate: lc_t("lostcoords.ui.tag_input.duplicate", tag: "%{tag}"), full: lc_t("lostcoords.ui.tag_input.full", count: max || 0) } }))

      # The tags it rendered, which unsaved changes compares the chips with.
      tag.div(**lc_root(TagInput, look, box, { data: { lc_tag_input_max: max, lc_value: tags.to_json } })) do
        safe_join([
          fallback,
          tag.ul(safe_join(tags.map { |text| lc_tag_input_tag(name, text) }), **lc_piece(TagInput, :tags, look)),
          tag.input(**field, list: list_id),
          (tag.datalist(safe_join(suggestions.map { |suggestion| tag.option(value: suggestion) }), id: list_id) if list_id),
          tag.template(lc_tag_input_tag(name, "%{tag}"), **lc_piece(TagInput, :template, look)),
          status
        ].compact)
      end
    end

    private
      # A chip. Its hidden input starts disabled: the comma field submits until the page takes over.
      def lc_tag_input_tag(name, text)
        tag.li(**lc_piece(TagInput, :tag, {})) do
          safe_join([
            tag.span(text, **lc_piece(TagInput, :text, {})),
            tag.button(lc_icon("x-mark", variant: :micro), **lc_piece(TagInput, :remove, {}, nil, { aria: { label: lc_t("lostcoords.ui.tag_input.remove", tag: text) } })),
            tag.input(type: "hidden", name: name, value: text, disabled: true)
          ])
        end
      end
  end
end
