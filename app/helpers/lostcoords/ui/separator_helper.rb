module Lostcoords::Ui
  module Separator
    extend Component
  end

  module SeparatorHelper
    # A line between content. By default it is a separator: an <hr>, or role="separator" with
    # aria-orientation for a vertical one, and with a label the label names it. decorative: true
    # draws the same line for the eye only, and its label stays text that is read in place.
    def lc_separator(label = nil, **options)
      Separator.parse(options) => [ { orientation:, decorative: } => look, attributes ]
      vertical = orientation == :vertical
      text = tag.span(label, data: { slot: "separator-label" }) if label.present?
      return tag.hr(**lc_root(Separator, look, attributes)) if !decorative && !vertical && !text

      role = decorative ? { aria: { hidden: (true unless text) } } : { role: "separator", aria: { orientation: (orientation if vertical), label: (label.to_s if text) } }
      tag.div(text, **lc_root(Separator, look, attributes, {}, role))
    end
  end
end
