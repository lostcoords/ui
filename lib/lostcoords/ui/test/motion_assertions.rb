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
    # kit's own layers are left out. allow: maps a finding's key ("kind:selector") to the reason it may
    # stay; it defaults to config.lostcoords_ui.motion_allow, which bin/rails lostcoords_ui:check_motion
    # reads too.
    module MotionAssertions
      def assert_lc_motion(root:, path: nil, allow: Engine.config.lostcoords_ui.motion_allow)
        findings = MotionCheck.for_app(root:, path:, allow:).findings
        assert findings.empty?, "Motion that breaks the Motion guide (allow: takes each key with the reason it may stay):\n#{findings.join("\n")}"
      end
    end
  end
end
