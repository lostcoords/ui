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
      look[:shape] ||= :round if look[:inline]
      body = block ? capture(&block) : tag.span(content, data: { slot: "badge-label" })
      if (icon = look[:icon])
        variant = Icons.catalog.fetch("micro").key?(icon.to_s) ? :micro : :mini
        body = safe_join([ lc_icon(icon, variant: variant, aria: { hidden: true }), body ])
      end
      lc_element(Badge, look, attributes, body)
    end
  end
end
