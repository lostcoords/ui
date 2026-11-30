require "test_helper"

module Lostcoords::Ui
  class IconTest < HelperTest
    test "an icon is decoration unless it has a label" do
      icon = fragment(view.lc_icon("plus")).at_css("svg")

      assert_equal "true", icon["aria-hidden"]
      assert_equal "lc-icon", icon["class"]
      assert_equal "0 0 24 24", icon["viewbox"]
      assert_equal "http://www.w3.org/2000/svg", icon["xmlns"]
      assert icon.at_css("path")

      named = fragment(view.lc_icon("plus", label: "Add")).at_css("svg")
      assert_equal "img", named["role"]
      assert_equal "Add", named["aria-label"]
      assert_nil named["aria-hidden"]
    end

    test "every variant renders, and attributes go straight on the svg" do
      { outline: "0 0 24 24", solid: "0 0 24 24", mini: "0 0 20 20", micro: "0 0 16 16" }.each do |variant, box|
        assert_equal box, fragment(view.lc_icon("check", variant: variant)).at_css("svg")["viewbox"]
      end
      icon = fragment(view.lc_icon("check", class: "size-4", data: { icon: "inline-start" }, "stroke-width": 2)).at_css("svg")
      assert_equal %w[lc-icon size-4], icon["class"].split
      assert_equal "inline-start", icon["data-icon"]
      assert_equal "icon", icon["data-slot"]
      assert_equal "2", icon["stroke-width"]
      assert_equal "1.5", fragment(view.lc_icon("check")).at_css("svg")["stroke-width"], "a render never changes the next one"
    end

    test "unknown icons, variants and the removed options: raise" do
      assert_raises(ArgumentError) { view.lc_icon("not-an-icon") }
      assert_raises(ArgumentError) { view.lc_icon("plus", variant: :duotone) }
      assert_match(/options: was removed in 0\.18\.0/, assert_raises(ArgumentError) { view.lc_icon("plus", options: { class: "size-4" }) }.message)
    end
  end
end
