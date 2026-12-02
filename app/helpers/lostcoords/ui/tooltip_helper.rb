module Lostcoords::Ui
  module Tooltip
    extend Component
    component classes: %w[lc-tooltip], slots: %w[tooltip tooltip-content], controllers: %w[lc-tooltip]
    argument :text, "The hint"
    argument :block, "Renders the trigger with the attributes it yields"
    flag :describes, "Points the trigger's aria-describedby at the tooltip, for text that adds to the trigger's name; leave it out when it repeats the name"
    option :id, "The tooltip's id; a random one by default, unique across Turbo renders"
    option :side, "Which side of the trigger it shows on", %i[top bottom]
  end

  module TooltipHelper
    # A short hint that shows on hover and keyboard focus; Escape hides it. It never shows on touch,
    # so keep essential information visible. The block renders the trigger and receives attributes
    # to splat into it.
    def lc_tooltip(text, **options, &block)
      Tooltip.parse(options) => [ { describes:, id:, side: }, attributes ]
      lc_label!(text, :text)
      lc_label!(id, :id) unless id.nil?
      id ||= "lc-tooltip-#{SecureRandom.alphanumeric(8)}" if describes
      trigger = capture(describes ? { aria: { describedby: id } } : {}, &block) if block
      content = tag.span(text, id: id, popover: "manual", role: ("tooltip" if describes), aria: { hidden: (true unless describes) },
        data: { slot: "tooltip-content", side: side, align: "center", lc_tooltip_target: "content" })
      wiring = { controller: "lc-tooltip", action: "mouseenter->lc-tooltip#show focusin->lc-tooltip#show mouseleave->lc-tooltip#hide focusout->lc-tooltip#hide" }
      tag.span(safe_join([ trigger, content ].compact), **lc_attributes({ class: "lc-tooltip", data: { slot: "tooltip", **wiring } }, attributes))
    end
  end
end
