# The code on the testing guide: the checks the gem ships for an app's own tests, the deprecation
# setting, a system-test helper that waits for the kit, and the Gemfile lines bin/host-check reads.
module DocsTesting
  MINOR = "#{Lostcoords::Ui::VERSION.split(".").first(2).join(".")}.0".freeze

  CONTRACT = <<~RUBY.strip.freeze
    # test/lib/ui_contract_test.rb
    require "test_helper"
    require "lostcoords/ui/test/contract_assertions"

    class UiContractTest < ActiveSupport::TestCase
      include Lostcoords::Ui::Test::ContractAssertions

      test "the app uses only what lostcoords-ui publishes" do
        assert_lc_contract(root: Rails.root, allow: %w[lc-own-thing])
      end
    end
  RUBY

  CHECK_TASK = <<~SH.strip.freeze
    bin/rails lostcoords_ui:check_stylesheet
    STYLESHEET=app/assets/builds/tailwind.css bin/rails lostcoords_ui:check_stylesheet
  SH

  DEPRECATIONS = <<~RUBY.strip.freeze
    # config/environments/test.rb: every deprecation raises, Rails' own and the kit's.
    config.active_support.deprecation = :raise

    # Or the kit's alone:
    config.after_initialize { Rails.application.deprecators[:lostcoords_ui].behavior = :raise }
  RUBY

  SYSTEM_HELPER = <<~RUBY.strip.freeze
    # test/application_system_test_case.rb
    class ApplicationSystemTestCase < ActionDispatch::SystemTestCase
      driven_by :selenium, using: :headless_chrome

      # Waits until every kit behaviour the page's markup has asked for has started.
      def wait_for_lc_ui
        page.evaluate_async_script(<<~JS)
          const done = arguments[arguments.length - 1]
          import("lostcoords/ui").then((ui) => ui.started()).then(() => done())
        JS
      end
    end
  RUBY

  SYSTEM_TEST = <<~RUBY.strip.freeze
    test "a change asks before leaving" do
      visit edit_post_path(posts(:draft))
      wait_for_lc_ui

      fill_in "Title", with: "A new title"
      assert_selector "form[data-lc-dirty]"

      click_on "Posts"
      within("dialog[open]") { click_on "Cancel" }
      assert_no_selector "dialog[open]"
      assert_field "Title", with: "A new title"
    end
  RUBY

  WAITS = <<~RUBY.strip.freeze
    assert_no_selector "html[aria-busy]"                 # Turbo's visit has rendered
    assert_no_selector "form[data-lc-pending]"           # the form's request has answered
    assert_no_selector "form[data-lc-validating]"        # live validation has answered
    assert_selector "turbo-frame#activity[complete]"     # a lazy frame has loaded
    assert_selector "[data-slot=toast]", text: "Saved"   # a toast has arrived
  RUBY

  HOST_GEMFILE = <<~RUBY.strip.freeze
    # The app's Gemfile: the kit from a checkout when Bundler's lostcoords_ui_path is set.
    if (ui_path = Bundler.settings[:lostcoords_ui_path]) && !Bundler.settings[:deployment]
      gem "lostcoords-ui", "~> #{MINOR}", path: ui_path
      lockfile ".bundle/Gemfile.local.lock"
    else
      gem "lostcoords-ui", "~> #{MINOR}"
    end
  RUBY

  HOST_CHECK = <<~SH.strip.freeze
    bin/host-check                      # ../sagyocafe ../wariwari ../shirabe
    bin/host-check --dry-run            # print what it would run
    bin/host-check --browser shirabe    # with the app's system tests
    bin/host-check ~/apps/other         # a path is an app anywhere
  SH
end
