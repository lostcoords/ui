module Lostcoords::Ui
  module TypographyHelper
    HEADING_SIZES = { display: "text-display", title: "text-title", heading: "text-heading", subheading: "text-subheading" }.freeze
    TEXT_SIZES = { body: "text-body", small: "text-small", label: "text-label font-semibold", caption: "text-caption", eyebrow: "text-eyebrow lc-eyebrow" }.freeze
    TEXT_TONES = { default: "text-foreground", muted: "text-muted-foreground" }.freeze
    TEXT_ELEMENTS = %i[p span div label legend figcaption dt dd h1 h2 h3 h4 h5 h6].freeze

    def lc_heading_class(size: :heading, extra: nil)
      size = lc_option!(:size, size, HEADING_SIZES.keys)
      lc_tw("lc-heading m-0 text-foreground", HEADING_SIZES.fetch(size), extra)
    end

    def lc_text_class(size: :body, tone: :default, extra: nil)
      size = lc_option!(:size, size, TEXT_SIZES.keys)
      tone = lc_option!(:tone, tone, TEXT_TONES.keys)
      lc_tw("lc-text m-0", TEXT_SIZES.fetch(size), TEXT_TONES.fetch(tone), extra)
    end

    # anchor: true links the heading to itself, so readers can copy a link to it; it needs id:.
    # anchor: "section-id" links it to an element around it instead, such as its <section>.
    # as: :span or :div sets text in a heading role without making it a heading, such as an amount in a row.
    def lc_heading(content = nil, level: 2, size: :heading, anchor: false, as: nil, **attributes, &block)
      raise ArgumentError, "Invalid level: #{level.inspect}. Expected an integer from 1 to 6" unless (1..6).include?(level) && level.is_a?(Integer)

      target = anchor == true ? attributes[:id].to_s : anchor.presence&.to_s
      raise ArgumentError, "anchor: true needs an id" if anchor == true && target.blank?

      content = capture(&block) if block
      content = tag.a(content, href: "##{target}", class: "lc-anchor", data: { slot: "heading-anchor" }) if target
      element = as ? lc_option!(:as, as, %i[span div]) : "h#{level}"
      tag.public_send(element, content, **lc_legacy_attributes({ class: lc_heading_class(size: size, extra: ("lc-anchor-target" if anchor == true)) }, attributes))
    end

    # as: picks the element, such as :span inside a row or :h3 for a heading set in a text role.
    def lc_text(content = nil, size: :body, tone: :default, as: :p, **attributes, &block)
      tag.public_send(lc_option!(:as, as, TEXT_ELEMENTS), content, **lc_legacy_attributes({ class: lc_text_class(size: size, tone: tone) }, attributes), &block)
    end
  end
end
