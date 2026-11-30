module Lostcoords::Ui
  module ReadingHelper
    # Long-form text: paragraphs, headings, lists, quotes, code, tables and figures as rendered
    # Markdown produces them, styled by the kit, with no typography plugin. A .not-prose element
    # inside opts out, for an app control embedded in an article.
    # anchors: true links every h2, h3 and h4 that has an id to itself, as rendered Markdown's headings
    # do. Pass the same HTML to lc_toc(headings:) for an "On this page" list.
    def lc_prose(anchors: false, **attributes, &block)
      content = capture(&block) if block
      content = lc_anchor_headings(content) if anchors && content
      tag.div(content, **lc_attributes({ class: "lc-prose", data: { slot: "prose" } }, attributes))
    end

    private
      def lc_anchor_headings(html)
        fragment = Nokogiri::HTML5.fragment(html.to_s)
        fragment.css("h2[id], h3[id], h4[id]").each do |heading|
          next if heading.at_css("a.lc-anchor")

          heading["class"] = [ heading["class"], "lc-anchor-target" ].compact.join(" ")
          link = Nokogiri::XML::Node.new("a", fragment.document)
          link["href"] = "##{heading['id']}"
          link["class"] = "lc-anchor"
          link["data-slot"] = "heading-anchor"
          link.children = heading.children
          heading.add_child(link)
        end
        fragment.to_html.html_safe
      end
  end
end
