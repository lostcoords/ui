module Lostcoords::Ui
  module Collapsible
    # :marker is the browser's disclosure triangle, :chevron a chevron after the summary that turns
    # as it opens, :none nothing, for a summary that shows its state itself.
    INDICATORS = %i[marker chevron none].freeze
  end

  module CollapsibleHelper
    # A <details> that eases open and shut. title: is its summary; a block yields a builder, and
    # `collapsible.summary do … end` renders your own summary content instead. card: false drops the
    # card surface. summary_attributes: go to the <summary>, such as a class that lays it out. The
    # chevron follows the summary's content; with a title it sits at the row's end.
    def lc_collapsible(title: nil, open: false, card: true, indicator: :marker, summary_attributes: {}, **attributes, &block)
      indicator = lc_option!(:indicator, indicator, Collapsible::INDICATORS)
      raise ArgumentError, "button: was removed in 0.18.0; style the summary with summary_attributes: { class: }" if attributes.key?(:button)

      parts = Parts::Collapsible.new(self)
      content = capture(parts, &block) if block
      summary = parts.summary_content || (tag.span(title, data: { slot: "collapsible-title" }) if title.present?)
      raise ArgumentError, "lc_collapsible needs a title: or a summary part" if summary.blank?

      chevron = lc_icon("chevron-down", variant: :mini, data: { slot: "collapsible-indicator" }) if indicator == :chevron
      classes = [ ("lc-card" if card), lc_class("lc-collapsible", (indicator unless indicator == :marker)) ]
      defaults = { class: classes, open: open, data: { slot: "collapsible", controller: "lc-collapsible", action: "click->lc-collapsible#toggle" } }
      tag.details(**lc_attributes(defaults, attributes)) do
        safe_join([
          tag.summary(safe_join([ summary, chevron ].compact), **lc_attributes(lc_attributes({ data: { slot: "collapsible-summary" } }, summary_attributes), parts.summary_attributes)),
          tag.div(content, data: { slot: "collapsible-content" })
        ])
      end
    end
  end
end
