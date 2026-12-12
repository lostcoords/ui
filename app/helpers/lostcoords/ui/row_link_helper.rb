module Lostcoords::Ui
  module RowLink
    extend Component
  end

  module RowLinkHelper
    # A row or tile that opens something, inside a card or a list: a stat bar, a settlement, a person.
    # It is always something to press. The block is the row's content. A label row is picked by its
    # control.
    def lc_row_link(href = nil, **options, &block)
      RowLink.parse(options) => [ { current:, pressed:, bleed:, as: }, attributes ]
      as ||= href ? :a : :button
      raise ArgumentError, "href needs as: :a" if href && as != :a
      raise ArgumentError, "as: :a needs an href" if as == :a && href.blank?
      raise ArgumentError, "current: marks a link; a button row takes pressed:" if current && as != :a
      raise ArgumentError, "pressed: marks a button; a link row takes current:" if !pressed.nil? && as != :button
      raise ArgumentError, "a row link needs a block" unless block

      current = (:page if request.present? && current_page?(href)) if current == :auto
      state = { pressed: pressed, current: (current == true ? "true" : current.presence&.to_s) }
      defaults = { href: href, type: ("button" if as == :button), class: lc_class("lc-row-link", (:bleed if bleed)), aria: state, data: { slot: "row-link" } }
      content_tag(as, capture(&block), **lc_attributes(defaults, attributes))
    end
  end
end
