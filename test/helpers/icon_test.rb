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
      assert_raises(ArgumentError) { view.lc_icon("plus", options: { class: "size-4" }) }
    end

    test "an icon of the app's own is a file in app/assets/icons, drawn in the text colour, and wins over a Heroicon" do
      icon = fragment(view.lc_icon("rubyonrails")).at_css("svg")
      assert_equal "lc-icon", icon["class"]
      assert_match(/\Alight-dark\(oklch/, icon["fill"], "the file's own fill is kept")
      assert_equal "0 0 24 24", icon["viewbox"]
      assert_equal "http://www.w3.org/2000/svg", icon["xmlns"]
      assert_nil icon["role"]
      assert_nil icon.at_css("title")
      assert icon.at_css("path")
      assert_equal "Rails", fragment(view.lc_icon("rubyonrails", label: "Rails")).at_css("svg")["aria-label"]

      Dir.mktmpdir do |dir|
        File.write(File.join(dir, "check.svg"), %(<svg viewBox="0 0 8 8"><title>Own</title><rect width="8" height="8"/></svg>))
        Icons.directory = Pathname(dir)
        own = fragment(view.lc_icon("check")).at_css("svg")
        assert_equal "0 0 8 8", own["viewbox"]
        assert_equal "currentColor", own["fill"], "a file with no fill draws in the text colour"
        assert own.at_css("rect")
        assert_raises(ArgumentError) { view.lc_icon("missing") }
      ensure
        Icons.directory = nil
      end
    end
  end
end
