module Lostcoords::Ui
  module IconBadge
    extend Component
  end

  module IconBadgeHelper
    # A tile around an icon or an emoji.
    def lc_icon_badge(content = nil, **options, &block)
      IconBadge.parse(options) => [ { icon:, size: } => look, attributes ]
      raise ArgumentError, "Pass icon:, content or a block, not more than one" if [ icon, content, block ].compact.size > 1

      size, style = lc_size("--lc-icon-badge-size", size)
      tag.span(**lc_root(IconBadge, look.merge(size: size), attributes, { style: style })) do
        icon ? lc_icon(icon) : block ? capture(&block) : content
      end
    end
  end
end
