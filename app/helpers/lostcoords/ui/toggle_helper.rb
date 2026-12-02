module Lostcoords::Ui
  module Toggle
    # :dashed has no fill and a dashed edge, for an optional choice among chips.
    VARIANTS = %i[filled dashed].freeze
  end

  module ToggleHelper
    # A chip that is on or off. Without href: it is a button that flips its own aria-pressed; a caller
    # that passes aria: { pressed: } owns the state, so the toggle drops its controller. With href: it
    # is a link, and current: true marks it aria-current="true" (current: :page for the page the
    # reader is on). A toggle never opens anything: a control that shows a value and opens a chooser
    # is lc_select_trigger, an action that opens one is lc_button. A chip that submits with a form is
    # an lc_toggle_group(variant: :pills, name:) item.
    # icon: adds a leading icon (a name, or your own markup such as an emoji); with icon_only: true
    # the toggle is a square of just the icon and the label stays as its accessible name. tooltip: works as on lc_icon_button.
    def lc_toggle(label = nil, pressed: false, variant: :filled, size: :md, href: nil, current: nil, icon: nil, icon_only: false, tooltip: nil, **attributes, &block)
      variant = lc_option!(:variant, variant, Toggle::VARIANTS)
      size = lc_option!(:size, size, Button::SIZES)
      raise ArgumentError, "name: was removed in 0.18.0; a chip that submits is an lc_toggle_group(variant: :pills, name:) item" if attributes.key?(:name)
      raise ArgumentError, "current: marks a link; a button toggle takes pressed:" if !current.nil? && !href
      raise ArgumentError, "pressed: marks a button; a link toggle takes current:" if pressed && href

      content = lc_toggle_content(label, icon, icon_only, &block)
      defaults = { class: lc_class("lc-toggle", variant, size, (:icon_only if icon_only)), data: { slot: "toggle" } }
      lc_icon_button_tooltip(label, tooltip) do |tip|
        attributes = lc_attributes(attributes, tip)
        aria = lc_normalize_attributes(attributes).fetch(:aria, {})
        if aria.key?(:haspopup) || aria.key?(:expanded)
          raise ArgumentError, "a toggle never opens anything; use lc_select_trigger for a value or lc_button for an action"
        end
        next lc_toggle_link(content, href, current, defaults, attributes) if href

        if aria.key?(:pressed)
          raise ArgumentError, "pass pressed: or aria: { pressed: }, not both" if pressed
        else
          defaults[:aria] = { pressed: pressed ? true : false }
          defaults[:data].merge!(controller: "lc-toggle", action: "click->lc-toggle#toggle")
        end
        tag.button(content, **lc_attributes(defaults, attributes, { type: "button" }))
      end
    end

    private
      def lc_toggle_content(label, icon, icon_only, &block)
        raise ArgumentError, "icon_only: true needs icon: and a label, not a block" if icon_only && (icon.nil? || label.blank? || block)

        content = block ? capture(&block) : label
        return content unless icon

        # Your own markup, such as an emoji, stands where an icon would, hidden from assistive technology.
        data = { icon: ("inline-start" unless icon_only) }
        glyph = icon.is_a?(ActiveSupport::SafeBuffer) ? tag.span(icon, aria: { hidden: true }, data: { icon: data[:icon] || "only" }) : lc_icon(icon, data: data)
        safe_join([ glyph, (icon_only ? tag.span(label, class: "lc-sr-only") : content) ])
      end

      def lc_toggle_link(content, href, current, defaults, attributes)
        raise ArgumentError, "a link can't be disabled; render it as a button instead" if attributes.key?(:disabled)
        raise ArgumentError, "Invalid current: #{current.inspect}. Expected true, false, nil or :page" unless [ true, false, nil, :page, "page" ].include?(current)

        link_to(content, href, **lc_attributes(defaults.merge(aria: { current: (current == true ? "true" : current.presence&.to_s) }), attributes))
      end
  end
end
