module Lostcoords::Ui
  module Collapsible
    extend Component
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
