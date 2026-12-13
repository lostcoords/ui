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
  end
end
