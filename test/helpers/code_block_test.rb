require "test_helper"

module Lostcoords::Ui
  class CodeBlockTest < HelperTest
    test "plain source is escaped and preserves whitespace even when marked HTML safe" do
      source = "  <script>alert('hello')</script>\n\t<&>\n".html_safe
      html = fragment(view.lc_code_block(source, id: "example", language: :html, label: "HTML example", class: "w-full", data: { controller: "analytics" }))
      root = html.at_css("[data-slot=code-block]")
      assert_equal source, html.at_css("pre code").text
      assert_nil html.at_css("script")
      assert_equal "example", root["id"]
      assert_equal "lc-code-block analytics", root["data-controller"]
      assert_includes root["class"].split, "w-full"
      assert_equal "example-code", html.at_css("[data-lc-copy-source]")["data-lc-copy-source"]
      assert_equal "HTML example, HTML", html.at_css("pre")["aria-label"]
      assert_equal "Copy HTML example, HTML", html.at_css("button")["aria-label"]
      assert_equal "HTML", html.at_css("[data-slot=code-block-language]").text
      assert_nil html.at_css("[data-slot=code-block-header]")
    end

    test "callers can supply highlighted markup without changing source text" do
      source = "puts '<hello>'\n"
      html = view.lc_code_block(source, id: "highlighted") { |code| view.tag.span(code, class: "token") }
      assert_equal source, fragment(html).at_css("pre code").text
      assert fragment(html).at_css("pre code span.token")
      assert_nil fragment(html).at_css("hello")
    end

    test "a title is escaped and shown beside the language" do
      titled = fragment(view.lc_code_block("puts 'hello'", id: "file", language: :ruby, title: "<draft>.rb"))
      assert_equal "<draft>.rb", titled.at_css("[data-slot=code-block-title]").text
      assert_nil titled.at_css("draft")
    end

    test "long snippets expose a button for the rest and can opt out" do
      source = (1..12).map { |n| "line #{n}\n" }.join
      html = fragment(view.lc_code_block(source, id: "long", max_lines: 5))
      toggle = html.at_css("[data-slot=code-block-expand] button")
      assert_equal source, html.at_css("pre code").text
      assert_equal "--_lc-code-block-lines: 5", html.at_css("[data-slot=code-block]")["style"]
      assert_equal "false", toggle["aria-expanded"]
      assert_equal html.at_css("pre")["id"], toggle["aria-controls"]
      assert_equal "Show all code", toggle.text
      assert_equal "Show less code", toggle["data-collapse-label"]
      full = fragment(view.lc_code_block(source, id: "full", max_lines: nil))
      assert_nil full.at_css("[data-slot=code-block-expand]")
    end

    test "several sources are tabs with a header, and one panel each" do
      html = fragment(view.lc_code_block(id: "pair", label: "Install") do |code|
        code.source "gem 'lostcoords-ui'", "Rails", language: :ruby, icon: "check", data: { probe: "1" }
        code.source "bun add @lostcoords/ui", "TypeScript", language: :shell
      end)
      assert_equal "lc-code-block lc-tabs", html.at_css("[data-slot=code-block]")["data-controller"]
      assert_equal "Install", html.at_css("[role=tablist]")["aria-label"]
      tabs = html.css("[role=tab]")
      assert_equal %w[Rails TypeScript], tabs.map { it.text.strip }
      assert_equal %w[true false], tabs.map { it["aria-selected"] }
      assert tabs.first.at_css("svg.lc-icon")
      panels = html.css("[role=tabpanel]")
      assert_equal [ nil, "hidden" ], panels.map { it["hidden"] }
      assert_equal tabs.map { it["aria-controls"] }, panels.map { it["id"] }
      assert_equal "1", panels.first["data-probe"]
      assert_equal %w[Ruby Shell], html.css("[data-slot=code-block-language]").map(&:text)
      assert_equal 2, html.css("[data-lc-copy-source]").size
      assert_nil html.at_css("pre[role=region]")
    end

    test "copy: :hover and attached are classes and data the stylesheet reads" do
      html = fragment(view.lc_code_block("code", id: "joined", copy: :hover, attached: true))
      root = html.at_css("[data-slot=code-block]")
      assert_equal "hover", root["data-copy"]
      assert_includes root["class"].split, "lc-code-block--attached"
    end

    test "an icon of the app's own can be a source's icon" do
      html = fragment(view.lc_code_block(id: "own", label: "Host") do |code|
        code.source "a", "Rails", icon: "rubyonrails"
        code.source "b", "TypeScript", icon: "typescript"
      end)
      assert_equal 2, html.css("[role=tab] svg.lc-icon").size
    end

    test "invalid labels, collapse limits and sources fail at the component boundary" do
      [ 0, -1, 1.5, "10", false ].each do |max_lines|
        assert_raises(ArgumentError) { view.lc_code_block("code", id: "example", max_lines: max_lines) }
      end
      assert_raises(ArgumentError) { view.lc_code_block("code", id: "") }
      assert_raises(ArgumentError) { view.lc_code_block("code", id: "example", label: "") }
      assert_raises(ArgumentError) { view.lc_code_block(id: "none") { |_code| } }
      assert_raises(ArgumentError) { view.lc_code_block(id: "no-label") { |code| code.source("a", "A"); code.source("b", "B") } }
      assert_raises(ArgumentError) { view.lc_code_block(id: "twice", label: "X") { |code| code.source("a", "A"); code.source("b", "A") } }
      assert_raises(ArgumentError) { view.lc_code_block("code", copy: :never) }
    end
  end
end
