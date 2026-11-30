module Lostcoords::Ui
  module TocHelper
    # An "On this page" list that marks the section the reader has scrolled to with aria-current="location".
    # It yields a builder: `toc.link "Usage", "#usage"`, with indent: true for a subsection. headings: takes
    # rendered HTML, such as Markdown output, and lists its headings that carry an id, nesting the deeper level.
    def lc_toc(label: lc_t("lostcoords.ui.toc.label"), headings: nil, levels: 2..3, **attributes, &block)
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

      tag.nav(**lc_attributes({ class: "lc-toc", aria: { label: label }, data: { slot: "toc", controller: "lc-toc" } }, attributes)) do
        safe_join([ tag.span(aria: { hidden: true }, data: { slot: "toc-indicator", lc_toc_target: "indicator" }), tag.ul(links, role: "list") ])
      end
    end
  end
end
