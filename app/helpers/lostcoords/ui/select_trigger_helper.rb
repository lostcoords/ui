require_relative "button_helper"

module Lostcoords::Ui
  module SelectTrigger
    extend Component
  end

  module SelectTriggerHelper
    # A button that shows the current value and opens something to change it. value is the visible
    # content, a string that truncates; a block renders its own, such as a flag and a code. Inside
    # lc_field, with the field's id, aria-labelledby reads the field's label, then the value.
    def lc_select_trigger(value = nil, **options, &content)
      SelectTrigger.parse(options) => [ { label:, popup:, variant:, size:, text:, block:, icon:, selected: }, attributes ]
      raise ArgumentError, "lc_select_trigger takes a value or a block, not both" if value.present? && content
      raise ArgumentError, "lc_select_trigger needs a value or a block" if value.blank? && !content
      raise ArgumentError, "selected: marks a chosen filter; a :field trigger holds a form value" if selected && variant == :field

      aria = lc_normalize_attributes(attributes).fetch(:aria, {})
      raise ArgumentError, "a select trigger opens something; it never takes aria-pressed" if aria.key?(:pressed)
      raise ArgumentError, "a select trigger is named by label: and its value; drop aria-label" if aria.key?(:label)
      if aria.key?(:haspopup) && aria[:haspopup].to_s != popup.to_s
        raise ArgumentError, "aria-haspopup #{aria[:haspopup].inspect} disagrees with popup: #{popup.inspect}"
      end

      field = @_lc_field if @_lc_field && attributes[:id].to_s == @_lc_field[:id]
      if field
        raise ArgumentError, "inside lc_field the field's label names the trigger; drop label:" if label
        raise ArgumentError, "the field's label names the trigger; drop aria-labelledby" if aria.key?(:labelledby)
      else
        lc_label!(label, :label)
      end

      value_id = "#{field[:id]}-value" if field
      body = content ? tag.span(capture(&content), id: value_id, data: { slot: "select-trigger-content" }) : tag.span(value, id: value_id, data: { slot: "select-trigger-value" })
      name = tag.span(lc_t("lostcoords.ui.select_trigger.name", label: label), class: "lc-sr-only", data: { slot: "select-trigger-label" }) unless field
      glyph = lc_icon(icon, data: { icon: "inline-start" }) if icon
      chevron = lc_icon("chevron-down", variant: :mini, data: { icon: "inline-end" })
      defaults = { type: "button", class: lc_class("lc-select-trigger", variant, size, (text unless text == :label), (:block if block)),
        aria: { haspopup: popup, expanded: (false if popup == :menu), labelledby: ("#{field[:label_id]} #{value_id}" if field) },
        data: { slot: "select-trigger", selected: (true if selected) } }
      tag.button(safe_join([ name, glyph, body, chevron ].compact), **lc_attributes(defaults, attributes))
    end
  end
end
