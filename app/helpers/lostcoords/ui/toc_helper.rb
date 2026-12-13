module Lostcoords::Ui
  module Toc
    extend Component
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
