require "test_helper"
require "lostcoords/ui/test/view_assertions"

module Lostcoords::Ui
  # The docs app's views are what api.json and llms.txt teach, so they keep the rules the kit asks of
  # an app: assert_lc_views over test/dummy, as an app runs it over itself.
  class ViewRulesTest < ActiveSupport::TestCase
    include Test::ViewAssertions

    # The docs' own names that share the kit's prefix, and the testing guide's example of an app's own
    # (ContractTest::DOCS_OWN), the lc-check binary and the id of the toast region the htmx guide names.
    OWN = %w[lc-code-block lc-code-block-copy --lc-code-block-padding --lc-code-block-lines lc-own-thing lc-check lc-toasts].freeze

    ALLOW = {}.freeze

    test "the docs app uses the kit as it asks" do
      warnings = assert_lc_views(root: Rails.root, own: OWN, allow: ALLOW)
      assert_empty warnings.map(&:to_s), "the docs app rebuilds a behaviour the kit has"
    end
  end
end
