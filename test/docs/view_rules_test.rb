require "test_helper"
require "lostcoords/ui/test/view_assertions"

module Lostcoords::Ui
  # The docs app's views are what api.json and llms.txt teach, so they keep the rules the kit asks of
  # an app: assert_lc_views over test/dummy, as an app runs it over itself.
  class ViewRulesTest < ActiveSupport::TestCase
    include Test::ViewAssertions

    # The docs' own names that share the kit's prefix, and the testing guide's example of an app's own
    # (ContractTest::DOCS_OWN).
    OWN = %w[lc-code-block lc-code-block-copy --lc-code-block-padding --lc-code-block-lines lc-own-thing].freeze

    ALLOW = {
      "app/views/showcase/specimens/_list_group.html.erb:kit_class" =>
        "a switch row: lc_list_row as: :label wraps the bare switch input, and lc_switch renders a label of its own",
      "app/views/showcase/specimens/_avatar_upload_color.html.erb:hand_wired" =>
        "lc_avatar_upload publishes lc-avatar-upload#color for swatches of your own; no attribute does it",
      "app/views/showcase/specimens/_avatar_upload_rotate.html.erb:hand_wired" =>
        "lc_avatar_upload trigger: false publishes lc-avatar-upload#choose for a trigger of your own; a <label for> can't show the input's focus from inside the avatar",
      "app/views/showcase/specimens/_snap_sheet.html.erb:hand_wired" =>
        "lc_snap_sheet publishes lc-snap-sheet#settle with data-lc-snap-sheet-snap-param; no attribute does it"
    }.freeze

    # The guides and component pages in home/ are left out until their rewrite lands.
    EXCLUDE = %w[app/views/home/**/*].freeze

    test "the docs app uses the kit as it asks" do
      warnings = assert_lc_views(root: Rails.root, own: OWN, allow: ALLOW, exclude: EXCLUDE)
      assert_empty warnings.map(&:to_s), "the docs app rebuilds a behaviour the kit has"
    end
  end
end
