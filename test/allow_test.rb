require "test_helper"
require "lostcoords/ui/test/checks_assertions"

module Lostcoords::Ui
  # config.lostcoords_ui.allow: one list, one key form, a reason, a stale entry failing, for every check.
  class AllowTest < ActiveSupport::TestCase
    include Test::ChecksAssertions

    SHARE = { "app/javascript/helpers/receipt.js" => %(await navigator.share({ files: [file] })\n) }.freeze

    test "an acknowledged warning stops printing, and a stale acknowledgement fails" do
      in_app(SHARE) do |root|
        assert_output(nil, /warning: .*rebuilt: navigator.share.*\(allow: "views:app\/javascript\/helpers\/receipt.js:rebuilt:navigator.share"\)/) { assert_equal 1, assert_lc_views(root:).size }

        with_allow("views:app/javascript/helpers/receipt.js:rebuilt:navigator.share" => "shares a PNG it draws after the press") do
          assert_output(nil, "") { assert_empty assert_lc_views(root:) }
        end
        with_allow("views:app/javascript/helpers/receipt.js:rebuilt:navigator.clipboard.write" => "gone") do
          failure = assert_raises(Minitest::Assertion) { assert_lc_views(root:) }
          assert_match(/stale_allow.*"views:app\/javascript\/helpers\/receipt.js:rebuilt:navigator.clipboard.write" is allowed, but no finding needs it/, failure.message)
        end
      end
    end

    test "each check reads only its own entries, and a contract entry fails once no source uses the name" do
      files = { "app/views/a.html.erb" => %(<div class="lc-mine"></div>\n) }
      in_app(files) do |root|
        failure = assert_raises(Minitest::Assertion) { assert_lc_contract(root:) }
        assert_includes failure.message, %(app/views/a.html.erb:1: lc-mine (allow: "contract:lc-mine"))

        with_allow("contract:lc-mine" => "the app's own") do
          assert_lc_contract(root:)
          assert_empty assert_lc_views(root:)
        end
        with_allow("contract:lc-mine" => "the app's own", "contract:lc-gone" => "removed") do
          failure = assert_raises(Minitest::Assertion) { assert_lc_contract(root:) }
          assert_includes failure.message, %("contract:lc-gone" is allowed, but no source uses it any more)
        end
      end
    end

    test "an entry names its check, and has a reason" do
      assert_raises(ArgumentError) { Allow.validate!("app/views/a.html.erb:tabindex" => "why") }.then { assert_includes it.message, "views:" }
      assert_raises(ArgumentError) { Allow.validate!("views:app/views/a.html.erb:tabindex" => " ") }
      assert_nothing_raised { Allow.validate!("views:a:tabindex" => "why", /re/ => "why", "motion:linear:.a" => "why") }
    end

    test "the keyword and the two config settings still work, naming the key that replaces them" do
      in_app(SHARE) do |root|
        assert_deprecated(/assert_lc_views\(allow:\) is deprecated.*config\.lostcoords_ui\.allow.*"views:app\/javascript\/helpers\/receipt.js:rebuilt:navigator.share"/, Deprecation.deprecator) do
          assert_empty assert_lc_views(root:, allow: { "app/javascript/helpers/receipt.js:rebuilt:navigator.share" => "a PNG" })
        end
      end
      config = Engine.config.lostcoords_ui
      config.motion_allow = { "linear:.bar" => "a progress bar" }
      assert_deprecated(/config\.lostcoords_ui\.motion_allow is deprecated.*"motion:linear:\.bar"/, Deprecation.deprecator) do
        assert_equal({ "linear:.bar" => "a progress bar" }, Allow.for(:motion))
      end
    ensure
      config&.delete(:motion_allow)
    end

    test "assert_lc_checks runs the contract first, and the rest after it" do
      in_app("app/views/a.html.erb" => %(<div class="lc-mine"></div>\n)) do |root|
        assert_includes assert_raises(Minitest::Assertion) { assert_lc_checks(root:) }.message, "lc-mine"
      end
      files = { "app/views/a.html.erb" => %(<div class="lc-mine"></div>\n) }
      in_app(files) do |root|
        with_allow("contract:lc-mine" => "the app's own") do
          assert_raises(StylesheetCheck::Error) { assert_lc_checks(root:) }
        end
      end
    end

    private
      def in_app(files)
        Dir.mktmpdir do |root|
          files.each do |path, text|
            FileUtils.mkdir_p(File.dirname(File.join(root, path)))
            File.write(File.join(root, path), text)
          end
          yield root
        end
      end
  end
end
