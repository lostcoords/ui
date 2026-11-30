require "test_helper"

module Lostcoords::Ui
  class GlassTest < HelperTest
    test "glass rejects an unknown shape" do
      assert_raises(ArgumentError) { view.lc_glass_class(shape: :blob) }
    end

    test "glass takes an element" do
      glass = fragment(view.lc_glass(shape: :panel, as: :label, for: "q") { "Search" }).at_css("label[for=q][data-slot=glass]")
      assert_includes glass["class"].split, "lc-glass"
      assert_includes glass["class"].split, "rounded-3xl"
      assert_raises(ArgumentError) { view.lc_glass(as: :button) }
    end
  end
end
