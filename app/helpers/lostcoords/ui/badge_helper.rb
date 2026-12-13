module Lostcoords::Ui
  module Badge
    extend Component
  end

  module BadgeHelper
    # A short label for a status or a count. Text content truncates when the badge runs out of room,
    # so a long one never pushes its row wider; a block renders its own content, such as an icon and
    # a label.
    def lc_badge(content = nil, **options, &block)
      Badge.parse(options) => [ look, attributes ]
      body = block ? capture(&block) : tag.span(content, data: { slot: "badge-label" })
      lc_element(Badge, look, attributes, body)
    end
  end
end
