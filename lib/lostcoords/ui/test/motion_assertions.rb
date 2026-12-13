require "lostcoords/ui/motion_check"

module Lostcoords::Ui
  module Test
    # For an app's own test: the app's stylesheet keeps to the Motion guide.
    #
    #   class UiMotionTest < ActiveSupport::TestCase
    #     include Lostcoords::Ui::Test::MotionAssertions
    #     test("the motion keeps to the guide") { assert_lc_motion(root: Rails.root) }
    #   end
    #
    # It builds app/assets/tailwind/application.css as bin/rails tailwindcss:build does, or reads the
    # stylesheet at path:, and fails with one line per finding that names its fix and its allow key. The
    # kit's own layers are left out. config.lostcoords_ui.allow takes a finding's key ("motion:kind:selector")
    # with the reason it may stay, which bin/rails lostcoords_ui:check_motion reads too.
    module MotionAssertions
      def assert_lc_motion(root:, path: nil, allow: nil)
        Allow.removed_keyword!(allow)
        findings = MotionCheck.for_app(root:, path:, allow: Allow.for(:motion)).findings
        assert findings.empty?, "Motion that breaks the Motion guide (config.lostcoords_ui.allow takes each key, with the reason it may stay):\n#{findings.join("\n")}"
      end
    end
  end
end
