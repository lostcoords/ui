require "test_helper"

module Lostcoords::Ui
  class TocTest < HelperTest
    test "tables of contents list links or rendered headings and spy on scroll" do
      toc = render('<%= lc_toc do |toc| %><%= toc.link "Usage", "#usage" %><%= toc.link "Sizes", "#sizes", indent: true %><% end %>').at_css("nav")
      assert_equal "lc-toc", toc["data-controller"]
      assert_equal "On this page", toc["aria-label"]
      assert_equal %w[#usage #sizes], toc.css("ul > li > a[data-lc-toc-target=link]").map { |link| link["href"] }
      assert toc.at_css("> [data-lc-toc-target=indicator][aria-hidden=true]")
      assert_nil toc.at_css("ul > span")

      headings = fragment(view.lc_toc(headings: '<h2 id="a">A</h2><h3 id="b">B</h3><h4 id="c">C</h4><h2>No id</h2>'))
      links = headings.css("a")
      assert_equal %w[#a #b], links.map { |link| link["href"] }
      assert_equal %w[A B], links.map(&:text)
      assert_equal [ nil, "true" ], links.map { |link| link["data-indent"] }
      assert_equal "lc-toc", headings.at_css("nav")["class"]

      assert_nil toc["data-lc-toc-root-value"]
      rooted = fragment(view.lc_toc(root: "#sheet-body, #panel", list_attributes: { id: "index-links" }) { "" })
      assert_equal "#sheet-body, #panel", rooted.at_css("nav")["data-lc-toc-root-value"]
      assert_equal "list", rooted.at_css("ul#index-links")["role"]
      assert_raises(ArgumentError) { view.lc_toc(root: " ") { "" } }

      horizontal = fragment(view.lc_toc(orientation: :horizontal) { "" }).at_css("nav")
      assert_equal "lc-toc lc-toc--horizontal", horizontal["class"]
      assert_equal "horizontal", horizontal["data-lc-toc-orientation-value"]
      assert_nil toc["data-lc-toc-orientation-value"]
      assert_raises(ArgumentError) { view.lc_toc(orientation: :diagonal) { "" } }

      assert_raises(ArgumentError) { view.lc_toc }
      assert_raises(ArgumentError) { view.lc_toc(headings: "<h2 id=a>A</h2>") { "" } }
      assert_raises(ActionView::Template::Error) { render('<%= lc_toc do |toc| %><%= toc.link "Usage", "/usage" %><% end %>') }
    end

    test "a link takes a block for its content, and the attributes of any link" do
      html = render('<%= lc_toc do |toc| %><%= toc.link("#word", class: "card", data: { word: "1" }, aria: { describedby: "x" }) { tag.strong("Word") } %><%= toc.link "Plain", "#plain", id: "plain-link" %><% end %>')
      link = html.at_css("a[href='#word']")

      assert_equal "Word", link.at_css("strong").text
      assert_equal "toc-link", link["data-slot"]
      assert_equal "lc-toc#select", link["data-action"]
      assert_equal "card", link["class"]
      assert_equal [ "1", "x" ], [ link["data-word"], link["aria-describedby"] ]
      assert_equal "plain-link", html.at_css("a[href='#plain']")["id"]
      assert_raises(ActionView::Template::Error) { render('<%= lc_toc do |toc| %><%= toc.link("/word") { "Word" } %><% end %>') }
    end
  end
end
