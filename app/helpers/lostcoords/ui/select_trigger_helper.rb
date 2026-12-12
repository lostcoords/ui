require_relative "button_helper"

module Lostcoords::Ui
  module SelectTrigger
    extend Component
    component classes: %w[lc-select-trigger lc-select-trigger--block lc-select-trigger--field lc-select-trigger--ghost lc-select-trigger--lg lc-select-trigger--sm lc-select-trigger--subheading],
      slots: %w[select-trigger select-trigger-content select-trigger-label select-trigger-value]
    element :button
    argument :value, "The value it shows, which truncates"
    argument :content, "Its content in place of the value, such as a flag and a code"
    option :label, "What the value is (\"Currency\"), so the name reads \"Currency: EUR\"; inside lc_field the field's label names it instead"
    option :popup, "What opens: menu for a short list that applies at once (aria-expanded), dialog for a long or searchable one", %i[menu dialog], required: true
    option :variant, "filled is the picker pill, for a toolbar, header or sheet; field reads as a form field; ghost has no fill until hovered or open, for a title or nav label", %i[filled field ghost]
    option :size, "Height and padding", Button.values(:size), default: :md
    option :text, "label is its own small type; subheading sets the value at the subheading size, for a trigger that is also the title of the sheet or page it sits in", %i[label subheading]
    flag :block, "Fills the width of its row"
    option :icon, "A leading Heroicon"
    flag :required, "Set by a required lc_field's **field, which gives it aria-required: a button takes no required attribute"
    flag :selected, "Marks a filter whose value is chosen, not its rest state (data-selected): a button takes no aria-selected, so the value itself says it"
    removed :active, "use selected:", "0.24.0"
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
