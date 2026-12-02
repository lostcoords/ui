require_relative "button_helper"

module Lostcoords::Ui
  module IconButton
    extend Component
    component helpers: %i[lc_icon_button lc_icon_button_link_to lc_icon_button_to],
      classes: %w[lc-icon-button lc-icon-button--destructive lc-icon-button--ghost lc-icon-button--glass lc-icon-button--icon-lg lc-icon-button--icon-md lc-icon-button--icon-sm lc-icon-button--inset lc-icon-button--lg lc-icon-button--outline lc-icon-button--primary lc-icon-button--quiet lc-icon-button--secondary lc-icon-button--sm lc-icon-button--square],
      slots: %w[icon-button]
    argument :label, "Its accessible name"
    argument :url, "Where it goes, as for link_to and button_to", only: %i[lc_icon_button_link_to lc_icon_button_to]
    argument :content, "Its content in place of icon:"
    option :icon, "A Heroicon name; a block renders other content instead, such as an avatar"
    option :size, "The button's size", Button.values(:size), default: :md
    option :icon_size, "The icon's size; size: by default", Button.values(:size), default: nil
    option :shape, "Its outline", %i[circle square]
    option :variant, "As on lc_button", Button.values(:variant), default: :ghost
    option :tone, "As on lc_button", Button.values(:tone)
    option :tooltip, "true shows the label on hover and keyboard focus; text shows that text and describes the button with it"
    option :form_attributes, "Attributes for button_to's form", default: {}, only: :lc_icon_button_to
    removed :variant, "use tone: :destructive", "0.18.0", value: :destructive
  end

  module IconButtonHelper
    # A button that is only an icon, named by label.
    def lc_icon_button(label, **options, &content)
      IconButton.parse(options) => [ { icon:, tooltip: } => look, attributes ]
      attributes = lc_icon_button_attributes(label, look, { type: "button" }, attributes)
      lc_icon_button_tooltip(label, tooltip) { |tip| tag.button(lc_icon_button_content(icon, &content), **lc_attributes(attributes, tip)) }
    end

    def lc_icon_button_link_to(label, url, **options, &content)
      IconButton.parse(options, :lc_icon_button_link_to) => [ { icon:, tooltip: } => look, attributes ]
      attributes = lc_icon_button_attributes(label, look, {}, attributes)
      raise ArgumentError, "Links cannot be disabled; use lc_icon_button for a disabled control" if attributes[:disabled]

      lc_icon_button_tooltip(label, tooltip) { |tip| link_to(lc_icon_button_content(icon, &content), url, lc_attributes(attributes, tip)) }
    end

    def lc_icon_button_to(label, url, **options, &content)
      IconButton.parse(options, :lc_icon_button_to) => [ { icon:, tooltip:, form_attributes: } => look, attributes ]
      attributes = lc_icon_button_attributes(label, look, {}, attributes)
      lc_icon_button_tooltip(label, tooltip) do |tip|
        button_to(lc_icon_button_content(icon, &content), url, lc_attributes(attributes, tip).merge(form: lc_button_form(form_attributes)))
      end
    end

    private
      # The classes alone, for a component whose control is an icon button with its own wiring, such as
      # a menu's icon trigger. quiet: stays out of the way until hovered, focused or open.
      def lc_icon_button_classes(quiet: false, **look)
        IconButton.parse(look) => [ { size:, icon_size:, shape:, variant:, tone: }, _ ]
        icon_size ||= size
        classes = lc_class("lc-icon-button", variant, (tone unless tone == :default), size, ("icon-#{icon_size}" unless icon_size == size),
          (shape unless shape == :circle), (:quiet if quiet))
        [ classes, (lc_glass_classes(:bar) if variant == :glass) ].compact.join(" ")
      end

      def lc_icon_button_attributes(label, look, defaults, attributes)
        classes = lc_icon_button_classes(**look.slice(:size, :icon_size, :shape, :variant, :tone))
        attributes = lc_attributes(defaults.merge(class: classes, aria: { label: label }, data: { slot: "icon-button" }), attributes)
        raise ArgumentError, "lc_icon_button requires a nonblank accessible label" if label.blank? || attributes.dig(:aria, :label).blank?

        attributes
      end

      def lc_icon_button_tooltip(label, tooltip, &control)
        return yield({}) if tooltip.nil? || tooltip == false

        tooltip == true ? lc_tooltip(label, &control) : lc_tooltip(tooltip, describes: true, &control)
      end

      def lc_icon_button_content(icon, &content)
        raise ArgumentError, "Pass icon: or a block" unless icon || content

        content ? capture(&content) : lc_icon(icon)
      end
  end
end
