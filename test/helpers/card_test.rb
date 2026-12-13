require "test_helper"

module Lostcoords::Ui
  class CardTest < HelperTest
    test "padding, tone, variant and the element are options" do
      card = ->(**options) { fragment(view.lc_card(**options) { "Body" }).children.first }

      assert_equal %w[lc-card lc-card--padding-sm], card.(padding: :sm)["class"].split
      assert_equal %w[lc-card lc-card--padding-none lc-card--destructive], card.(padding: "none", tone: :destructive)["class"].split
      assert_equal %w[section li form], %i[section li form].map { |element| card.(as: element).name }
      assert_equal %w[lc-card lc-card--padding-lg], card.(padding: :lg)["class"].split
      assert_raises(ArgumentError) { card.(padding: :xl) }
      assert_raises(ArgumentError) { card.(tone: :warning) }
      assert_equal %w[lc-card lc-card--page], card.(variant: :page)["class"].split
      assert_raises(ArgumentError) { card.(variant: :muted) }
    end
  end
end
