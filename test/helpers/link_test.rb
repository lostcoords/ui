require "test_helper"

module Lostcoords::Ui
  class LinkTest < HelperTest
    test "a link takes a tone and needs a URL" do
      link = fragment(view.lc_link("Guide", "/guide", tone: :muted, target: "_blank")).at_css("a[data-slot=link]")
      assert_equal %w[lc-link lc-link--muted], link["class"].split
      assert_equal %w[/guide _blank], [ link["href"], link["target"] ]
      assert_equal "lc-link", fragment(view.lc_link("Guide", "/guide")).at_css("a")["class"]
      assert_raises(ArgumentError) { view.lc_link("Guide", nil) }
      assert_raises(ArgumentError) { view.lc_link("Guide", "/", tone: :loud) }
      assert_equal "lc-link", fragment(view.lc_link("Guide", "/guide", tone: :default)).at_css("a")["class"]
      assert_equal "tone: :inherit was removed in 0.24.0; use tone: :default", assert_raises(ArgumentError) { view.lc_link("Guide", "/", tone: :inherit) }.message
    end

    test "a block is the link's content" do
      link = render('<%= lc_link("/guide", tone: :primary) do %><b>Guide</b><% end %>').at_css("a")
      assert_equal "/guide", link["href"]
      assert_equal "Guide", link.at_css("b").text
    end

    test "stretch: makes the link cover the surface it sits in" do
      link = fragment(view.lc_link("Design system", "/projects/1", stretch: true)).at_css("a")
      assert_equal %w[lc-link lc-link--stretch], link["class"].split
      assert_equal "Design system", link.text
    end

    test "size: small sets a citation under body text" do
      link = fragment(view.lc_link("Terms", "/terms", size: :small, tone: :muted)).at_css("a")
      assert_equal %w[lc-link lc-link--muted lc-link--small], link["class"].split
      assert_equal "lc-link", fragment(view.lc_link("Terms", "/terms", size: :default)).at_css("a")["class"]
      assert_raises(ArgumentError) { view.lc_link("Terms", "/terms", size: :large) }
    end
  end
end
