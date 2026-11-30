require "test_helper"

module Lostcoords::Ui
  class AvatarTest < HelperTest
    test "avatars render text or native images with meaningful alt text" do
      assert_equal "<AB>", fragment(view.lc_avatar("<AB>")).at_css("span").text
      html = view.lc_avatar { view.tag.abbr("AB", title: "Ada Baker") }
      assert_equal "Ada Baker", fragment(html).at_css("span abbr")["title"]
      image = fragment(view.lc_avatar(src: "/avatar.jpg", alt: "Ada", size: :lg, loading: "lazy")).at_css("img")
      assert_equal "/avatar.jpg", image["src"]
      assert_equal "Ada", image["alt"]
      assert_equal "lazy", image["loading"]
      assert_equal "", fragment(view.lc_avatar(src: "/avatar.jpg")).at_css("img")["alt"]

      html = view.lc_avatar_stack(compact: true, id: "team") { view.lc_avatar("AB") }
      assert_equal "AB", fragment(html).at_css("#team .lc-avatar-stack__row > .lc-avatar").text

      button = fragment(view.lc_avatar("AB", as: :button, aria: { label: "Change colour" })).at_css("button[type=button]")
      assert_includes button["class"].split, "lc-avatar"
      assert_equal "Change colour", button["aria-label"]
      assert_raises(ArgumentError) { view.lc_avatar("AB", as: :a) }

      row = fragment(view.lc_avatar_stack(row: { aria: { hidden: true }, data: { stack_target: "row" } }) { view.lc_avatar("AB") }).at_css(".lc-avatar-stack__row")
      assert_equal "true", row["aria-hidden"]
      assert_equal "row", row["data-stack-target"]
    end

    test "large avatars have a distinct size" do
      refute_equal view.lc_avatar_class(size: :md), view.lc_avatar_class(size: :lg)
    end

    test "an avatar badge is a decorative mark, a named button or a label for a hidden input" do
      mark = fragment(view.lc_avatar_badge("lock-closed")).at_css("[data-slot=avatar-badge]")
      assert_equal "span", mark.name
      assert_equal "true", mark["aria-hidden"]
      assert_includes mark["class"].split, "size-7"

      button = fragment(view.lc_avatar_badge("camera", label: "Photo", as: :button, aria: { haspopup: "menu" })).at_css("button")
      assert_equal "button", button["type"]
      assert_equal "Photo", button["aria-label"]
      assert_equal "menu", button["aria-haspopup"]
      assert_includes button["class"].split, "size-11"

      label = fragment(view.lc_avatar_badge("camera", label: "Upload", as: :label, for: "user_avatar")).at_css("label")
      assert_equal "user_avatar", label["for"]
      assert_equal "Upload", label.at_css(".sr-only").text

      assert_raises(ArgumentError) { view.lc_avatar_badge("camera", as: :button) }
      assert_raises(ArgumentError) { view.lc_avatar_badge("camera", label: "Upload", as: :label) }
      assert_raises(ArgumentError) { view.lc_avatar_badge("camera", label: "Photo", as: :button, size: :sm) }
    end

    test "an avatar stack pins its avatars to one size and can tighten its overlap" do
      stack = fragment(view.lc_avatar_stack(size: 5.5, overlap: :sm) { view.lc_avatar("AB", size: :sm) }).at_css("[data-slot=avatar-stack]")
      classes = stack["class"].split
      assert_includes classes, "[--lc-avatar-size:--spacing(5.5)]"
      assert_includes classes, "[--lc-avatar-stack-overlap:--spacing(0.5)]"
      assert_not_includes classes, "[--lc-avatar-size:--spacing(8)]"
      assert_equal view.lc_avatar_stack_class, view.lc_avatar_stack_class(size: :md, overlap: :md)
      assert_raises(ArgumentError) { view.lc_avatar_stack(size: 9) { "" } }
      assert_raises(ArgumentError) { view.lc_avatar_stack(compact: true, size: :sm) { "" } }
    end

    test "avatar sizes grow in order and keep the 0.7 sizes" do
      sizes = %i[xs sm md lg xl xxl].map { |size| avatar_size(view.lc_avatar_class(size: size)) }

      assert_equal [ 5, 6.5, 8, 12, 24, 28 ], sizes
      assert_raises(ArgumentError) { view.lc_avatar("AB", size: :"2xl") }
    end

    test "avatars reject a nil size" do
      assert_raises(ArgumentError) { view.lc_avatar("AB", size: nil) }
    end

    test "spacing steps size avatars between the named sizes" do
      assert_equal [ 7, 11 ], [ 7, 11 ].map { |size| avatar_size(view.lc_avatar_class(size: size)) }
      assert_raises(ArgumentError) { view.lc_avatar("AB", size: 9) }
    end

    test "initials scale from the effective size unless a font size is pinned" do
      avatar = view.lc_avatar_class(size: :lg)

      assert_includes avatar, "text-[length:var(--lc-avatar-font-size,calc(var(--lc-avatar-size,var(--lc-avatar-size-default,"
      assert_includes avatar, "[--lc-avatar-font-scale-default:0.333]"
    end

    private
      def avatar_size(classes) = classes[/--lc-avatar-size-default:--spacing\(([\d.]+)\)\]/, 1]&.to_f || 8
  end
end
