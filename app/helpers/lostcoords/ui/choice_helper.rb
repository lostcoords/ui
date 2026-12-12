module Lostcoords::Ui
  module Choice
    extend Component
    component helpers: [], classes: %w[lc-choice lc-choice--bare lc-choice--card], slots: %w[choice-body choice-content choice-control choice-label]

    # What a checkbox, a radio and a switch share.
    def self.input_options(component, value:)
      component.option :name, "The input's name", required: !value
      component.option :value, "The input's value", default: value, required: !value
      component.flag :checked, "Starts checked"
      component.option :unchecked_value, "Submitted while unchecked, as Rails' check_box does; nil omits it", default: "0", allow_nil: true if value
      component.option :hint, "A line under the label that describes the control"
      component.option :error, "As hint:, and marks the control invalid"
      component.option :input_attributes, "Attributes for the <input> beyond its id, aria: and its own (disabled:, required:, form:), which reach it as keywords, such as its data:; class: and the rest place the label", default: {}
    end
  end

  module Checkbox
    extend Component
    component classes: %w[lc-checkbox lc-checkbox--round], slots: %w[checkbox-input]
    element :label, :input
    argument :label, "The label's text; nil renders the control in a label that is only its hit area, which then needs aria: { label: }"
    argument :block, "Content under the label of a card, such as a preview"
    Choice.input_options(self, value: "1")
    option :variant, "card draws the whole label as a selectable tile, for plan or theme pickers; a block adds content under the label", %i[default card]
    option :shape, "round is a 22px circle, for rows you include or select", %i[square round]
    removed :card, "use variant: :card", "0.24.0"
  end

  module Radio
    extend Component
    component classes: %w[lc-radio], slots: %w[radio-input]
    element :label, :input
    argument :label, "As on lc_checkbox"
    argument :block, "As on lc_checkbox"
    Choice.input_options(self, value: nil)
    option :variant, "As on lc_checkbox", Checkbox.values(:variant)
    removed :card, "use variant: :card", "0.24.0"
  end

  module Switch
    extend Component
    component classes: %w[lc-switch], slots: %w[switch-input], variables: %w[--lc-switch-checked-thumb --lc-switch-checked-track --lc-switch-thumb --lc-switch-track]
    element :label, :input
    argument :label, "The label's text; nil renders the control in a label that is only its hit area, as on lc_checkbox, or with bare: only the input"
    Choice.input_options(self, value: "1")
    flag :bare, "Renders only the <input role=\"switch\">, for a row that is already the label, such as lc_list_row as: :label; label is nil, and class: and the rest land on the input, which the row's text names. No hint: or error:"
  end

  module ChoiceGroup
    extend Component
    component slots: %w[choice-group choice-group-items]
    element :fieldset, via: :lc_fieldset
    option :legend, "Names the group; the rest is lc_fieldset's", required: true
  end

  module ChoiceHelper
    # A native checkbox in its label. The control is named by the label's text alone when it has
    # an id: or a name:. A nil label is for a row selector the row labels. class: places the label;
    # the input's own attributes, id: and aria: reach the input (Control).
    def lc_checkbox(label, **options, &block)
      Checkbox.parse(options) => [ { name:, value:, checked:, unchecked_value:, hint:, error:, variant:, shape:, input_attributes: }, attributes ]
      input = { type: "checkbox", name: name, value: value, checked: checked, class: lc_class("lc-checkbox", (shape unless shape == :square)) }
      lc_choice("checkbox", label, input, attributes, input_attributes, hint: hint, error: error, variant: variant, unchecked_value: unchecked_value, &block)
    end

    def lc_radio(label, **options, &block)
      Radio.parse(options) => [ { name:, value:, checked:, hint:, error:, variant:, input_attributes: }, attributes ]
      input = { type: "radio", name: name, value: value, checked: checked, class: "lc-radio" }
      lc_choice("radio", label, input, attributes, input_attributes, hint: hint, error: error, variant: variant, &block)
    end

    # A checkbox drawn as a switch. It submits with the form, like a checkbox. bare: is the input
    # alone, for a row that is the label.
    def lc_switch(label, **options)
      Switch.parse(options) => [ { name:, value:, checked:, unchecked_value:, hint:, error:, bare:, input_attributes: }, attributes ]
      input = { type: "checkbox", role: "switch", name: name, value: value, checked: checked, class: "lc-switch" }
      return lc_bare_switch(label, input, attributes, input_attributes, hint, error, unchecked_value) if bare

      lc_choice("switch", label, input, attributes, input_attributes, hint: hint, error: error, unchecked_value: unchecked_value)
    end

    # lc_fieldset with its checkboxes, radios or switches stacked.
    def lc_choice_group(**options, &block)
      ChoiceGroup.parse(options) => [ { legend: }, attributes ]
      lc_fieldset(legend: legend, **lc_attributes({ data: { slot: "choice-group" } }, attributes)) do
        tag.div(data: { slot: "choice-group-items" }, &block)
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

      def lc_choice(slot, label, input, attributes, input_attributes, hint: nil, error: nil, variant: :default, unchecked_value: nil, &block)
        box, control = lc_control_attributes(attributes, :input, input_attributes)
        input = lc_attributes(input.merge(data: { slot: "#{slot}-input" }), control)
        lc_label!(label || input.dig(:aria, :label) || input.dig(:aria, :labelledby), :label)
        name = input[:name]
        base = input[:id].presence || ("#{name}_#{input[:value]}".gsub(/[^\w-]+/, "_").delete_suffix("_") if name)
        hidden = hidden_field_tag(name, unchecked_value, id: nil, disabled: input[:disabled]) if name && !unchecked_value.nil?
        content = capture(&block) if block
        lc_choice_label(slot, label, input, base, hint: hint, errors: Array(error).compact_blank, variant: variant, content: content, **box) do |wired|
          safe_join([ hidden, tag.input(**wired) ].compact)
        end
      end

      # The label around a choice. It yields the input's attributes wired to the label's parts, so
      # Lostcoords::Ui::FormBuilder can render Rails' own input with them. base is the id the parts'
      # ids start from; without one the label's whole text names the control. content: goes under
      # the label; attributes are the label's.
      def lc_choice_label(slot, label, input, base, hint: nil, errors: [], variant: :default, content: nil, **attributes)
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
          safe_join([ control, tag.span(safe_join(body), data: { slot: "choice-body" }) ])
        end
      end
  end
end
