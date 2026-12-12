module Lostcoords::Ui
  module IconBadge
    extend Component
    component classes: %w[lc-icon-badge lc-icon-badge--destructive lc-icon-badge--lg lc-icon-badge--plain lc-icon-badge--primary lc-icon-badge--round lc-icon-badge--sm lc-icon-badge--success lc-icon-badge--warning lc-icon-badge--xl],
      slots: %w[icon-badge], variables: %w[--lc-icon-badge-font-size --lc-icon-badge-size]
    element :span
    argument :content, "An emoji or a short text; or pass icon:, or a block"
    option :icon, "A Heroicon name; content or a block takes an emoji or a glyph of your own"
    option :size, "A name, or any step of the spacing scale (7); it sets --lc-icon-badge-size and the glyph is a share of it", [ :sm, :md, :lg, :xl, Numeric ], default: :md
    option :shape, "Its corners: square keeps the kit's radius, round is a circle", %i[square round]
    option :variant, "plain drops the tile, so the glyph is the badge, as at the start of a list row", %i[default plain]
    option :tone, "Its colour role", %i[default primary success warning destructive]
    removed :shape, "use shape: :round", "0.24.0", value: :circle
    removed :shape, "use variant: :plain", "0.24.0", value: :plain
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
