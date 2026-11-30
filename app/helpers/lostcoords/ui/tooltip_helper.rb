module Lostcoords::Ui
  module Tooltip
    SIDES = %i[top bottom].freeze
  end

  module TooltipHelper
    # A short hint that shows on hover and keyboard focus, above its trigger or on side: :bottom;
    # Escape hides it. Keep essential information visible: a tooltip never shows on touch. The block renders the trigger and receives attributes to
    # splat into it. describes: true points the trigger's aria-describedby at the tooltip, for text
    # that adds to the trigger's own name; leave it out when the tooltip repeats that name, so it is
    # not read twice. id: names the tooltip yourself; otherwise it gets a random one, which stays
    # unique when a Turbo Stream or frame renders more of the same.
    def lc_tooltip(text, describes: false, id: nil, side: :top, **attributes, &block)
      lc_label!(text, :text)
      lc_label!(id, :id) unless id.nil?
      side = lc_option!(:side, side, Tooltip::SIDES)
      id ||= "lc-tooltip-#{SecureRandom.alphanumeric(8)}" if describes
      trigger = capture(describes ? { aria: { describedby: id } } : {}, &block) if block
      content = tag.span(text, id: id, popover: "manual", role: ("tooltip" if describes), aria: { hidden: (true unless describes) },
        data: { slot: "tooltip-content", side: side, align: "center", lc_tooltip_target: "content" })
      wiring = { controller: "lc-tooltip", action: "mouseenter->lc-tooltip#show focusin->lc-tooltip#show mouseleave->lc-tooltip#hide focusout->lc-tooltip#hide" }
      tag.span(safe_join([ trigger, content ].compact), **lc_attributes({ class: "lc-tooltip", data: { slot: "tooltip", **wiring } }, attributes))
    end
  end
end
