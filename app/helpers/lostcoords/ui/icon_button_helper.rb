module Lostcoords::Ui
  module IconButton
    SHAPES = %i[circle square].freeze
  end

  module IconButtonHelper
    # A button that is only an icon, named by label. A block replaces the icon with custom content,
    # such as an avatar or two stacked icons. tooltip: true shows the label on hover and keyboard
    # focus; tooltip: "text" shows that text instead and describes the button with it.
    def lc_icon_button(label, icon: nil, size: :md, icon_size: size, shape: :circle, variant: :ghost, tone: :default, tooltip: nil, **attributes, &content)
      attributes = lc_icon_button_attributes(label, size, icon_size, shape, variant, tone, { type: "button" }, attributes)
      lc_icon_button_tooltip(label, tooltip) { |tip| tag.button(lc_icon_button_content(icon, &content), **lc_attributes(attributes, tip)) }
    end

    def lc_icon_button_link_to(label, url, icon: nil, size: :md, icon_size: size, shape: :circle, variant: :ghost, tone: :default, tooltip: nil, **attributes, &content)
      attributes = lc_icon_button_attributes(label, size, icon_size, shape, variant, tone, {}, attributes)
      raise ArgumentError, "Links cannot be disabled; use lc_icon_button for a disabled control" if attributes[:disabled]

      lc_icon_button_tooltip(label, tooltip) { |tip| link_to(lc_icon_button_content(icon, &content), url, lc_attributes(attributes, tip)) }
    end

    def lc_icon_button_to(label, url, icon: nil, size: :md, icon_size: size, shape: :circle, variant: :ghost, tone: :default, tooltip: nil, form_attributes: {}, **attributes, &content)
      attributes = lc_icon_button_attributes(label, size, icon_size, shape, variant, tone, {}, attributes)
      lc_icon_button_tooltip(label, tooltip) do |tip|
        button_to(lc_icon_button_content(icon, &content), url, lc_attributes(attributes, tip).merge(form: lc_button_form(form_attributes)))
      end
    end

    private
      # The classes alone, for a component whose control is an icon button with its own wiring, such as
      # a menu's icon trigger. quiet: stays out of the way until hovered, focused or open.
      def lc_icon_button_classes(size: :md, icon_size: size, shape: :circle, variant: :ghost, tone: :default, quiet: false)
        raise ArgumentError, "variant: :destructive was removed in 0.18.0; use tone: :destructive" if variant.to_s == "destructive"

        size = lc_option!(:size, size, Button::SIZES)
        icon_size = lc_option!(:icon_size, icon_size, Button::SIZES)
        variant = lc_option!(:variant, variant, Button::VARIANTS)
        tone = lc_option!(:tone, tone, Button::TONES)
        shape = lc_option!(:shape, shape, IconButton::SHAPES)
        classes = lc_class("lc-icon-button", variant, (tone unless tone == :default), size, ("icon-#{icon_size}" unless icon_size == size),
          (shape unless shape == :circle), (:quiet if quiet))
        [ classes, (lc_glass_classes(:bar) if variant == :glass) ].compact.join(" ")
      end

      def lc_icon_button_attributes(label, size, icon_size, shape, variant, tone, defaults, attributes)
        classes = lc_icon_button_classes(size: size, icon_size: icon_size, shape: shape, variant: variant, tone: tone)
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
