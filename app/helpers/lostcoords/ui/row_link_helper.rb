module Lostcoords::Ui
  module RowLink
    extend Component
    component classes: %w[lc-row-link lc-row-link--bleed], slots: %w[row-link]
    element :a, :button, option: :as
    argument :href, "Where it goes; without one it is a button"
    option :current, "On a link, its aria-current: true marks the chosen one of its set, page the page the reader is on, and auto marks page when the link's URL is the page's", [ false, true, :page, :auto ]
    option :pressed, "On a button: true or false makes it a toggle; pass false to the other rows of the set, and leave it out on a row that only opens something", [ true, false ], default: nil
    flag :bleed, "Pulls the row out by its own padding, so its text lines up with a padded card's and its hover has room"
    option :as, "label wraps a control, such as a radio, that the row picks; a link with href, a button without by default", %i[a button label], default: nil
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
