module Lostcoords::Ui
  module Card
    # :sm tightens --spacing-inset, so the padding and everything inside that pads or gaps with the
    # inset follow. :none drops the padding, the gap and the border and clips to the corners, so rows
    # inside meet the edge and their hover fills round with it.
    PADDINGS = %i[md sm none].freeze
    # :destructive tints the edge, for a danger zone.
    TONES = %i[default destructive].freeze
    # :page fills the card with the page's background, for a card on a muted band; its tiles and
    # fields then take the page's fills (muted tiles, clear fields) instead of the card's.
    VARIANTS = %i[default page].freeze
  end

  module CardHelper
    # A surface. It stacks its children with the same inset it pads with. For a heading row use
    # lc_section_header; for a card that is one link, put lc_link(title, url, stretch: true) on its
    # title: the link covers the card, which shows the focus ring, and other controls stay above it.
    def lc_card(padding: :md, tone: :default, variant: :default, as: :div, **attributes, &block)
      raise ArgumentError, "href: was removed in 0.18.0; use lc_link(title, url, stretch: true) inside the card" if attributes.key?(:href)

      padding = lc_option!(:padding, padding, Card::PADDINGS)
      tone = lc_option!(:tone, tone, Card::TONES)
      variant = lc_option!(:variant, variant, Card::VARIANTS)
      classes = lc_class("lc-card", (:"padding-#{padding}" unless padding == :md), (tone unless tone == :default), (variant unless variant == :default))
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: classes, data: { slot: "card" } }, attributes))
    end
  end
end
