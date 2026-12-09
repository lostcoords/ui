require "test_helper"

module Lostcoords::Ui
  class TooltipTest < HelperTest
    test "a tooltip that repeats its trigger's name stays out of the accessibility tree" do
      html = render('<%= lc_tooltip("Copy link") do |tip| %><%= tag.button "Copy link", **tip %><% end %>')
      tooltip = html.at_css("[data-slot=tooltip]")
      content = tooltip.at_css("[data-slot=tooltip-content]")

      assert_equal "lc-tooltip", tooltip["class"]
      assert_equal "true", content["aria-hidden"]
      assert_nil content["role"]
      assert_nil content["id"]
      assert_nil tooltip.at_css("button")["aria-describedby"]
    end

    test "describes: true points the trigger at the tooltip" do
      html = render('<%= lc_tooltip("Anyone with the link can view", describes: true, side: :bottom) do |tip| %><%= tag.button "Share", **tip %><% end %>')
      content = html.at_css("[data-slot=tooltip-content]")

      assert_equal "tooltip", content["role"]
      assert_nil content["aria-hidden"]
      assert_match(/\Alc-tooltip-[A-Za-z0-9]{8}\z/, content["id"])
      assert_equal content["id"], html.at_css("button")["aria-describedby"]
      assert_equal "lc-tooltip", html.at_css("[data-slot=tooltip]")["class"]
      assert_equal %w[manual bottom center], [ content["popover"], content["data-side"], content["data-align"] ]

      named = render('<%= lc_tooltip("Hint", describes: true, id: "share-tip") do |tip| %><%= tag.button "Share", **tip %><% end %>')
      assert_equal "share-tip", named.at_css("button")["aria-describedby"]
    end

    # The document's listeners show every .lc-tooltip, so a tooltip carries no Stimulus wiring for
    # Stimulus to connect, and a host's own controller on it is kept.
    test "a tooltip carries no controller or actions of its own" do
      html = render('<%= lc_tooltip("Copy link", data: { controller: "clipboard" }) do |tip| %><%= tag.button "Copy link", **tip %><% end %>')
      tooltip = html.at_css("[data-slot=tooltip]")

      assert_equal "clipboard", tooltip["data-controller"]
      assert_nil tooltip["data-action"]
      assert_empty html.css("*").flat_map { |node| node.attributes.keys.grep(/\Adata-lc-tooltip/) }
    end

    test "the block's attributes are the trigger's aria-describedby and nothing else" do
      yielded = []
      view.lc_tooltip("Hint") { |tip| yielded << tip; "" }
      view.lc_tooltip("Hint", describes: true, id: "tip") { |tip| yielded << tip; "" }

      assert_equal [ {}, { aria: { describedby: "tip" } } ], yielded
    end

    test "text and side are checked" do
      assert_raises(ArgumentError) { view.lc_tooltip("") }
      assert_raises(ArgumentError) { view.lc_tooltip("Hint", side: :left) }
      assert_raises(ArgumentError) { view.lc_tooltip("Hint", id: "") }
    end
  end
end
