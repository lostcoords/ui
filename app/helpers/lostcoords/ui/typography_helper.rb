module Lostcoords::Ui
  module Typography
    HEADING_SIZES = %i[display title heading subheading].freeze
    TEXT_SIZES = %i[body small label caption eyebrow].freeze
    TEXT_TONES = %i[default muted primary success warning destructive].freeze
  end

  module TypographyHelper
    # level: is the heading's place in the outline and size: its look, so either can change alone.
    # anchor: true links the heading to itself, so readers can copy a link to it; it needs id:.
    # anchor: "section-id" links it to an element around it instead, such as its <section>.
    # as: sets text in a heading role without making it a heading, such as an amount in a row (as: :span).
    def lc_heading(content = nil, level: 2, size: :heading, anchor: false, as: nil, **attributes, &block)
      raise ArgumentError, "Invalid level: #{level.inspect}. Expected an integer from 1 to 6" unless (1..6).include?(level) && level.is_a?(Integer)

      size = lc_option!(:size, size, Typography::HEADING_SIZES)
      target = anchor == true ? attributes[:id].to_s : anchor.presence&.to_s
      raise ArgumentError, "anchor: true needs an id" if anchor == true && target.blank?

      content = capture(&block) if block
      content = tag.a(content, href: "##{target}", class: "lc-anchor", data: { slot: "heading-anchor" }) if target
      classes = [ lc_class("lc-heading", (size unless size == :heading)), ("lc-anchor-target" if anchor == true) ]
      content_tag(as || "h#{level}", content, **lc_attributes({ class: classes }, attributes))
    end

    # as: picks the element, such as :span inside a row or :h3 for a heading set in a text role.
    def lc_text(content = nil, size: :body, tone: :default, as: :p, **attributes, &block)
      size = lc_option!(:size, size, Typography::TEXT_SIZES)
      tone = lc_option!(:tone, tone, Typography::TEXT_TONES)
      classes = lc_class("lc-text", (size unless size == :body), (tone unless tone == :default))
      content_tag(as, content, **lc_attributes({ class: classes }, attributes), &block)
    end
  end
end
