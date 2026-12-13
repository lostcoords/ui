module Lostcoords::Ui
  module Choice
    extend Component
  end

  module Checkbox
    extend Component
  end

  module Radio
    extend Component
  end

  module Switch
    extend Component
  end

  module ChoiceGroup
    extend Component
  end

  module ChoiceHelper
    # A native checkbox in its label. The control is named by the label's text alone when it has
    # an id: or a name:. A nil label is for a row selector the row labels. class: places the label;
    # the input's own attributes, id: and aria: reach the input (Control).
    def lc_checkbox(label, **options, &block)
      Checkbox.parse(options) => [ { name:, value:, checked:, unchecked_value:, hint:, error:, variant:, icon:, shape:, input_attributes: }, attributes ]
      input = { type: "checkbox", name: name, value: value, checked: checked, class: lc_class("lc-checkbox", (shape unless shape == :square)) }
      lc_choice("checkbox", label, input, attributes, input_attributes, hint: hint, error: error, variant: variant, icon: icon, unchecked_value: unchecked_value, &block)
    end

    def lc_radio(label, **options, &block)
      Radio.parse(options) => [ { name:, value:, checked:, hint:, error:, variant:, icon:, input_attributes: }, attributes ]
      input = { type: "radio", name: name, value: value, checked: checked, class: "lc-radio" }
      lc_choice("radio", label, input, attributes, input_attributes, hint: hint, error: error, variant: variant, icon: icon, &block)
    end

    # A checkbox drawn as a switch. It submits with the form, like a checkbox. bare: is the input
    # alone, for a row that is the label.
    def lc_switch(label, **options)
      Switch.parse(options) => [ { name:, value:, checked:, unchecked_value:, hint:, error:, bare:, input_attributes: }, attributes ]
      input = { type: "checkbox", role: "switch", name: name, value: value, checked: checked, class: "lc-switch" }
      return lc_bare_switch(label, input, attributes, input_attributes, hint, error, unchecked_value) if bare

      lc_choice("switch", label, input, attributes, input_attributes, hint: hint, error: error, unchecked_value: unchecked_value)
    end

    # lc_fieldset with its checkboxes, radios or switches stacked, or in columns: side by side from sm up.
    def lc_choice_group(**options, &block)
      ChoiceGroup.parse(options) => [ { legend:, columns: }, attributes ]
      lc_fieldset(legend: legend, **lc_attributes({ data: { slot: "choice-group" } }, attributes)) do
        tag.div(style: ("--_lc-choice-columns: #{columns}" if columns), data: { slot: "choice-group-items" }, &block)
      end
    end

    private
      # The input alone, with its unchecked value's hidden field: a row that is the label names it.
      def lc_bare_switch(label, input, attributes, input_attributes, hint, error, unchecked_value)
        raise ArgumentError, "bare: renders the input alone, which the row around it labels; pass nil as the label, and no hint: or error:" if label || hint || error.present?

        input = lc_attributes(input.merge(data: { slot: "switch-input" }), lc_attributes(attributes, input_attributes))
        hidden = hidden_field_tag(input[:name], unchecked_value, id: nil, disabled: input[:disabled]) if input[:name] && !unchecked_value.nil?
        safe_join([ hidden, tag.input(**input) ].compact)
      end

      def lc_choice(slot, label, input, attributes, input_attributes, hint: nil, error: nil, variant: :default, icon: nil, unchecked_value: nil, &block)
        box, control = lc_control_attributes(attributes, :input, input_attributes)
        input = lc_attributes(input.merge(data: { slot: "#{slot}-input" }), control)
        lc_label!(label || input.dig(:aria, :label) || input.dig(:aria, :labelledby), :label)
        name = input[:name]
        base = input[:id].presence || ("#{name}_#{input[:value]}".gsub(/[^\w-]+/, "_").delete_suffix("_") if name)
        hidden = hidden_field_tag(name, unchecked_value, id: nil, disabled: input[:disabled]) if name && !unchecked_value.nil?
        content = capture(&block) if block
        lc_choice_label(slot, label, input, base, hint: hint, errors: Array(error).compact_blank, variant: variant, icon: icon, content: content, **box) do |wired|
          safe_join([ hidden, tag.input(**wired) ].compact)
        end
      end

      # The label around a choice. It yields the input's attributes wired to the label's parts, so
      # Lostcoords::Ui::FormBuilder can render Rails' own input with them. base is the id the parts'
      # ids start from; without one the label's whole text names the control. content: goes under
      # the label; attributes are the label's.
      def lc_choice_label(slot, label, input, base, hint: nil, errors: [], variant: :default, icon: nil, content: nil, **attributes)
        raise ArgumentError, "icon: leads a tile; variant: :tile draws it" if icon && variant != :tile
        raise ArgumentError, "variant: :chip is the label alone; it takes no hint:, error: or block" if variant == :chip && (hint.present? || errors.any? || content.present?)
        described = [ ("#{base}-hint" if base && hint.present?), ("#{base}-error" if base && errors.any?) ].compact
        wiring = { aria: { labelledby: ("#{base}-label" if base && label), describedby: described.join(" ").presence, invalid: (true if errors.any?) }.compact }
        control = tag.span(yield(lc_attributes(input, wiring)), data: { slot: "choice-control" })
        classes = lc_class("lc-choice", (variant unless variant == :default), (:bare unless label))
        tag.label(**lc_attributes({ class: classes, data: { slot: slot } }, attributes)) do
          next control unless label

          body = [
            tag.span(label, id: ("#{base}-label" if base), data: { slot: "choice-label" }),
            *lc_field_messages(base, hint, errors, as: :span),
            (tag.span(content, data: { slot: "choice-content" }) if content.present?)
          ].compact
          safe_join([ control, (lc_icon_badge(icon: icon, size: 8, aria: { hidden: true }) if icon), tag.span(safe_join(body), data: { slot: "choice-body" }) ].compact)
        end
      end
  end
end
