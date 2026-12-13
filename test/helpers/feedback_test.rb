require "test_helper"

module Lostcoords::Ui
  class FeedbackTest < HelperTest
    test "a spinner is announced once, or hidden" do
      spinner = fragment(view.lc_spinner).at_css("[data-slot=spinner]")
      assert_equal %w[lc-spinner status], [ spinner["class"], spinner["role"] ]
      assert_equal "Loading…", spinner.at_css(".lc-sr-only").text

      quiet = fragment(view.lc_spinner(size: :sm, label: nil)).at_css("[data-slot=spinner]")
      assert_equal %w[lc-spinner lc-spinner--sm], quiet["class"].split
      assert_equal "true", quiet["aria-hidden"]
      assert_nil quiet["role"]
      assert_empty quiet.children
      assert_equal "読み込み中…", I18n.with_locale(:ja) { fragment(view.lc_spinner).text }
      assert_raises(ArgumentError) { view.lc_spinner(size: :xl) }
    end

    test "media: stands above the title in place of the icon badge" do
      state = render('<%= lc_empty_state(title: "Nothing fits", media: image_tag("/mascot.svg", alt: ""), id: "empty") %>').at_css("#empty")

      assert_equal %w[empty-state-media empty-state-heading], state.element_children.map { |child| child["data-slot"] }
      assert_equal "/mascot.svg", state.at_css("[data-slot=empty-state-media] > img")["src"]
      assert_raises(ArgumentError) { view.lc_empty_state(title: "Nothing", icon: "inbox", media: view.tag.span("x")) }
    end

    test "a skeleton takes a shape and a height" do
      skeleton = ->(**options) { fragment(view.lc_skeleton(**options)).at_css("span") }

      assert_equal %w[lc-skeleton lc-skeleton--circle], skeleton.(shape: :circle)["class"].split
      assert_equal "--lc-skeleton-height: calc(var(--spacing) * 14)", skeleton.(height: 14)["style"]
      assert_equal "--lc-skeleton-height: var(--spacing-control-sm)", skeleton.(height: :sm)["style"]
      assert_nil skeleton.()["style"]
      assert_raises(ArgumentError) { view.lc_skeleton(height: 0) }
      assert_raises(ArgumentError) { view.lc_skeleton(shape: :square) }
    end

    test "an empty state's padding is a class unless it is the section's" do
      state = ->(**options) { fragment(view.lc_empty_state(title: "None", **options)).at_css("[data-slot=empty-state]") }

      assert_equal %w[lc-empty-state], state.()["class"].split
      assert_equal %w[lc-empty-state lc-empty-state--padding-md], state.(padding: :md)["class"].split
      assert_equal %w[lc-empty-state lc-empty-state--padding-none], state.(padding: :none)["class"].split
    end
  end
end
