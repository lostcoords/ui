require "test_helper"

module Lostcoords::Ui
  class GlassTest < HelperTest
    test "glass is a bar by default and takes a variant and any element" do
      bar = fragment(view.lc_glass { "Nav" }).at_css("div")
      assert_equal %w[lc-glass lc-glass--bar], bar["class"].split
      assert_equal "glass", bar["data-slot"]

      panel = fragment(view.lc_glass(variant: :panel, as: :nav, class: "p-2", aria: { label: "Main" }) { "Nav" }).at_css("nav")
      assert_equal %w[lc-glass lc-glass--panel p-2], panel["class"].split
      assert_equal "Main", panel["aria-label"]
      assert fragment(view.lc_glass(as: :output) { "42" }).at_css("output.lc-glass")
    end

    test "glass, a card and the layout containers with no block are empty elements" do
      glass = fragment(view.lc_glass(as: :span, aria: { hidden: true })).at_css("span.lc-glass")
      assert_equal "", glass.text
      assert_equal "true", glass["aria-hidden"]
      assert_equal "", fragment(view.lc_card(id: "empty")).at_css("#empty.lc-card").text
      assert_equal "", fragment(view.lc_stack(id: "empty")).at_css("#empty.lc-stack").text
    end

    test "unknown variants and the 0.23 names raise with their replacement" do
      assert_raises(ArgumentError) { view.lc_glass(variant: :blob) }
      assert_equal "shape: was removed in 0.24.0; use variant:", assert_raises(ArgumentError) { view.lc_glass(shape: :panel) }.message
      assert_match(/variant: :thick was removed in 0\.24\.0; set --lc-glass-fill/, assert_raises(ArgumentError) { view.lc_glass(variant: :thick) }.message)
      assert_raises(ArgumentError) { view.lc_glass(thick: true) }
      assert_match(/variant: :regular was removed in 0\.24\.0/, assert_raises(ArgumentError) { view.lc_glass(variant: :regular) }.message)
    end
  end
end
