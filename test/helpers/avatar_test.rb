require "test_helper"

module Lostcoords::Ui
  class AvatarTest < HelperTest
    test "initials are two Latin letters, or one grapheme of another script, or ? for no name" do
      initials = ->(name) { fragment(view.lc_avatar(name)).at_css("[data-slot=avatar-initials]").text }

      assert_equal "AL", initials.("alex")
      assert_equal "DA", initials.("Dav")
      assert_equal "HA", initials.("Haruka Yamada")
      assert_equal "A", initials.("a b")
      assert_equal "ÉL", initials.("élodie")
      assert_equal "田", initials.("田中")
      assert_equal "さ", initials.("さくら")
      assert_equal "🦊", initials.("🦊 Fox")
      assert_equal "🇯🇵", initials.("🇯🇵 Japan")
      assert_equal "?", initials.(nil)
      assert_equal "?", initials.("  ")
      assert_equal "山", initials.("山田 太郎")
      assert_equal "김", initials.("김민준")
      assert_equal "🦊", fragment(view.lc_avatar("Alex Lee", initials: "🦊")).at_css("[data-slot=avatar-initials]").text
      assert_equal "<b>AL</b>", render('<%= lc_avatar("Alex Lee") do %><b>AL</b><% end %>').at_css("[data-slot=avatar-initials]").inner_html
    end

    test "size is a name or any spacing step, and sets one variable" do
      classes = ->(**options) { fragment(view.lc_avatar("Alex Lee", **options)).at_css("[data-slot=avatar]") }

      assert_equal %w[lc-avatar lc-avatar--xs], classes.(size: :xs)["class"].split
      assert_equal %w[lc-avatar lc-avatar--2xl], classes.(size: "2xl")["class"].split
      assert_equal "--lc-avatar-size: calc(var(--spacing) * 7)", classes.(size: 7)["style"]
      assert_equal "--lc-avatar-size: calc(var(--spacing) * 5.5); width: 2rem", classes.(size: 5.5, style: "width: 2rem")["style"]
      assert_equal %w[lc-avatar], classes.(size: nil)["class"].split, "nil takes the default size"
      assert_raises(ArgumentError) { classes.(size: :huge) }
      assert_raises(ArgumentError) { classes.(size: 0) }
      assert_raises(ArgumentError) { classes.(size: :xxl) }
    end
  end
end
