module Lostcoords::Ui
  module Toggle
    extend Component
    component helpers: %i[lc_toggle lc_toggle_to], classes: %w[lc-toggle lc-toggle--dashed lc-toggle--icon-only lc-toggle--lg lc-toggle--sm], slots: %w[toggle],
      controllers: %w[lc-toggle],
      variables: %w[--lc-pill-bg --lc-toggle-selected-bg --lc-toggle-selected-shadow --lc-toggle-track]
    event "lc-toggle:change", "The toggle was pressed or released", detail: { pressed: "Whether it is pressed now" }
    element :button, :a, only: :lc_toggle
    element :button, via: :button_to, only: :lc_toggle_to
    argument :label, "Its text; or pass a block"
    argument :url, "Where its form submits, as for button_to; with a block it is the first argument", only: :lc_toggle_to
    flag :pressed, "Starts on; aria: { pressed: } instead means the caller owns the state and the toggle drops its controller. On lc_toggle_to, whether the server's state is on"
    option :variant, "filled, or dashed with no fill, for an optional choice among chips", %i[filled dashed]
    option :size, "Height and padding", %i[md sm lg]
    option :href, "Makes it a link", only: :lc_toggle
    option :current, "On a link: true for aria-current=\"true\", :page for the page the reader is on", [ true, false, :page ], default: nil, only: :lc_toggle
    option :form_attributes, "Attributes for button_to's form", default: {}, only: :lc_toggle_to
    option :icon, "A leading icon: a Heroicon name, or your own markup such as an emoji"
    flag :icon_only, "A square of just the icon; the label stays its accessible name"
    option :tooltip, "Text that describes it, or true to echo the label, as on lc_icon_button; the lc-tooltip span around it is then its outer element, which class: and the other attributes land on"
    option :button_attributes, "Attributes for the toggle's own button (or link), such as its id:, aria:, data: or disabled:; they join the rest without tooltip:", default: {}
    pattern "button"
    aria "aria-pressed", "true while it is on; a press flips it. lc_toggle_to flips it as its form submits, and back if the request fails"
    aria "aria-current", "On a link chip (href:) to the page the reader is on"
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
          defaults[:data].merge!(controller: "lc-toggle", action: "click->lc-toggle#toggle")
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
