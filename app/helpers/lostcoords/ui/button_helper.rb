module Lostcoords::Ui
  module Button
    VARIANTS = %i[primary secondary outline ghost glass inset].freeze
    # A tone recolours a variant without changing its emphasis, so a destructive action can stay quiet.
    TONES = %i[default destructive].freeze
    SIZES = %i[sm md lg].freeze
  end

  module ButtonHelper
    # loading: true disables the button and marks it busy, with a spinner before its content. It keeps
    # its enabled look, so a button waiting on its own request does not flash grey.
    def lc_button(content = nil, variant: :primary, tone: :default, size: :md, block: false, icon: nil, icon_position: :start, loading: false, **attributes, &content_block)
      root = lc_button_root(variant, tone, size, block).merge(type: "button", disabled: (true if loading), aria: { busy: (true if loading) })
      tag.button(lc_button_content(content, icon, icon_position, loading, &content_block), **lc_attributes(root, attributes))
    end

    def lc_button_link_to(content = nil, url = nil, variant: :primary, tone: :default, size: :md, block: false, icon: nil, icon_position: :start, **attributes, &content_block)
      url ||= content if content_block
      attributes = lc_attributes(lc_button_root(variant, tone, size, block), attributes)
      raise ArgumentError, "Links cannot be disabled; use lc_button for a disabled control" if attributes[:disabled]

      link_to(lc_button_content((content unless content_block), icon, icon_position, &content_block), url, attributes)
    end

    # button_to's form is a box of its own; the kit gives it display: contents, so the button sits in
    # the caller's row or grid. form_attributes: adds to that form.
    def lc_button_to(content = nil, url = nil, variant: :primary, tone: :default, size: :md, block: false, icon: nil, icon_position: :start, form_attributes: {}, **attributes, &content_block)
      url ||= content if content_block
      attributes = lc_attributes(lc_button_root(variant, tone, size, block), attributes)
      button_to(lc_button_content((content unless content_block), icon, icon_position, &content_block), url, attributes.merge(form: lc_button_form(form_attributes)))
    end

    private
      def lc_button_root(variant, tone, size, block)
        raise ArgumentError, "variant: :destructive was removed in 0.18.0; use tone: :destructive" if variant.to_s == "destructive"

        variant = lc_option!(:variant, variant, Button::VARIANTS)
        tone = lc_option!(:tone, tone, Button::TONES)
        classes = lc_class("lc-button", variant, (tone unless tone == :default), lc_option!(:size, size, Button::SIZES), (:block if block))
        { class: [ classes, (lc_glass_classes(:bar) if variant == :glass) ].compact.join(" "), data: { slot: "button" } }
      end

      def lc_button_content(content, icon, icon_position, loading = false, &content_block)
        position = lc_option!(:icon_position, icon_position, %i[start end])
        glyph = if loading
          lc_spinner(size: :sm, label: nil, data: { icon: "inline-start" })
        elsif icon
          lc_icon(icon, data: { icon: "inline-#{position}" })
        end
        content = capture(&content_block) if content_block
        safe_join((position == :end && !loading ? [ content, glyph ] : [ glyph, content ]).compact)
      end

      def lc_button_form(form_attributes)
        lc_attributes({ class: "lc-button-form" }, form_attributes)
      end
  end
end
