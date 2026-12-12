module Lostcoords::Ui
  module Badge
    extend Component
    component classes: %w[lc-badge lc-badge--destructive lc-badge--pill lc-badge--primary lc-badge--success lc-badge--warning], slots: %w[badge badge-label],
      variables: %w[--lc-badge-bg --lc-badge-ink]
    element :span
    argument :content, "Its text, which truncates; or pass a block"
    option :tone, "Its colour role", %i[default primary success warning destructive]
    option :shape, "Rounded corners, or a pill", %i[rounded pill]
  end

  module BadgeHelper
    # A short label for a status or a count. Text content truncates when the badge runs out of room,
    # so a long one never pushes its row wider; a block renders its own content, such as an icon and
    # a label.
    def lc_badge(content = nil, **options, &block)
      Badge.parse(options) => [ { tone:, shape: }, attributes ]
      body = block ? capture(&block) : tag.span(content, data: { slot: "badge-label" })
      tag.span(body, **lc_attributes({ class: lc_class("lc-badge", tone, shape), data: { slot: "badge" } }, attributes))
    end
  end
end
