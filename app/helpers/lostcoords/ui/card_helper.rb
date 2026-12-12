module Lostcoords::Ui
  module Card
    extend Component
    component classes: %w[lc-card lc-card--destructive lc-card--padding-lg lc-card--padding-none lc-card--padding-sm lc-card--page], slots: %w[card],
      variables: %w[--lc-card-edge --lc-card-edge-width --lc-card-padding --lc-card-shadow]
    element :div, option: :as
    option :padding, "Its padding, and the gap between its children: md is --lc-card-padding (the theme's --spacing-inset by default), sm a step less and lg a step more, for a card that holds one roomy block; none drops the padding, the gap and the border and clips to the corners, so rows meet the edge", %i[md sm lg none]
    option :tone, "destructive tints the edge, for a danger zone", %i[default destructive]
    option :variant, "page fills it with the page's colour, for a card on a muted band; its tiles and fields then take the page's fills", %i[default page]
    option :as, "The element", default: :div
    removed :href, "use lc_link(title, url, stretch: true) inside the card", "0.18.0"
    removed :interactive, "use lc_link(…, stretch: true) inside the card", "0.18.0"
  end

  module CardHelper
    # A surface. It stacks its children with the same inset it pads with: it is already flex, in a
    # column, so class: "flex" keeps the column and a row of children needs "flex-row". For a heading row use
    # lc_section_header; for a card that is one link, put lc_link(title, url, stretch: true) on its
    # title: the link covers the card, which shows the focus ring, and other controls stay above it.
    def lc_card(**options, &block)
      Card.parse(options) => [ { padding:, tone:, variant:, as: }, attributes ]
      classes = lc_class("lc-card", (:"padding-#{padding}" unless padding == :md), (tone unless tone == :default), (variant unless variant == :default))
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: classes, data: { slot: "card" } }, attributes))
    end
  end
end
