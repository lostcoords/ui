module Lostcoords::Ui
  module Tooltip
    extend Component
  end

  module TooltipHelper
    # A short hint that shows on hover and keyboard focus; Escape hides it. It never shows on touch,
    # so keep essential information visible. The block renders the trigger and receives attributes
    # to splat into it. It carries no controller: `import "lostcoords/ui"` shows every .lc-tooltip
    # from listeners on the document, so a tooltip costs nothing until it is hovered or focused.
    def lc_tooltip(text, **options, &block)
      Tooltip.parse(options) => [ { describes:, id:, side: }, attributes ]
      lc_tooltip_span(text, describes, id, side, attributes, &block)
    end

    private
      # attributes land on the span, its id among them; id names the tip.
      def lc_tooltip_span(text, describes, id, side, attributes, &block)
        lc_label!(text, :text)
        lc_label!(id, :id) unless id.nil?
        id ||= "lc-tooltip-#{SecureRandom.alphanumeric(8)}" if describes
        trigger = capture(describes ? { aria: { describedby: id } } : {}, &block) if block
        content = tag.span(text, id: id, popover: "manual", role: ("tooltip" if describes), aria: { hidden: (true unless describes) },
          data: { slot: "tooltip-content", side: side, align: "center" })
        tag.span(safe_join([ trigger, content ].compact), **lc_attributes({ class: "lc-tooltip", data: { slot: "tooltip" } }, attributes))
      end
  end
end
