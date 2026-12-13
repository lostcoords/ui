require "test_helper"

module Lostcoords::Ui
  class TooltipTest < HelperTest
    # The document's listeners show every .lc-tooltip, so a tooltip carries no Stimulus wiring for
    # Stimulus to connect, and a host's own controller on it is kept.
    test "a tooltip carries no controller or actions of its own" do
      html = render('<%= lc_tooltip("Copy link", data: { controller: "clipboard" }) do |tip| %><%= tag.button "Copy link", **tip %><% end %>')
      tooltip = html.at_css("[data-slot=tooltip]")

      assert_equal "clipboard", tooltip["data-controller"]
      assert_nil tooltip["data-action"]
      assert_empty html.css("*").flat_map { |node| node.attributes.keys.grep(/\Adata-lc-tooltip/) }
    end
  end
end
