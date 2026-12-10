module Lostcoords::Ui
  module Separator
    extend Component
    component classes: %w[lc-separator lc-separator--vertical], slots: %w[separator separator-label]
    argument :label, "Text centred on the line, such as \"or\"; nil draws only the line"
    option :orientation, "A line across the row, or a line between items in a row", %i[horizontal vertical]
    flag :decorative, "Only draws the line, which assistive technology skips; by default it is a separator a screen reader announces"
  end

  module SeparatorHelper
    # A line between content. By default it is a separator: an <hr>, or role="separator" with
    # aria-orientation for a vertical one, and with a label the label names it. decorative: true
    # draws the same line for the eye only, and its label stays text that is read in place.
    def lc_separator(label = nil, **options)
      Separator.parse(options) => [ { orientation:, decorative: }, attributes ]
      vertical = orientation == :vertical
      defaults = { class: lc_class("lc-separator", (:vertical if vertical)), data: { slot: "separator" } }
      text = tag.span(label, data: { slot: "separator-label" }) if label.present?
      return tag.hr(**lc_attributes(defaults, attributes)) if !decorative && !vertical && !text

      role = decorative ? { aria: { hidden: (true unless text) } } : { role: "separator", aria: { orientation: (orientation if vertical), label: (label.to_s if text) } }
      tag.div(text, **lc_attributes(defaults, attributes, role))
    end
  end
end
