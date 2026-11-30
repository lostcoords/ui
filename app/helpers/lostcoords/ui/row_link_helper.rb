module Lostcoords::Ui
  module RowLink
    ELEMENTS = %i[a button label].freeze
  end

  module RowLinkHelper
    # A row or tile that opens something, inside a card or a list: a stat bar, a settlement, a person.
    # It is always something to press: href renders a link, and without one it is a button.
    # as: :label wraps a control, such as a radio, that the row picks. The block is the row's content.
    # current: true marks a link as the chosen one of its set (aria-current="true"; current: :page for
    # the page the reader is on). pressed: true or false makes a button a toggle (aria-pressed): pass
    # false to the other rows of the set, so each says it can be pressed, and leave it out on a row
    # that only opens something. A label row is picked by its control.
    def lc_row_link(href = nil, current: false, pressed: nil, as: nil, **attributes, &block)
      as = lc_option!(:as, as || (href ? :a : :button), RowLink::ELEMENTS)
      raise ArgumentError, "href needs as: :a" if href && as != :a
      raise ArgumentError, "as: :a needs an href" if as == :a && href.blank?
      raise ArgumentError, "current: marks a link; a button row takes pressed:" if current && as != :a
      raise ArgumentError, "pressed: marks a button; a link row takes current:" if !pressed.nil? && as != :button
      raise ArgumentError, "Invalid current: #{current.inspect}. Expected true, false or :page" unless [ true, false, :page, "page" ].include?(current)
      raise ArgumentError, "a row link needs a block" unless block

      state = { pressed: pressed, current: (current == true ? "true" : current.presence&.to_s) }
      defaults = { href: href, type: ("button" if as == :button), class: "lc-row-link", aria: state, data: { slot: "row-link" } }
      content_tag(as, capture(&block), **lc_attributes(defaults, attributes))
    end
  end
end
