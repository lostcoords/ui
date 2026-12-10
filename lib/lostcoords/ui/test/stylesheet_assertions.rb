require "lostcoords/ui/stylesheet_check"

module Lostcoords::Ui
  module Test
    # For an app's own test: no rule in the app's stylesheet makes Chromium restyle the page.
    #
    #   class UiStylesheetTest < ActiveSupport::TestCase
    #     include Lostcoords::Ui::Test::StylesheetAssertions
    #     test("every rule gives Chromium a key") { assert_lc_stylesheet(root: Rails.root) }
    #   end
    #
    # It builds app/assets/tailwind/application.css as bin/rails tailwindcss:build does, or reads the
    # stylesheet at path:, and fails with one line per rule that names its fix. The kit's own layers
    # and Tailwind's preflight are left out. allow: maps a selector, as it reads in the built
    # stylesheet, to the reason it may stay; it defaults to config.lostcoords_ui.stylesheet_allow,
    # which bin/rails lostcoords_ui:check_stylesheet reads too.
    module StylesheetAssertions
      def assert_lc_stylesheet(root:, path: nil, allow: Rails.application.config.lostcoords_ui.stylesheet_allow)
        findings = StylesheetCheck.for_app(root:, path:, allow:).findings
        assert findings.empty?, "Rules that make Chromium restyle the page (allow: takes a selector with the reason it may stay):\n#{findings.join("\n")}"
      end
    end
  end
end
