# The code on the testing guide: the checks the gem ships for an app's own tests, the deprecation
# setting, a system-test helper that waits for the kit, and the Gemfile lines bin/host-check reads.
require "lostcoords/ui/view_check"

module DocsTesting
  MINOR = "#{Lostcoords::Ui::VERSION.split(".").first(2).join(".")}.0".freeze
  # The release after this one, which a deprecation warned of now would name.
  NEXT_MINOR = Lostcoords::Ui::VERSION.split(".").first(2).then { |major, minor| "#{major}.#{minor.to_i + 1}.0" }.freeze

  VIEWS = <<~RUBY.strip.freeze
    # test/lib/ui_views_test.rb
    require "test_helper"
    require "lostcoords/ui/test/view_assertions"

    class UiViewsTest < ActiveSupport::TestCase
      include Lostcoords::Ui::Test::ViewAssertions

      test "the app uses the kit as it asks" do
        assert_lc_views(root: Rails.root, own: %w[lc-own-thing], allow: {
          "app/views/maps/_pin.html.erb:restyle" => "the pin sits on a map tile the kit doesn't draw"
        })
      end
    end
  RUBY

  COMPONENTS = <<~RUBY.strip.freeze
    # test/lib/ui_stylesheet_test.rb, with Lostcoords::Ui::Test::StylesheetAssertions included
    test("the stylesheet holds every component the app renders") { assert_lc_components(root: Rails.root) }
  RUBY

  STRICT = <<~TEXT.strip.freeze
    lc_badge has no variant: option; did you mean tone: :primary?
    loading: was removed in 0.24.0; use busy:
    Invalid size: :xl for lc_button. Expected one of: :sm, :md, :lg
  TEXT

  CHECKS = <<~RUBY.strip.freeze
    # test/lib/ui_checks_test.rb: contract, views, stylesheet, components, motion and agents
    require "test_helper"
    require "lostcoords/ui/test/checks_assertions"

    class UiChecksTest < ActiveSupport::TestCase
      include Lostcoords::Ui::Test::ChecksAssertions

      test("the app keeps to the kit") { assert_lc_checks(root: Rails.root) }
    end
  RUBY

  ALLOW = <<~RUBY.strip.freeze
    # config/application.rb: what the checks accept, each key as the finding prints it
    # (its "allow:" hint), with the reason it stays.
    config.lostcoords_ui.allow = {
      "contract:lc-own-thing" => "a class of the app's own that shares the prefix",
      "views:app/views/x.html.erb:kit_class" => "why it may stay",
      "views:app/javascript/share.js:rebuilt:navigator.share" => "shares a PNG it draws after the press",
      "stylesheet:::selection" => "the selection colour has to name every element",
      "motion:linear:.progress-bar" => "it fills at a constant rate"
    }
  RUBY

  CONTRACT = <<~RUBY.strip.freeze
    # test/lib/ui_contract_test.rb
    require "test_helper"
    require "lostcoords/ui/test/contract_assertions"

    class UiContractTest < ActiveSupport::TestCase
      include Lostcoords::Ui::Test::ContractAssertions

      test "the app uses only what lostcoords-ui publishes" do
        assert_lc_contract(root: Rails.root)
      end
    end
  RUBY

  AGENTS = <<~RUBY.strip.freeze
    # test/lib/ui_agents_test.rb
    require "test_helper"
    require "lostcoords/ui/test/agents_assertions"

    class UiAgentsTest < ActiveSupport::TestCase
      include Lostcoords::Ui::Test::AgentsAssertions

      test("AGENTS.md has the kit's block for this version") { assert_lc_agents(root: Rails.root) }
    end
  RUBY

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
