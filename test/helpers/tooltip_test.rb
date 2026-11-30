require "test_helper"

module Lostcoords::Ui
  class TooltipTest < HelperTest
    test "tooltips describe their trigger" do
      html = render('<%= lc_tooltip "Copy link", id: "tip", side: :bottom do |tip| %><%= lc_button "Copy", **tip %><% end %>')
      assert_equal "tip", html.at_css("button")["aria-describedby"]
      assert_equal "Copy link", html.at_css("#tip[role=tooltip]").text
      assert_equal "bottom", html.at_css("[data-slot=tooltip]")["data-side"]
      assert_raises(ArgumentError) { view.lc_tooltip("x", id: "t", side: :left) }
    end

    test "a tooltip without an id repeats its trigger's label and is not read" do
      html = render('<%= lc_tooltip "Copy" do |tip| %><%= lc_button "Copy", **tip %><% end %>')
      assert_nil html.at_css("button")["aria-describedby"]
      content = html.at_css("[data-slot=tooltip-content]")
      assert_equal "true", content["aria-hidden"]
      assert_nil content["role"]
      assert_nil content["id"]
    end

    test "tooltips open from hover and focus" do
      html = render('<%= lc_tooltip "Copy", id: "tip" do |tip| %><%= lc_button "Copy", **tip %><% end %>')
      tooltip = html.at_css("[data-slot=tooltip]")
      assert_equal "lc-tooltip", tooltip["data-controller"]
      refute_includes tooltip["data-action"], "keydown", "Escape goes through the dismiss stack"
      assert_includes tooltip["data-action"], "mouseenter->lc-tooltip#show"
      assert_equal "content", html.at_css("#tip")["data-lc-tooltip-target"]
    end
  end
end
