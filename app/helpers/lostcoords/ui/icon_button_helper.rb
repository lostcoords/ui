require_relative "button_helper"

module Lostcoords::Ui
  module IconButton
    extend Component
    component helpers: %i[lc_icon_button lc_icon_button_link_to lc_icon_button_to],
      classes: %w[lc-icon-button lc-icon-button--destructive lc-icon-button--elevated lc-icon-button--ghost lc-icon-button--glass lc-icon-button--icon-lg lc-icon-button--icon-md lc-icon-button--icon-sm lc-icon-button--inset lc-icon-button--lg lc-icon-button--outline lc-icon-button--primary lc-icon-button--quiet lc-icon-button--secondary lc-icon-button--sm lc-icon-button--square],
      slots: %w[icon-button icon-button-count]
    element :button, only: :lc_icon_button
    element :a, only: :lc_icon_button_link_to
    element :button, via: :button_to, only: :lc_icon_button_to
    argument :label, "Its accessible name"
    argument :url, "Where it goes, as for link_to and button_to", only: %i[lc_icon_button_link_to lc_icon_button_to]
    argument :content, "Its content in place of icon:"
    option :icon, "A Heroicon name; a block renders other content instead, such as an avatar"
    option :size, "The button's size", Button.values(:size), default: :md
    option :icon_size, "The icon's size; size: by default", Button.values(:size), default: nil
    option :shape, "Its corners: round is a circle, square the kit's radius", %i[round square]
    option :variant, "As on lc_button", Button.values(:variant), default: :ghost
    option :tone, "As on lc_button", Button.values(:tone)
    flag :elevated, "As on lc_button, a shadow and the page's fill for a ghost or outline one, for a control over a map or a photo"
    option :tooltip, "true shows the label on hover and keyboard focus; text shows that text and describes the button with it. The lc-tooltip span around the button is then its outer element, which class: and the other attributes land on"
    option :button_attributes, "Attributes for the button itself (the link of lc_icon_button_link_to), such as its id:, aria:, data: or disabled:; they join the rest without tooltip:, when the button is the outer element", default: {}
    option :form_attributes, "Attributes for button_to's form", default: {}, only: :lc_icon_button_to
    option :count, "A number in a badge on its corner, such as the filters that are on or the requests waiting; 0 shows none, and past 99 it reads 99+", [ Integer ], default: nil
    option :count_label, "What a screen reader hears for the count, which describes the button, %{count} standing for it; the number by default"
    aria "aria-describedby", "With count:, names the badge, so a screen reader says the count after the button's name"
    removed :shape, "use shape: :round", "0.24.0", value: :circle
  end

  module IconButtonHelper
    # A button that is only an icon, named by label.
    # class: lands on its outer element: the button, or with tooltip: the lc-tooltip span around it;
    # button_attributes: always reach the button.
    def lc_icon_button(label, **options, &content)
      IconButton.parse(options) => [ { icon:, tooltip:, count:, count_label:, button_attributes: } => look, attributes ]
      outer, control = lc_icon_button_outer(:lc_icon_button, tooltip, attributes, button_attributes)
      control, badge = lc_icon_button_count(lc_icon_button_attributes(label, look, { type: "button" }, control), count, count_label)
      lc_icon_button_tooltip(label, tooltip, outer) { |tip| tag.button(lc_icon_button_content(icon, badge, &content), **lc_attributes(control, tip)) }
    end

    def lc_icon_button_link_to(label, url, **options, &content)
      IconButton.parse(options, :lc_icon_button_link_to) => [ { icon:, tooltip:, count:, count_label:, button_attributes: } => look, attributes ]
      outer, control = lc_icon_button_outer(:lc_icon_button_link_to, tooltip, attributes, button_attributes)
      control, badge = lc_icon_button_count(lc_icon_button_attributes(label, look, {}, control), count, count_label)
      raise ArgumentError, "Links cannot be disabled; use lc_icon_button for a disabled control" if control[:disabled]

      lc_icon_button_tooltip(label, tooltip, outer) { |tip| link_to(lc_icon_button_content(icon, badge, &content), url, lc_attributes(control, tip)) }
    end

    def lc_icon_button_to(label, url, **options, &content)
      IconButton.parse(options, :lc_icon_button_to) => [ { icon:, tooltip:, form_attributes:, count:, count_label:, button_attributes: } => look, attributes ]
      outer, control = lc_icon_button_outer(:lc_icon_button_to, tooltip, attributes, button_attributes)
      control, badge = lc_icon_button_count(lc_icon_button_attributes(label, look, {}, control), count, count_label)
      lc_icon_button_tooltip(label, tooltip, outer) do |tip|
        button_to(lc_icon_button_content(icon, badge, &content), url, lc_attributes(control, tip).merge(form: lc_button_form(form_attributes)))
      end
    end

    private
      # The classes alone, for a component whose control is an icon button with its own wiring, such as
      # a menu's icon trigger. quiet: stays out of the way until hovered, focused or open.
      def lc_icon_button_classes(quiet: false, **look)
        IconButton.parse(look) => [ { size:, icon_size:, shape:, variant:, tone:, elevated: }, _ ]
        raise ArgumentError, "elevated: lifts a button off what is behind it; a glass one already floats" if elevated && variant == :glass

        icon_size ||= size
        classes = lc_class("lc-icon-button", variant, (tone unless tone == :default), size, ("icon-#{icon_size}" unless icon_size == size),
          (shape unless shape == :round), (:elevated if elevated), (:quiet if quiet))
        [ classes, (lc_glass_classes(:bar) if variant == :glass) ].compact.join(" ")
      end

      def lc_icon_button_attributes(label, look, defaults, attributes)
        classes = lc_icon_button_classes(**look.slice(:size, :icon_size, :shape, :variant, :tone, :elevated))
        attributes = lc_attributes(defaults.merge(class: classes, aria: { label: label }, data: { slot: "icon-button" }), attributes)
        raise ArgumentError, "lc_icon_button requires a nonblank accessible label" if label.blank? || attributes.dig(:aria, :label).blank?

        attributes
      end

      # [outer, control]: the attributes of the outer element and of the button. Without tooltip: the
      # button is the outer element and takes both. With it the span around it takes attributes, so a
      # keyword only a button or link takes raises, naming button_attributes:; button_to's own
      # (method:, params:) stay with it.
      def lc_icon_button_outer(taker, tooltip, attributes, button_attributes)
        return [ {}, lc_attributes(attributes, button_attributes) ] if tooltip.nil? || tooltip == false

        via = Component.for(taker).element_for(taker).via.flat_map { Component::Html::VIA.fetch(it, []).to_a }.to_set
        attributes = lc_normalize_attributes(attributes)
        own, outer = attributes.partition { |key, _| via.include?(key.to_s) }.map(&:to_h)
        stray = outer.keys.reject { Component::Html.attribute?(it, %w[span]) }
        raise ArgumentError, "#{taker} with tooltip: puts #{stray.map { "#{it}:" }.join(', ')} on the span around the button; pass #{stray.one? ? 'it' : 'them'} in button_attributes:" if stray.any?

        [ outer, lc_attributes(own, button_attributes) ]
      end

      # outer: the attributes of the lc-tooltip span, when there is one.
      def lc_icon_button_tooltip(label, tooltip, outer = {}, &control)
        return yield({}) if tooltip.nil? || tooltip == false

        tooltip == true ? lc_tooltip_span(label, false, nil, :top, outer, &control) : lc_tooltip_span(tooltip, true, nil, :top, outer, &control)
      end

      def lc_icon_button_content(icon, badge = nil, &content)
        raise ArgumentError, "Pass icon: or a block" unless icon || content

        safe_join([ (content ? capture(&content) : lc_icon(icon)), badge ].compact)
      end

      # count: draws the number on the button's corner, for the eye only. The badge draws it from
      # data-count (icon-button.css), so the button holds no text its name leaves out (WCAG 2.5.3);
      # a hidden span describes the button (aria-describedby), so a screen reader says the name,
      # then the count or count_label:.
      def lc_icon_button_count(attributes, count, count_label)
        raise ArgumentError, "count: is a whole number of 0 or more" if count&.negative?
        raise ArgumentError, "count_label: describes count:; pass a count" if count_label && count.nil?
        return [ attributes, nil ] unless count&.positive?

        id = "#{attributes[:id].presence || "lc-count-#{SecureRandom.alphanumeric(8)}"}-count"
        spoken = count_label ? count_label.to_s.gsub("%{count}", count.to_s) : count.to_s
        badge = tag.span(aria: { hidden: true }, data: { slot: "icon-button-count", count: count > 99 ? "99+" : count.to_s })
        description = tag.span(spoken, id: id, hidden: true)
        [ lc_attributes(attributes, { aria: { describedby: id } }), safe_join([ badge, description ]) ]
      end
  end
end
