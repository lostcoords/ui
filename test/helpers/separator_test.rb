require "test_helper"

module Lostcoords::Ui
  class SeparatorTest < HelperTest
    test "a plain separator is an hr" do
      hr = fragment(view.lc_separator).at_css("hr")
      assert_equal "lc-separator", hr["class"]
      assert_equal "separator", hr["data-slot"]
    end

    test "a labelled separator is named by its label" do
      separator = fragment(view.lc_separator("or")).at_css("div")
      assert_equal "separator", separator["role"]
      assert_equal "or", separator["aria-label"]
      assert_equal "or", separator.at_css("[data-slot=separator-label]").text
    end

    test "a vertical separator says its orientation" do
      separator = fragment(view.lc_separator(orientation: :vertical)).at_css("div")
      assert_equal %w[lc-separator lc-separator--vertical], separator["class"].split
      assert_equal "separator", separator["role"]
      assert_equal "vertical", separator["aria-orientation"]
    end

    test "a decorative separator is hidden, and its label stays text" do
      assert_equal "true", fragment(view.lc_separator(decorative: true)).at_css("div")["aria-hidden"]
      labelled = fragment(view.lc_separator("or", decorative: true)).at_css("div")
      assert_nil labelled["role"]
      assert_nil labelled["aria-hidden"]
      assert_equal "or", labelled.text
    end

    test "a tone tints the line and its label, and the default adds no class" do
      assert_equal %w[lc-separator lc-separator--primary], fragment(view.lc_separator("New", tone: :primary)).at_css("div")["class"].split
      assert_equal %w[lc-separator lc-separator--vertical lc-separator--destructive], fragment(view.lc_separator(orientation: :vertical, tone: :destructive)).at_css("div")["class"].split
      assert_equal "lc-separator", fragment(view.lc_separator(tone: :default)).at_css("hr")["class"]
      assert_raises(ArgumentError) { view.lc_separator(tone: :loud) }
    end

    test "orientation is horizontal or vertical" do
      assert_raises(ArgumentError) { view.lc_separator(orientation: :diagonal) }
    end
  end
end
