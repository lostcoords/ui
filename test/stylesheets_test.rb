require "test_helper"
require "open3"
require "rake"
require "tailwindcss/ruby"
require "lostcoords/ui/stylesheets"

module Lostcoords::Ui
  class StylesheetsTest < ActiveSupport::TestCase
    test "the stylesheets a component needs: its own and those of what it renders, in engine.css's order" do
      files = Stylesheets.files(%i[lc_dialog])

      assert_equal Stylesheets.core, files & Stylesheets.core
      assert_includes files, "components/dialog"
      assert_includes files, "components/sheet", "lc_dialog is a sheet below the sm breakpoint"
      assert_includes files, "components/icon-button", "its close button"
      assert_not_includes files, "components/carousel"
      assert_equal Stylesheets.all & files, files
      assert_equal "context", files.last, "the context rules come last, as in engine.css"
      assert_equal Stylesheets.all, Stylesheets.files(:all)
      assert_raises(ArgumentError) { Stylesheets.files(%i[lc_dialogue]) }
    end

    test "an app's source asks for the helpers it calls, the form builder's controls and the lc-* classes it writes" do
      files = Stylesheets.used(<<~ERB)
        <%= lc_form_with model: @project do |form| %>
          <%= form.emoji_picker :emoji, label: "Emoji" %>
        <% end %>
        <%= link_to "Home", root_path, class: "lc-badge" %>
      ERB

      assert_includes files, "components/emoji-picker"
      assert_includes files, "components/badge"
      assert_not_includes files, "components/carousel"
      assert_equal({ "components/emoji-picker" => [ :lc_emoji_picker ] }, Stylesheets.helpers_for(%w[components/emoji-picker]))
    end

    test "feedback classes require the link utilities alone" do
      %w[quiet standard elevated].each do |treatment|
        assert_equal [ "components/link" ], Stylesheets.used(%(<a class="lc-feedback-#{treatment}">Open</a>))
      end
    end

    # The examples are the kit's widest use: every class and slot each renders must be styled by a
    # stylesheet that what its source calls brings in.
    test "every docs example is styled by the stylesheets its source asks for" do
      gaps = Showcase.sections.flat_map(&:examples).filter_map do |example|
        html = HomeController.render(inline: example.source.gsub("EXAMPLE_ID", example.specimen.to_s))
        missing = Stylesheets.rendered(html) - Stylesheets.used(example.source)
        "#{example.specimen}: #{missing.join(', ')}" if missing.any?
      end

      assert_empty gaps
    end

    test "the entry a host imports builds the core and the chosen components" do
      Dir.mktmpdir do |root|
        entry = Stylesheets.write(root, %i[lc_button])
        css = build(%(@import "tailwindcss";\n@import "#{entry}";))

        assert_includes css, ".lc-button--secondary"
        assert_match(/html\[data-theme="?dark"?\]\s*\{\s*--lc-gray-1/, css)
        assert_not_includes css, ".lc-carousel"
        assert_not_includes css, ".lc-dialog"
        assert_operator css.bytesize, :<, build(%(@import "tailwindcss";\n@import "#{Stylesheets::ENGINE}";)).bytesize / 2

        all = Stylesheets.write(root, :all).read.scan(/@import "([^"]+)"/).flatten
        assert_equal Stylesheets::ENGINE.read.scan(/@import "([^"]+)"/).flatten.map { File.expand_path(it, Stylesheets::ENGINE.dirname) }, all
      end
    end

    test "a host can choose the controls entry and opt into document typography with any selection" do
      Dir.mktmpdir do |root|
        selection = Stylesheets.write(root, %i[lc_button])
        controls = selection.dirname.join("lostcoords_ui_controls.css")
        document = selection.dirname.join("lostcoords_ui_document.css")
        css = build(%(@import "tailwindcss" source(none);\n@import "#{controls}";))

        %w[lc-button--secondary lc-input lc-combobox lc-checkbox lc-toggle].each { |name| assert_includes css, ".#{name}" }
        assert_not_includes css, ".lc-carousel"
        assert_match(/^\s*\.lc-toast-region\s*\{/, css)
        assert_not_includes css, ".lc-prose"
        assert_no_match(/^\s*code:not\(/, css)

        css = build(%(@import "tailwindcss" source(none);\n@import "#{selection}";\n@import "#{document}";))
        assert_match(/^\s*code:not\(:where\(pre code\)\)/, css)
        assert_not_includes css, ".lc-combobox-field"
      end
    end

    test "a nav list alone includes the dock offsets and responsive room for the last control" do
      Dir.mktmpdir do |root|
        entry = Stylesheets.write(root, %i[lc_nav_list])
        css = build(%(@import "tailwindcss";\n@import "#{entry}";))

        assert_match(/--lc-dock-bottom: [^;]*env\(safe-area-inset-bottom\)/, css)
        assert_match(/--lc-dock-edge: [^;]*env\(safe-area-inset-left\)/, css)
        assert_includes css, "--lc-dock-size:"
        assert_match(/:root\[data-lc-dock~="?lg"?\][^{]*\{\s*--lc-dock-room: var\(--_lc-dock-room\)/, css)
        assert_includes css, "scroll-padding-block-end: var(--lc-dock-room, 0)"
        assert_match(/body\s*\{\s*padding-block-end: var\(--lc-dock-room, 0\)/, css)
      end
    end

    test "tailwindcss:build writes the entry first, from the app's config" do
      Rails.application.load_tasks unless Rake::Task.task_defined?("lostcoords_ui:components")

      %w[tailwindcss:build tailwindcss:watch].each do |task|
        assert_includes Rake::Task[task].prerequisites, "lostcoords_ui:components"
      end
      assert_equal :all, Rails.application.config.lostcoords_ui.components
    end

    private
      def build(input)
        Dir.mktmpdir do |dir|
          File.write("#{dir}/in.css", input)
          _, error, status = Open3.capture3(Tailwindcss::Ruby.executable, "-i", "#{dir}/in.css", "-o", "#{dir}/out.css")
          assert status.success?, error
          File.read("#{dir}/out.css")
        end
      end
  end
end
