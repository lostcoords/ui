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
    # kit's own layers are left out. allow: maps a finding's key ("motion:kind:selector") to the reason it
    # may stay in config.lostcoords_ui.allow, which bin/rails lostcoords_ui:check_motion reads too;
    # allow: is the older way, deprecated.
    module MotionAssertions
      def assert_lc_motion(root:, path: nil, allow: nil)
        findings = MotionCheck.for_app(root:, path:, allow: Allow.for(:motion, legacy: allow)).findings
        assert findings.empty?, "Motion that breaks the Motion guide (config.lostcoords_ui.allow takes each key, with the reason it may stay):\n#{findings.join("\n")}"
      end
    end
  end
end
