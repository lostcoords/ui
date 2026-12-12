module Lostcoords::Ui
  module Card
    extend Component
  end

  module CardHelper
    # A surface. It stacks its children with the same inset it pads with: it is already flex, in a
    # column, so class: "flex" keeps the column and a row of children needs "flex-row". For a heading row use
    # lc_section_header; for a card that is one link, put lc_link(title, url, stretch: true) on its
    # title: the link covers the card, which shows the focus ring, and other controls stay above it;
    # variant: :interactive makes it answer the pointer. Set data-hovered on it from your own
    # control, such as a map pin, to show the same.
    def lc_card(**options, &block)
      Card.parse(options) => [ { padding:, tone:, variant:, as: }, attributes ]
      classes = lc_class("lc-card", (:"padding-#{padding}" unless padding == :md), (tone unless tone == :default), (variant unless variant == :default))
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: classes, data: { slot: "card" } }, attributes))
    end
  end
end
