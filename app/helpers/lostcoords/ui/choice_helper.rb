module Lostcoords::Ui
  module Choice
    # :round is a 22px circle, for rows you include or select (who splits a bill, which items to act on).
    CHECKBOX_SHAPES = %i[square round].freeze
  end

  module ChoiceHelper
    # A native checkbox with its label. unchecked_value: submits a value when unchecked, like Rails'
    # check_box; pass nil to omit it. hint: sits under the label and describes the control; error: does
    # too and marks it invalid. card: true draws the whole label as a selectable tile, for plan or
    # theme pickers, and a block adds content under the label, such as a preview. The control is named
    # by the label's text alone when it has an id: or a name:.
    # A nil label renders the checkbox in a label that is only its hit area, for a row selector the
    # row labels, which then needs aria: { label: } or aria: { labelledby: }.
    def lc_checkbox(label, name: nil, value: "1", checked: false, unchecked_value: "0", hint: nil, error: nil, card: false, shape: :square, **attributes, &block)
      shape = lc_option!(:shape, shape, Choice::CHECKBOX_SHAPES)
      input = { type: "checkbox", name: name, value: value, checked: checked, class: lc_class("lc-checkbox", (shape unless shape == :square)) }
      lc_choice("checkbox", label, input, attributes, hint: hint, error: error, card: card, unchecked_value: unchecked_value, &block)
    end

    def lc_radio(label, name:, value:, checked: false, hint: nil, error: nil, card: false, **attributes, &block)
      lc_choice("radio", label, { type: "radio", name: name, value: value, checked: checked, class: "lc-radio" }, attributes, hint: hint, error: error, card: card, &block)
    end

    # A checkbox drawn as a switch. It submits with the form, like a checkbox.
    def lc_switch(label, name: nil, value: "1", checked: false, unchecked_value: "0", hint: nil, error: nil, **attributes)
      input = { type: "checkbox", role: "switch", name: name, value: value, checked: checked, class: "lc-switch" }
      lc_choice("switch", label, input, attributes, hint: hint, error: error, unchecked_value: unchecked_value)
    end

    # lc_fieldset with its checkboxes, radios or switches stacked.
    def lc_choice_group(legend:, **options, &block)
      lc_fieldset(legend: legend, **lc_attributes({ data: { slot: "choice-group" } }, options)) do
        tag.div(data: { slot: "choice-group-items" }, &block)
      end
    end

    private
      def lc_choice(slot, label, input, attributes, hint: nil, error: nil, card: false, unchecked_value: nil, &block)
        input = lc_attributes(input.merge(data: { slot: "#{slot}-input" }), attributes)
        lc_label!(label || input.dig(:aria, :label) || input.dig(:aria, :labelledby), :label)
        name = input[:name]
        base = input[:id].presence || ("#{name}_#{input[:value]}".gsub(/[^\w-]+/, "_").delete_suffix("_") if name)
        hidden = hidden_field_tag(name, unchecked_value, id: nil, disabled: input[:disabled]) if name && !unchecked_value.nil?
        content = capture(&block) if block
        lc_choice_label(slot, label, input, base, hint: hint, errors: Array(error).compact_blank, card: card, content: content) do |wired|
          safe_join([ hidden, tag.input(**wired) ].compact)
        end
      end

      # The label around a choice. It yields the input's attributes wired to the label's parts, so
      # Lostcoords::Ui::FormBuilder can render Rails' own input with them. base is the id the parts'
      # ids start from; without one the label's whole text names the control. content: goes under
      # the label.
      def lc_choice_label(slot, label, input, base, hint: nil, errors: [], card: false, content: nil, **attributes)
        described = [ ("#{base}-hint" if base && hint.present?), ("#{base}-error" if base && errors.any?) ].compact
        wiring = { aria: { labelledby: ("#{base}-label" if base && label), describedby: described.join(" ").presence, invalid: (true if errors.any?) } }
        control = tag.span(yield(lc_attributes(input, wiring)), data: { slot: "choice-control" })
        classes = lc_class("lc-choice", (:card if card), (:bare unless label))
        tag.label(**lc_attributes({ class: classes, data: { slot: slot } }, attributes)) do
          next control unless label

          body = [
            tag.span(label, id: ("#{base}-label" if base), data: { slot: "choice-label" }),
            *lc_field_messages(base, hint, errors, as: :span),
            (tag.span(content, data: { slot: "choice-content" }) if content.present?)
          ].compact
          safe_join([ control, tag.span(safe_join(body), data: { slot: "choice-body" }) ])
        end
      end
  end
end
