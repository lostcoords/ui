require "test_helper"
require "open3"
require "lostcoords/ui/test/stylesheet_assertions"

module Lostcoords::Ui
  # What a host app runs: assert_lc_stylesheet in its tests and the rake task, on the docs app.
  class StylesheetAssertionsTest < ActiveSupport::TestCase
    include Test::StylesheetAssertions

    # A stylesheet as bin/rails tailwindcss:build writes it, not minified, with a kit rule the kit's
    # own test holds and two of the host's that restyle the page.
    BUILT = <<~CSS.freeze
      @layer components {
        @layer lc {
          .lc-menu > * { grid-column: 1 / -1; }
        }
        .host-list > * { margin: 0; }
      }
      @layer utilities {
        .group-has-\\[\\:checked\\]\\:block:is(:where(.group):has(:checked) *) { display: block; }
      }
    CSS

    test "the components an app names hold every stylesheet its source asks for" do
      assert_lc_components(root: Rails.root)
      assert_lc_components(root: Rails.root, components: Stylesheets.used_helpers(Rails.root))

      failure = assert_raises(Minitest::Assertion) { assert_lc_components(root: Rails.root, components: %i[lc_button]) }
      assert_match(/^components\/carousel\.css: add :lc_carousel$/, failure.message)
      assert_no_match(/^components\/button\.css/, failure.message)
    end

    test "the docs app's stylesheet gives every rule a key" do
      assert_lc_stylesheet(root: Rails.root)
    end

    test "a host's rule that restyles the page fails, naming its fix, and an allowed one passes" do
      with_built_stylesheet do |path|
        failure = assert_raises(Minitest::Assertion) { assert_lc_stylesheet(root: Rails.root, path:) }
        lines = failure.message.lines.drop(1).map(&:chomp)

        assert_equal 2, lines.size, failure.message
        assert_match(/\A`\.host-list>\*` names no class.*; put a class or attribute on the element it styles\z/, lines[0])
        assert_match(/\A`\.group-has-.*` styles every element under or beside a :has\(\).*@custom-variant/, lines[1])

        assert_lc_stylesheet(root: Rails.root, path:, allow: { ".host-list > *" => "the list's children are the host's own", ".group-has-\\[\\:checked\\]\\:block:is(:where(.group):has(:checked) *)" => "a test" })
      end
    end

    test "bin/rails lostcoords_ui:check_stylesheet prints each finding and exits non-zero" do
      output, status = check_stylesheet
      assert status.success?, output
      assert_includes output, "Every rule gives Chromium a key"

      with_built_stylesheet do |path|
        output, status = check_stylesheet("STYLESHEET" => path)
        assert_not status.success?
        assert_match(/^`\.host-list>\*` names no class/, output)
        assert_match(/^`\.group-has-.*` styles every element/, output)
        assert_no_match(/lc-menu/, output)
      end
    end

    private
      def with_built_stylesheet
        Dir.mktmpdir do |dir|
          File.write("#{dir}/tailwind.css", BUILT)
          yield "#{dir}/tailwind.css"
        end
      end

      def check_stylesheet(env = {})
        output, status = Open3.capture2e(env, "bin/rails", "lostcoords_ui:check_stylesheet", chdir: Engine.root)
        [ output, status ]
      end
  end
end
