module Lostcoords::Ui
  module Button
    extend Component
    component helpers: %i[lc_button lc_button_link_to lc_button_to],
      classes: %w[lc-button lc-button--block lc-button--destructive lc-button--ghost lc-button--glass lc-button--inset lc-button--lg lc-button--outline lc-button--primary lc-button--secondary lc-button--sm lc-button-form],
      slots: %w[button], variables: %w[--lc-button-bg --lc-button-hover-bg --lc-button-hover-ink --lc-button-ink]
    argument :content, "Its text; or pass a block"
    argument :url, "Where it goes, as for link_to and button_to; with a block it is the first argument", only: %i[lc_button_link_to lc_button_to]
    option :variant, "How much it stands out", %i[primary secondary outline ghost glass inset]
    option :tone, "A colour role that keeps the variant's emphasis, so a destructive action can stay quiet", %i[default destructive]
    option :size, "Height and padding", %i[sm md lg], default: :md
    flag :block, "Fills the width of its row"
    option :icon, "A Heroicon name beside the content"
    option :icon_position, "Which side of the content the icon sits on", %i[start end]
    flag :loading, "Disables it and marks it busy, with a spinner; it keeps its enabled look, so it does not flash grey", only: :lc_button
    option :form_attributes, "Attributes for button_to's form, which the kit gives display: contents", default: {}, only: :lc_button_to
    removed :variant, "use tone: :destructive", "0.18.0", value: :destructive
    removed :expanded_icon, "render the icon in the block", "0.18.0"
  end

  module ButtonHelper
    def lc_button(content = nil, **options, &content_block)
      Button.parse(options) => [ { icon:, icon_position:, loading: } => look, attributes ]
      root = lc_button_root(**look).merge(type: "button", disabled: (true if loading), aria: { busy: (true if loading) })
      tag.button(lc_button_content(content, icon, icon_position, loading, &content_block), **lc_attributes(root, attributes))
    end

    def lc_button_link_to(content = nil, url = nil, **options, &content_block)
      Button.parse(options, :lc_button_link_to) => [ { icon:, icon_position: } => look, attributes ]
      url ||= content if content_block
      attributes = lc_attributes(lc_button_root(**look), attributes)
      raise ArgumentError, "Links cannot be disabled; use lc_button for a disabled control" if attributes[:disabled]

      link_to(lc_button_content((content unless content_block), icon, icon_position, &content_block), url, attributes)
    end

    def lc_button_to(content = nil, url = nil, **options, &content_block)
      Button.parse(options, :lc_button_to) => [ { icon:, icon_position:, form_attributes: } => look, attributes ]
      url ||= content if content_block
      attributes = lc_attributes(lc_button_root(**look), attributes)
      button_to(lc_button_content((content unless content_block), icon, icon_position, &content_block), url, attributes.merge(form: lc_button_form(form_attributes)))
    end

    private
      def lc_button_root(variant:, tone:, size:, block:, **)
        classes = lc_class("lc-button", variant, (tone unless tone == :default), size, (:block if block))
        { class: [ classes, (lc_glass_classes(:bar) if variant == :glass) ].compact.join(" "), data: { slot: "button" } }
      end

      def lc_button_content(content, icon, icon_position, loading = false, &content_block)
        glyph = if loading
          lc_spinner(size: :sm, label: nil, data: { icon: "inline-start" })
        elsif icon
          lc_icon(icon, data: { icon: "inline-#{icon_position}" })
        end
        content = capture(&content_block) if content_block
        safe_join((icon_position == :end && !loading ? [ content, glyph ] : [ glyph, content ]).compact)
      end

      def lc_button_form(form_attributes)
        lc_attributes({ class: "lc-button-form" }, form_attributes)
      end
  end
end
