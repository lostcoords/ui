require "test_helper"

module Lostcoords::Ui
  class GlassTest < HelperTest
    test "glass is a bar by default and takes a shape, a variant and any element" do
      bar = fragment(view.lc_glass { "Nav" }).at_css("div")
      assert_equal %w[lc-glass lc-glass--bar], bar["class"].split
      assert_equal "glass", bar["data-slot"]

      panel = fragment(view.lc_glass(shape: :panel, variant: :thick, as: :nav, class: "p-2", aria: { label: "Main" }) { "Nav" }).at_css("nav")
      assert_equal %w[lc-glass lc-glass--panel lc-glass--thick p-2], panel["class"].split
      assert_equal "Main", panel["aria-label"]
      assert fragment(view.lc_glass(as: :output) { "42" }).at_css("output.lc-glass")
    end

    test "unknown shapes and the removed thick: raise" do
      assert_raises(ArgumentError) { view.lc_glass(shape: :blob) }
      assert_raises(ArgumentError) { view.lc_glass(variant: :thin) }
      assert_match(/thick: was removed in 0\.18\.0; use variant: :thick/, assert_raises(ArgumentError) { view.lc_glass(thick: true) }.message)
    end
  end
end
