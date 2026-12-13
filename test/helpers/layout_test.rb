require "test_helper"

module Lostcoords::Ui
  class LayoutTest < HelperTest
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
  end
end
