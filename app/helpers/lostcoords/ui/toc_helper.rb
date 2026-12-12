module Lostcoords::Ui
  module Toc
    extend Component
    component classes: %w[lc-toc lc-toc--horizontal], slots: %w[toc toc-indicator toc-item toc-link], attributes: %w[data-lc-stuck data-lc-toc-orientation data-lc-toc-scroller], controllers: %w[lc-toc]
    element :nav, only: :lc_toc
    element :a, only: :link
    option :label, "Names the navigation", default: -> { Support.t("lostcoords.ui.toc.label") }
    option :orientation, "vertical is a column of links along a rule, with a bar that slides up and down; horizontal is one row of links, as section tabs, with an underline that slides sideways and a row that scrolls to keep the current link in view", %i[vertical horizontal]
    option :headings, "Rendered HTML, such as Markdown output, whose headings with an id it lists; or a block"
    option :levels, "The heading levels headings: lists, the deeper ones nested", default: 2..3
    option :scroller, "A CSS selector for the element that scrolls the sections, when the page doesn't: the nearest element around them that matches it and scrolls, so \"#sheet-body, #panel\" follows whichever scrolls at the reader's width"
    option :list_attributes, "Attributes for the list, such as an id a Turbo stream appends links to", default: {}
    removed :root, "use scroller:", "0.26.0"
    argument :label, "The entry's text; or pass the anchor alone and a block, for content of your own", only: :link
    argument :url, "An in-page anchor, such as \"#usage\"", only: :link
    flag :indent, "Nests the entry under the one above it", only: :link
    aria "<nav>", "Named by label:"
    aria "aria-current", "location, on the link to the section the reader has scrolled to"
    key "Enter", "On a link, goes to its section and moves focus there, as a skip link does, so reading and Tab go on from there"
  end

  module TocHelper
    # An "On this page" list that marks the section the reader has scrolled to with
    # aria-current="location". It yields a builder: `toc.link "Usage", "#usage"`, with indent: true
    # for a subsection, or a block for content of your own. The sections scroll with the page, or with the element scroller: names. A sticky
    # toc (or one in a sticky element) is data-lc-stuck while it is stuck at its edge, for a shadow.
    def lc_toc(**options, &block)
      Toc.parse(options) => [ { label:, orientation:, headings:, levels:, scroller:, list_attributes: }, attributes ]
      lc_label!(label, :label)
      raise ArgumentError, "lc_toc takes headings: or a block, not both" if headings && block
      raise ArgumentError, "lc_toc needs headings: or a block" unless headings || block
      levels = Array(levels)
      raise ArgumentError, "levels must be heading levels from 1 to 6" unless levels.any? && levels.all? { |level| (1..6).cover?(level) }

      toc = Parts::Toc.new(self)
      links = if block
        capture(toc, &block)
      else
        found = Nokogiri::HTML5.fragment(headings.to_s).css(levels.map { |level| "h#{level}[id]" }.join(", "))
        safe_join(found.map { |heading| toc.link(heading.text.strip, "##{heading['id']}", indent: heading.name.delete("h").to_i > levels.min) })
      end

      lc_label!(scroller, :scroller) unless scroller.nil?
      tag.nav(**lc_attributes({ class: lc_class("lc-toc", (:horizontal if orientation == :horizontal)), aria: { label: label },
        data: { slot: "toc", controller: "lc-toc", lc_toc_scroller: scroller, lc_toc_orientation: ("horizontal" if orientation == :horizontal) } }, attributes)) do
        safe_join([ tag.span(aria: { hidden: true }, data: { slot: "toc-indicator" }), tag.ul(links, **lc_attributes({ role: "list" }, list_attributes)) ])
      end
    end
  end
end
