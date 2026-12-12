module Lostcoords::Ui
  module Separator
    extend Component
    component classes: %w[lc-separator lc-separator--destructive lc-separator--primary lc-separator--success lc-separator--vertical lc-separator--warning],
      slots: %w[separator separator-label]
    element :div, :hr
    argument :label, "Text centred on the line, such as \"or\"; nil draws only the line"
    option :orientation, "A line across the row, or a line between items in a row", %i[horizontal vertical]
    option :tone, "Its colour role: the line and its label in the tone's ink, such as primary above what's new", %i[default primary success warning destructive]
    flag :decorative, "Only draws the line, which assistive technology skips; by default it is a separator a screen reader announces"
  end

  module SeparatorHelper
    # A line between content. By default it is a separator: an <hr>, or role="separator" with
    # aria-orientation for a vertical one, and with a label the label names it. decorative: true
    # draws the same line for the eye only, and its label stays text that is read in place.
    def lc_separator(label = nil, **options)
      Separator.parse(options) => [ { orientation:, tone:, decorative: }, attributes ]
      vertical = orientation == :vertical
      defaults = { class: lc_class("lc-separator", (:vertical if vertical), (tone unless tone == :default)), data: { slot: "separator" } }
      text = tag.span(label, data: { slot: "separator-label" }) if label.present?
      return tag.hr(**lc_attributes(defaults, attributes)) if !decorative && !vertical && !text

      role = decorative ? { aria: { hidden: (true unless text) } } : { role: "separator", aria: { orientation: (orientation if vertical), label: (label.to_s if text) } }
      tag.div(text, **lc_attributes(defaults, attributes, role))
    end
  end
end
