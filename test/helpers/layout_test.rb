require "test_helper"

module Lostcoords::Ui
  class LayoutTest < HelperTest
    test "stacks and inline groups take a gap and render as the element their content needs" do
      stack = render('<%= lc_stack(gap: "section", as: :ul, id: "list", class: "max-w-md") do %><li>One</li><% end %>').at_css("ul#list")
      assert_equal %w[lc-stack lc-stack--section max-w-md], stack["class"].split
      assert_equal "One", stack.at_css("li").text

      assert_equal %w[lc-stack lc-stack--group], fragment(view.lc_stack(gap: :group) { "" }).at_css("div")["class"].split
      assert_equal %w[lc-inline lc-inline--region], fragment(view.lc_inline(gap: :region) { "" }).at_css("div")["class"].split
      assert_equal "lc-stack", fragment(view.lc_stack { "" }).at_css("div")["class"]
      assert_equal "lc-inline", fragment(view.lc_inline { "" }).at_css("div")["class"]
      assert_equal %w[lc-inline lc-inline--content], fragment(view.lc_inline(gap: :content, as: :nav) { "" }).at_css("nav")["class"].split
      assert_raises(ArgumentError) { view.lc_stack(gap: :huge) { "" } }
      assert_equal %w[lc-inline], fragment(view.lc_inline(gap: nil) { "" }).at_css("div")["class"].split, "nil takes the default gap"
    end

    test "a container is the page's measure, or a narrower one, on any element" do
      assert_equal "lc-container", fragment(view.lc_container { "" }).at_css("div")["class"]
      main = fragment(view.lc_container(size: :reading, as: :main, id: "main") { "" }).at_css("main#main")
      assert_equal %w[lc-container lc-container--reading], main["class"].split
      assert_includes fragment(view.lc_container(size: :form) { "" }).at_css("div")["class"], "lc-container--form"
      assert_raises(ArgumentError) { view.lc_container(size: :wide) { "" } }
    end

    test "a split takes an aside width and columns a count" do
      assert_equal "lc-split", fragment(view.lc_split { "" }).at_css("div")["class"]
      assert_equal %w[lc-split lc-split--aside-lg], fragment(view.lc_split(aside: :lg) { "" }).at_css("div")["class"].split
      assert_equal "lc-columns", fragment(view.lc_columns { "" }).at_css("div")["class"]
      assert_equal %w[lc-columns lc-columns--3], fragment(view.lc_columns(count: 3, as: :section) { "" }).at_css("section")["class"].split
      assert_raises(ArgumentError) { view.lc_split(aside: :xl) { "" } }
      assert_raises(ArgumentError) { view.lc_columns(count: 4) { "" } }
    end

    test "sections keep heading semantics independent of visual style and capture actions" do
      html = view.lc_section(title: "<Expenses>", level: 3, id: "expenses", actions: -> { view.tag.a("Add", href: "/expenses/new") }) do
        view.safe_join([ view.tag.p("First card"), view.tag.p("Second card") ])
      end
      section = fragment(html).at_css("section#expenses")

      assert_equal "lc-section", section["class"]
      assert_equal "<Expenses>", section.at_css("header.lc-section-header > h3").text
      assert_equal "Add", section.at_css('header > a[href="/expenses/new"]').text
      assert_equal [ "First card", "Second card" ], section.at_css("> .lc-stack").css("p").map(&:text)
      assert_nil section["level"]
    end

    test "section action strings are escaped" do
      escaped = fragment(view.lc_section(title: "Expenses", actions: "<script>bad()</script>") { "Body" })
      assert_nil escaped.at_css("script")
      assert_includes escaped.at_css("header").text, "<script>bad()</script>"
    end

    test "a section can keep its heading row for screen readers only on phones" do
      section = fragment(view.lc_section(title: "Balances", header_from: :sm, actions: "Edit") { "" }).at_css("section")

      assert_equal %w[lc-section lc-section--header-from-sm], section["class"].split
      assert_equal "Balances", section.at_css("header h2").text
      assert_raises(ArgumentError) { view.lc_section(title: "Balances", header_from: :xl) { "" } }
      assert_equal "header: was removed in 0.24.0; use header_from: :sm for header: :from_sm, or leave it out for :visible", assert_raises(ArgumentError) { view.lc_section(title: "Balances", header: :from_sm) { "" } }.message
    end

    test "blank titles and invalid heading levels are rejected" do
      assert_raises(ArgumentError) { view.lc_section(title: " ") { "" } }
      assert_raises(ArgumentError) { view.lc_section(title: "Usage", level: 7) { "" } }
    end

    test "anchored sections link to their target" do
      section = fragment(view.lc_section(title: "API", id: "api", anchor: true) { "Body" }).at_css("section#api")
      assert_equal %w[lc-section lc-anchor-target], section["class"].split
      assert_equal "#api", section.at_css("header h2 a[data-slot=heading-anchor]")["href"]

      assert_nil fragment(view.lc_section(title: "Plain", id: "plain") { "" }).at_css("a")
      assert_raises(ArgumentError) { view.lc_section(title: "Usage", anchor: true) { "" } }
    end

    test "section headers hold a heading row" do
      header = fragment(view.lc_section_header(id: "head") { view.lc_heading("Groups") }).at_css("header#head")
      assert_equal "lc-section-header", header["class"]
      assert fragment(view.lc_section_header(as: :div) { "" }).at_css("div.lc-section-header")
    end
  end
end
