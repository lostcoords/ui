module Lostcoords::Ui
  module IconBadge
    SIZES = %i[sm md lg xl].freeze
    # :plain drops the tile: the emoji or icon is the badge, as at the start of a list row.
    SHAPES = %i[square circle plain].freeze
  end

  module IconBadgeHelper
    # A tile around an icon or an emoji. Pass icon: for a library icon, or content or a block for an
    # emoji or a custom glyph. size: is a name or any step of the spacing scale (size: 7); it sets
    # --lc-icon-badge-size, and the glyph is a fixed share of that.
    def lc_icon_badge(content = nil, icon: nil, size: :md, shape: :square, tone: :default, **attributes, &block)
      raise ArgumentError, "Pass icon:, content or a block, not more than one" if [ icon, content, block ].compact.size > 1

      size, style = lc_size("--lc-icon-badge-size", size, IconBadge::SIZES)
      shape = lc_option!(:shape, shape, IconBadge::SHAPES)
      tone = lc_option!(:tone, tone, Badge::TONES)
      defaults = { class: lc_class("lc-icon-badge", size, shape, tone), style: style, data: { slot: "icon-badge" } }
      tag.span(**lc_attributes(defaults, attributes)) do
        icon ? lc_icon(icon) : block ? capture(&block) : content
      end
    end
  end
end
