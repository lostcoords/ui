require "lostcoords/ui/stylesheet_check"
require "lostcoords/ui/stylesheets"

module Lostcoords::Ui
  module Test
    # For an app's own test: no rule in the app's stylesheet makes Chromium restyle the page, and the
    # stylesheet holds every component the app renders.
    #
    #   class UiStylesheetTest < ActiveSupport::TestCase
    #     include Lostcoords::Ui::Test::StylesheetAssertions
    #     test("every rule gives Chromium a key") { assert_lc_stylesheet(root: Rails.root) }
    #   end
    #
    # It builds app/assets/tailwind/application.css as bin/rails tailwindcss:build does, or reads the
    # stylesheet at path:, and fails with one line per rule that names its fix. The kit's own layers
    # and Tailwind's preflight are left out. config.lostcoords_ui.allow takes "stylesheet:" and a selector,
    # as it reads in the built stylesheet, with the reason it may stay; allow: is the older way, deprecated,
    # which bin/rails lostcoords_ui:check_stylesheet reads too. It needs no Rails app: in a plain
    # Ruby test, allow: defaults to none and the build writes nothing into the app.
    module StylesheetAssertions
      def assert_lc_stylesheet(root:, path: nil, allow: nil)
        findings = StylesheetCheck.for_app(root:, path:, allow: Allow.for(:stylesheet, legacy: allow)).findings
        assert findings.empty?, "Rules that make Chromium restyle the page (config.lostcoords_ui.allow takes each key, with the reason it may stay):\n#{findings.map { |finding| "#{finding}#{%( (allow: #{finding.key.inspect})) unless finding.kind == :stale_allow}" }.join("\n")}"
      end

      # For an app that imports only its components' stylesheets: every stylesheet its source asks
      # for (a helper it calls, a form builder control, an lc-* class it writes) is among those of
      # config.lostcoords_ui.components. It fails with each one left out and the helper that brings
      # it in, and passes for :all.
      #
      #   test("the stylesheet holds every component the app renders") { assert_lc_components(root: Rails.root) }
      def assert_lc_components(root:, components: Engine.config.lostcoords_ui.components)
        missing = Stylesheets.missing(root, components)
        lines = missing.map { |file, helpers| "#{file}.css: add #{helpers.map(&:inspect).join(' or ').presence || 'nothing: no helper brings it in'}" }
        assert missing.empty?, "config.lostcoords_ui.components leaves out stylesheets the app's source asks for:\n#{lines.join("\n")}\n" \
          "bin/rails lostcoords_ui:used_components lists every helper it calls."
      end
    end
  end
end
