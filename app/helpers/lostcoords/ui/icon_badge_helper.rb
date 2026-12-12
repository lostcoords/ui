module Lostcoords::Ui
  module IconBadge
    extend Component
  end

  module IconBadgeHelper
    # A tile around an icon or an emoji.
    def lc_icon_badge(content = nil, **options, &block)
      IconBadge.parse(options) => [ { icon:, size:, shape:, variant:, tone: }, attributes ]
      raise ArgumentError, "Pass icon:, content or a block, not more than one" if [ icon, content, block ].compact.size > 1

      size, style = lc_size("--lc-icon-badge-size", size)
      defaults = { class: lc_class("lc-icon-badge", size, (shape unless shape == :square), (variant unless variant == :default), tone), style: style, data: { slot: "icon-badge" } }
      tag.span(**lc_attributes(defaults, attributes)) do
        icon ? lc_icon(icon) : block ? capture(&block) : content
      end
    end
  end
end
