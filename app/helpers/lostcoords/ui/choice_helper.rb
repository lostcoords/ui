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
      Checkbox.parse(options) => [ look, attributes ]
      lc_choice(Checkbox, look, label, attributes, &block)
    end

    def lc_radio(label, **options, &block)
      Radio.parse(options) => [ look, attributes ]
      lc_choice(Radio, look, label, attributes, &block)
    end

    # A checkbox drawn as a switch. It submits with the form, like a checkbox. bare: is the input
    # alone, for a row that is the label.
    def lc_switch(label, **options)
      Switch.parse(options) => [ look, attributes ]
      return lc_bare_switch(label, look, attributes) if look[:bare]

      lc_choice(Switch, look, label, attributes)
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
      def lc_bare_switch(label, look, attributes)
        raise ArgumentError, "bare: renders the input alone, which the row around it labels; pass nil as the label, and no hint: or error:" if label || look[:hint] || look[:error].present?

        input = lc_piece(Switch, :input, look, lc_attributes(attributes, look[:input_attributes]), look.slice(:name, :value, :checked))
        hidden = hidden_field_tag(input[:name], look[:unchecked_value], id: nil, disabled: input[:disabled]) if input[:name] && !look[:unchecked_value].nil?
        safe_join([ hidden, tag.input(**input) ].compact)
      end

      # A native checkbox, radio or switch in its label: the component's input piece is the control.
      def lc_choice(component, look, label, attributes, &block)
        box, control = lc_control_attributes(attributes, :input, look[:input_attributes])
        input = lc_piece(component, :input, look, control, look.slice(:name, :value, :checked))
        lc_label!(label || input.dig(:aria, :label) || input.dig(:aria, :labelledby), :label)
        name = input[:name]
        base = input[:id].presence || ("#{name}_#{input[:value]}".gsub(/[^\w-]+/, "_").delete_suffix("_") if name)
        hidden = hidden_field_tag(name, look[:unchecked_value], id: nil, disabled: input[:disabled]) if name && !look[:unchecked_value].nil?
        content = capture(&block) if block
        lc_choice_label(component.name.demodulize.underscore, label, input, base, hint: look[:hint], errors: Array(look[:error]).compact_blank, variant: look.fetch(:variant, :default), icon: look[:icon], content: content, **box) do |wired|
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
        control = tag.span(yield(lc_attributes(input, wiring)), **lc_piece(Choice, :control, {}))
        defaults = { data: { slot: }, class: (Toggle.root.fetch("class") if variant == :chip) }
        tag.label(**lc_root(Choice, { variant:, bare: !label }, attributes, defaults)) do
          next control unless label

          body = [
            tag.span(label, **lc_piece(Choice, :label, {}, nil, { id: ("#{base}-label" if base) })),
            *lc_field_messages(base, hint, errors, as: :span),
            (tag.span(content, **lc_piece(Choice, :content, {})) if content.present?)
          ].compact
          safe_join([ control, (lc_icon_badge(icon: icon, size: 8, aria: { hidden: true }) if icon), tag.span(safe_join(body), **lc_piece(Choice, :body, {})) ].compact)
        end
      end
  end
end
