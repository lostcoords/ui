module Lostcoords::Ui
  module Toggle
    extend Component
  end

  module ToggleHelper
    # A chip that is on or off: a button that flips its own aria-pressed, or a link. A toggle never
    # opens anything: a control that shows a value and opens a chooser is lc_select_trigger, an
    # action that opens one is lc_button.
    def lc_toggle(label = nil, **options, &block)
      Toggle.parse(options) => [ { pressed:, variant:, size:, href:, current:, icon:, icon_only:, tooltip:, button_attributes: }, attributes ]
      outer, attributes = lc_icon_button_outer(:lc_toggle, tooltip, attributes, button_attributes)
      raise ArgumentError, "current: marks a link; a button toggle takes pressed:" if !current.nil? && !href
      raise ArgumentError, "pressed: marks a button; a link toggle takes current:" if pressed && href

      content = lc_toggle_content(label, icon, icon_only, &block)
      defaults = { class: lc_class("lc-toggle", variant, size, (:icon_only if icon_only)), data: { slot: "toggle" } }
      lc_icon_button_tooltip(label, tooltip, outer) do |tip|
        attributes = lc_attributes(attributes, tip)
        aria = lc_normalize_attributes(attributes).fetch(:aria, {})
        if aria.key?(:haspopup) || aria.key?(:expanded)
          raise ArgumentError, "a toggle never opens anything; use lc_select_trigger for a value or lc_button for an action"
        end
        next lc_toggle_link(content, href, current, defaults, attributes) if href

        if aria.key?(:pressed)
          raise ArgumentError, "pass pressed: or aria: { pressed: }, not both" if pressed
        else
          defaults[:aria] = { pressed: pressed }
          defaults[:data].merge!(controller: "lc-toggle")
        end
        tag.button(content, **lc_attributes(defaults, attributes, { type: "button" }))
      end
    end

    # A chip that is on or off on the server: a button_to whose press submits, such as saving a place
    # to a list. pressed: is the server's state; the page passes the URL and method: that change it
    # (method: pressed ? :delete : :post). The chip flips as the form submits and flips back if the
    # request fails (helpers/optimistic.js, which says so in the request toasts); the server's answer
    # renders it again in its new state.
    def lc_toggle_to(label = nil, url = nil, **options, &block)
      Toggle.parse(options, :lc_toggle_to) => [ { pressed:, variant:, size:, icon:, icon_only:, tooltip:, form_attributes:, button_attributes: }, attributes ]
      outer, attributes = lc_icon_button_outer(:lc_toggle_to, tooltip, attributes, button_attributes)
      url, label = label, nil if block
      raise ArgumentError, "lc_toggle_to needs a URL" if url.blank?
      raise ArgumentError, "pressed: is the server's state; lc_toggle_to sets aria-pressed itself" if lc_normalize_attributes(attributes).fetch(:aria, {}).key?(:pressed)

      content = lc_toggle_content(label, icon, icon_only, &block)
      defaults = { class: lc_class("lc-toggle", variant, size, (:icon_only if icon_only)), aria: { pressed: pressed }, data: { slot: "toggle" } }
      flip = { ":scope > button" => { "aria-pressed" => (!pressed).to_s } }
      form = lc_attributes({ class: "lc-button-form" }, form_attributes, { data: { lc_optimistic: flip.to_json } })
      lc_icon_button_tooltip(label, tooltip, outer) do |tip|
        button_to(content, url, lc_attributes(lc_attributes(defaults, attributes), tip).merge(form: form))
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
