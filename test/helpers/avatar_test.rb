require "test_helper"

module Lostcoords::Ui
  class AvatarTest < HelperTest
    test "an avatar takes its initials and its name from name" do
      avatar = fragment(view.lc_avatar("Alex Lee")).at_css("[data-slot=avatar]")

      assert_equal "span", avatar.name
      assert_equal "lc-avatar", avatar["class"]
      assert_equal "img", avatar["role"]
      assert_equal "Alex Lee", avatar["aria-label"]
      assert_equal "AL", avatar.at_css("[data-slot=avatar-initials]").text
      assert_equal "true", avatar.at_css("[data-slot=avatar-initials]")["aria-hidden"]
    end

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

    test "an avatar without a name is just its initials, with no role" do
      avatar = fragment(view.lc_avatar(initials: "AL")).at_css("[data-slot=avatar]")

      assert_nil avatar["role"]
      assert_nil avatar["aria-label"]
      assert_nil avatar.at_css("[data-slot=avatar-initials]")["aria-hidden"]
      labelled = fragment(view.lc_avatar(initials: "AL", aria: { label: "Alex Lee" })).at_css("[data-slot=avatar]")
      assert_equal %w[img true], [ labelled["role"], labelled.at_css("[data-slot=avatar-initials]")["aria-hidden"] ]
    end

    test "a photo lies over the initials, which stay for a photo that fails" do
      avatar = fragment(view.lc_avatar("Alex Lee", src: "/alex.jpg")).at_css("[data-slot=avatar]")
      image = avatar.at_css("img[data-slot=avatar-image]")

      assert_equal "/alex.jpg", image["src"]
      assert_equal "", image["alt"]
      assert_equal "Alex Lee", avatar["aria-label"]
      assert_equal "AL", avatar.at_css("[data-slot=avatar-initials]").text
      assert_equal avatar.children.last, image

      decorative = fragment(view.lc_avatar(src: "/alex.jpg")).at_css("[data-slot=avatar]")
      assert_nil decorative["role"]
      assert_nil decorative.at_css("[data-slot=avatar-initials]")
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

    test "color: fills the avatar and ring: rings it" do
      avatar = fragment(view.lc_avatar("Alex Lee", color: "#0a7", ring: true)).at_css("[data-slot=avatar]")

      assert_equal %w[lc-avatar lc-avatar--color lc-avatar--ring], avatar["class"].split
      assert_equal "--lc-avatar-bg: #0a7", avatar["style"]
    end

    test "an avatar button needs a name" do
      button = fragment(view.lc_avatar("Alex Lee", as: :button, aria: { haspopup: "menu" })).at_css("button[data-slot=avatar]")

      assert_equal "button", button["type"]
      assert_equal "Alex Lee", button["aria-label"]
      assert_nil button["role"]
      assert fragment(view.lc_avatar(initials: "AL", as: :button, aria: { label: "Account" })).at_css("button[aria-label=Account]")
      assert_raises(ArgumentError) { view.lc_avatar(initials: "AL", as: :button) }
      assert_raises(ArgumentError) { view.lc_avatar("Alex Lee", as: :a) }
    end

    test "the options 0.18.0 removed are no options" do
      assert_raises(ArgumentError) { view.lc_avatar("AL", alt: "Alex Lee") }
      assert_raises(ArgumentError) { view.lc_avatar("AL", ink: true) }
      assert_raises(ArgumentError) { view.lc_avatar("AL", linked: true) }
      assert_raises(ArgumentError) { view.lc_avatar_stack(compact: true) }
      assert_match(/lc_avatar_stack has no row: option; did you mean row_attributes:\?/, assert_raises(ArgumentError) { view.lc_avatar_stack(row: { id: "x" }) }.message)
    end

    test "a stack pins its avatars to one size, tightens its overlap and is a group when labelled" do
      html = render('<%= lc_avatar_stack(label: "Alex and Sam", size: :sm, overlap: :sm, row_attributes: { data: { stack_target: "row" } }) do %><%= lc_avatar "Alex Lee" %><%= lc_avatar "Sam Kim", size: :lg %><% end %>')
      stack = html.at_css("[data-slot=avatar-stack]")

      assert_equal %w[lc-avatar-stack lc-avatar-stack--sm lc-avatar-stack--overlap-sm], stack["class"].split
      assert_equal %w[group Alex\ and\ Sam], [ stack["role"], stack["aria-label"] ]
      assert_equal "row", stack.at_css("> [data-slot=avatar-stack-row]")["data-stack-target"]
      assert_equal 2, stack.css("[data-slot=avatar-stack-row] > .lc-avatar").size

      plain = fragment(view.lc_avatar_stack(size: 5.5) { "" }).at_css("[data-slot=avatar-stack]")
      assert_nil plain["role"]
      assert_equal "--lc-avatar-size: calc(var(--spacing) * 5.5)", plain["style"]
      assert_raises(ArgumentError) { view.lc_avatar_stack(size: :xl) }
      assert_raises(ArgumentError) { view.lc_avatar_stack(overlap: :lg) }
    end

    test "an avatar badge is a mark, a named button or a label for a hidden input" do
      mark = fragment(view.lc_avatar_badge("lock-closed")).at_css("span[data-slot=avatar-badge]")
      assert_equal %w[lc-avatar-badge lc-avatar-badge--sm], mark["class"].split
      assert_equal "true", mark["aria-hidden"]

      named = fragment(view.lc_avatar_badge("lock-closed", label: "Private")).at_css("span")
      assert_equal %w[img Private], [ named["role"], named["aria-label"] ]

      button = fragment(view.lc_avatar_badge("camera", label: "Change photo", as: :button)).at_css("button")
      assert_equal %w[lc-avatar-badge lc-avatar-badge--md lc-avatar-badge--control], button["class"].split
      assert_equal %w[button Change\ photo], [ button["type"], button["aria-label"] ]

      label = fragment(view.lc_avatar_badge("camera", label: "Change photo", as: :label, for: "photo")).at_css("label")
      assert_equal "photo", label["for"]
      assert_equal "Change photo", label.at_css(".lc-sr-only").text
      assert_raises(ArgumentError) { view.lc_avatar_badge("camera", as: :button) }
      assert_raises(ArgumentError) { view.lc_avatar_badge("camera", label: "Change photo", as: :label) }
      assert_raises(ArgumentError) { view.lc_avatar_badge("camera", label: "Change photo", as: :button, size: :sm) }
    end

    test "image_attributes: reach the photo" do
      image = fragment(view.lc_avatar("Ada", src: "/ada.png", image_attributes: { loading: "lazy", referrerpolicy: "no-referrer", src: "/other.png" })).at_css("img[data-slot=avatar-image]")
      assert_equal [ "/ada.png", "lazy", "no-referrer", "" ], [ image["src"], image["loading"], image["referrerpolicy"], image["alt"] ]
    end
  end
end
