module Lostcoords::Ui
  module TagInput
    extend Component
    component classes: %w[lc-tag-input lc-tag-input-field],
      slots: %w[tag-input tag-input-fallback tag-input-field tag-input-remove tag-input-status tag-input-tag tag-input-tags tag-input-template tag-input-text],
      attributes: %w[data-lc-tag-input-max]
    element :div, :input
    option :name, "The name every tag submits under, with [] added: \"place[tags]\" submits place[tags][] once per tag", required: true
    option :value, "The tags it starts with", default: []
    option :suggestions, "Tags offered as the person types, from a native <datalist>"
    option :max, "The most tags it takes; nil for no limit", [ Integer ], default: nil
    option :input_attributes, "Attributes for the text field beyond its id, aria: and its own (placeholder:, disabled:), which reach it as keywords, such as its data:; class: and the rest place the box that holds the tags and the field", default: {}
    removed :wrapper_attributes, "class: and the box's other attributes go on lc_tag_input itself; input_attributes: takes the text field's", "0.24.0"
    key "Enter", "Adds what was typed as a tag, as a comma does"
    key "Backspace", "In an empty field, removes the last tag"
    aria "<ul>", "The tags, each with a button named for the tag it removes"
    aria "role=status", "Reads out each tag added or removed"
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
      TagInput.parse(options) => [ { name:, value:, suggestions:, max:, input_attributes: }, attributes ]
      lc_label!(name, :name)
      raise ArgumentError, "Invalid max: #{max}. It takes at least one tag" if max && !max.positive?

      name = name.to_s.end_with?("[]") ? name.to_s : "#{name}[]"
      tags = Array(value).map { |text| text.to_s.strip }.compact_blank.uniq
      box, control = lc_control_attributes(attributes, :input, input_attributes)
      field = lc_attributes({ type: "text", class: "lc-tag-input-field", autocomplete: "off", enterkeyhint: "enter", data: { slot: "tag-input-field" } }, control)
      lc_label!(field[:id] || field.dig(:aria, :label) || field.dig(:aria, :labelledby), :label)
      # The field holds only the tag being typed, so an empty one is no missing answer: it says so instead.
      field.delete(:required)
      list_id = "#{field[:id] || name.parameterize}-suggestions" if suggestions.present?
      within = @_lc_field
      # Read without JavaScript, so it is named and described as the field is.
      fallback = tag.input(type: "text", name: name, value: tags.join(", "), class: "lc-tag-input-field", autocomplete: "off", disabled: field[:disabled],
        aria: { labelledby: within&.fetch(:label_id), label: (field.dig(:aria, :label) unless within), describedby: field.dig(:aria, :describedby), invalid: field.dig(:aria, :invalid) },
        data: { slot: "tag-input-fallback" })
      status = tag.span(class: "lc-sr-only", role: "status", data: { slot: "tag-input-status", added: lc_t("lostcoords.ui.tag_input.added", tag: "%{tag}"),
        removed: lc_t("lostcoords.ui.tag_input.removed", tag: "%{tag}"), duplicate: lc_t("lostcoords.ui.tag_input.duplicate", tag: "%{tag}"), full: lc_t("lostcoords.ui.tag_input.full", count: max || 0) })

      # The tags it rendered, which unsaved changes compares the chips with.
      defaults = { class: "lc-tag-input", data: { slot: "tag-input", lc_tag_input_max: max, lc_value: tags.to_json } }
      tag.div(**lc_attributes(defaults, box)) do
        safe_join([
          fallback,
          tag.ul(safe_join(tags.map { |text| lc_tag_input_tag(name, text) }), data: { slot: "tag-input-tags" }),
          tag.input(**field, list: list_id),
          (tag.datalist(safe_join(suggestions.map { |suggestion| tag.option(value: suggestion) }), id: list_id) if list_id),
          tag.template(lc_tag_input_tag(name, "%{tag}"), data: { slot: "tag-input-template" }),
          status
        ].compact)
      end
    end

    private
      # A chip. Its hidden input starts disabled: the comma field submits until the page takes over.
      def lc_tag_input_tag(name, text)
        tag.li(data: { slot: "tag-input-tag" }) do
          safe_join([
            tag.span(text, data: { slot: "tag-input-text" }),
            tag.button(lc_icon("x-mark", variant: :micro), type: "button", aria: { label: lc_t("lostcoords.ui.tag_input.remove", tag: text) }, data: { slot: "tag-input-remove" }),
            tag.input(type: "hidden", name: name, value: text, disabled: true)
          ])
        end
      end
  end
end
