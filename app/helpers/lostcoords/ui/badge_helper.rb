module Lostcoords::Ui
  module Badge
    extend Component

    # Light and dark ink, plus a separate tint for bright marks such as JavaScript.
    def self.colors
      @colors ||= JSON.parse(File.read(Lostcoords::Ui::Engine.root.join("packages/ui/icons/badge-colors.json")), freeze: true)
    end

    def self.icon_attributes(icon, tone)
      return {} unless icon

      attributes = { data: { badge_icon: icon } }
      return attributes unless tone == :default && (colors = self.colors[icon.to_s])

      light, dark, paper = colors
      style = "--_lc-badge-light: #{light}; --_lc-badge-dark: #{dark}"
      style += "; --_lc-badge-paper: #{paper}" if paper
      attributes.merge(class: "lc-badge--tinted", style: style)
    end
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
      lc_element(Badge, look, attributes, body, Badge.icon_attributes(icon, look[:tone]))
    end
  end
end
