module Lostcoords::Ui
  module Badge
    TONES = %i[default primary success warning destructive].freeze
    SHAPES = %i[rounded pill].freeze
  end

  module BadgeHelper
    # A short label for a status or a count. Text content truncates when the badge runs out of room,
    # so a long one never pushes its row wider; a block renders its own content, such as an icon and
    # a label.
    def lc_badge(content = nil, tone: :default, shape: :rounded, **attributes, &block)
      tone = lc_option!(:tone, tone, Badge::TONES)
      shape = lc_option!(:shape, shape, Badge::SHAPES)
      body = block ? capture(&block) : tag.span(content, data: { slot: "badge-label" })
      tag.span(body, **lc_attributes({ class: lc_class("lc-badge", tone, shape), data: { slot: "badge" } }, attributes))
    end
  end
end
