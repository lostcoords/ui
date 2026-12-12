module Lostcoords::Ui
  module Collapsible
    extend Component
    component classes: %w[lc-collapsible lc-collapsible--chevron lc-collapsible--none lc-collapsible--start],
      slots: %w[collapsible collapsible-content collapsible-indicator collapsible-summary collapsible-title]
    element :details
    option :title, "The summary; or a summary part renders your own"
    flag :open, "Starts open"
    option :variant, "card sits on a card's surface; plain drops it, for a collapsible inside a card or a list", %i[card plain]
    option :indicator, "marker is the browser's triangle; chevron a chevron that turns, at the row's end with a title; none, for a summary that shows its state itself", %i[marker chevron none]
    option :indicator_position, "Which end of the summary the chevron sits at: end, turning down to up, or start, before the title, pointing along the line and turning down as it opens", %i[end start]
    option :summary_attributes, "Attributes for the <summary>, such as a class that lays it out", default: {}
    option :group, "Names an accordion: of the collapsibles that share a group, one is open at a time (the <details name>)"
    removed :card, "use variant: :plain for card: false; variant: :card is the default", "0.24.0"
    pattern "disclosure"
    aria "<details>", "A native <details> and <summary>: the browser says whether it is open, and Enter or Space on the summary opens and closes it"
    aria "name", "With group:, the collapsibles share a <details name> and are an accordion: opening one closes the other"
  end

  module CollapsibleHelper
    # A <details> that eases open and shut. A block yields a builder, and
    # `collapsible.summary do … end` renders your own summary content instead. It carries no
    # controller: `import "lostcoords/ui"` animates every details.lc-collapsible from one click
    # listener on the document. group: "faq" on each of several makes them an accordion: opening one
    # closes the one that was open, which eases shut as it would on its own.
    def lc_collapsible(**options, &block)
      Collapsible.parse(options) => [ { title:, open:, variant:, indicator:, indicator_position:, summary_attributes:, group: }, attributes ]
      raise ArgumentError, "indicator_position: places the chevron; pass indicator: :chevron" if indicator_position == :start && indicator != :chevron

      parts = Parts::Collapsible.new(self)
      content = capture(parts, &block) if block
      summary = parts.summary_content || (tag.span(title, data: { slot: "collapsible-title" }) if title.present?)
      raise ArgumentError, "lc_collapsible needs a title: or a summary part" if summary.blank?

      chevron = lc_icon("chevron-down", variant: :mini, data: { slot: "collapsible-indicator" }) if indicator == :chevron
      start = indicator_position == :start
      classes = [ ("lc-card" if variant == :card), lc_class("lc-collapsible", (indicator unless indicator == :marker), (:start if start)) ]
      defaults = { class: classes, open: open, name: group.presence, data: { slot: "collapsible" } }
      tag.details(**lc_attributes(defaults, attributes)) do
        safe_join([
          tag.summary(safe_join((start ? [ chevron, summary ] : [ summary, chevron ]).compact), **lc_attributes(lc_attributes({ data: { slot: "collapsible-summary" } }, summary_attributes), parts.summary_attributes)),
          tag.div(content, data: { slot: "collapsible-content" })
        ])
      end
    end
  end
end
