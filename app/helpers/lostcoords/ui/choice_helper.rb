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
    end
  end

  module Checkbox
    extend Component
    component classes: %w[lc-checkbox lc-checkbox--round], slots: %w[checkbox-input]
    element :input
    argument :label, "The label's text; nil renders the control in a label that is only its hit area, which then needs aria: { label: }"
    argument :block, "Content under the label of a card, such as a preview"
    Choice.input_options(self, value: "1")
    flag :card, "Draws the whole label as a selectable tile, for plan or theme pickers; a block adds content under the label"
    option :shape, "round is a 22px circle, for rows you include or select", %i[square round]
  end

  module Radio
    extend Component
    component classes: %w[lc-radio], slots: %w[radio-input]
    element :input
    argument :label, "As on lc_checkbox"
    argument :block, "As on lc_checkbox"
    Choice.input_options(self, value: nil)
    flag :card, "As on lc_checkbox"
  end

  module Switch
    extend Component
    component classes: %w[lc-switch], variables: %w[--lc-switch-checked-thumb --lc-switch-checked-track --lc-switch-thumb --lc-switch-track]
    element :input
    argument :label, "The label's text"
    Choice.input_options(self, value: "1")
  end

  module ChoiceGroup
    extend Component
    component slots: %w[choice-group choice-group-items]
    element :fieldset, via: :lc_fieldset
    option :legend, "Names the group; the rest is lc_fieldset's", required: true
  end

  module ChoiceHelper
    # A native checkbox with its label. The control is named by the label's text alone when it has
    # an id: or a name:. A nil label is for a row selector the row labels.
    def lc_checkbox(label, **options, &block)
      Checkbox.parse(options) => [ { name:, value:, checked:, unchecked_value:, hint:, error:, card:, shape: }, attributes ]
      input = { type: "checkbox", name: name, value: value, checked: checked, class: lc_class("lc-checkbox", (shape unless shape == :square)) }
      lc_choice("checkbox", label, input, attributes, hint: hint, error: error, card: card, unchecked_value: unchecked_value, &block)
    end

    def lc_radio(label, **options, &block)
      Radio.parse(options) => [ { name:, value:, checked:, hint:, error:, card: }, attributes ]
      lc_choice("radio", label, { type: "radio", name: name, value: value, checked: checked, class: "lc-radio" }, attributes, hint: hint, error: error, card: card, &block)
    end

    # A checkbox drawn as a switch. It submits with the form, like a checkbox.
    def lc_switch(label, **options)
      Switch.parse(options) => [ { name:, value:, checked:, unchecked_value:, hint:, error: }, attributes ]
      input = { type: "checkbox", role: "switch", name: name, value: value, checked: checked, class: "lc-switch" }
      lc_choice("switch", label, input, attributes, hint: hint, error: error, unchecked_value: unchecked_value)
    end

    # lc_fieldset with its checkboxes, radios or switches stacked.
    def lc_choice_group(**options, &block)
      ChoiceGroup.parse(options) => [ { legend: }, attributes ]
      lc_fieldset(legend: legend, **lc_attributes({ data: { slot: "choice-group" } }, attributes)) do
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
