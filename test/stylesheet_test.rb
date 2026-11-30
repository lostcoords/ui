require "test_helper"
require "open3"
require "tailwindcss/ruby"

module Lostcoords::Ui
  class StylesheetTest < ActiveSupport::TestCase
    ENTRY = Lostcoords::Ui::Engine.root.join("app/assets/tailwind/lostcoords_ui/engine.css")

    test "the one entry builds on its own" do
      css = build(%(@import "tailwindcss";\n@import "#{ENTRY}";))

      assert_includes css, ".lc-copy-content"
      assert_includes css, ".lc-prose"
      assert_match(/html\[data-theme="?dark"?\]\s*\{\s*--lc-gray-1/, css)
    end

    test "kit layers sit inside components, under a host's component rules and every utility" do
      host = %(@layer components { .host-rule { color: red; } })
      [
        %(@import "tailwindcss";\n@import "#{ENTRY}";\n#{host}),
        %(@layer theme, base, components, utilities;\n@import "tailwindcss/theme.css" layer(theme);\n@import "tailwindcss/preflight.css" layer(base);\n@import "tailwindcss/utilities.css" layer(utilities);\n@import "#{ENTRY}";\n#{host})
      ].each do |input|
        css = build(input)
        order = css.scan(/@layer ([\w., -]+);/).flat_map { |(names)| names.split(/,\s*/) }.uniq
        assert_equal %w[theme base components utilities], order.grep(/\A(?:theme|base|components|utilities)\z/), order.inspect
        assert_operator order.index("components.lc"), :<, order.index("components.lc-context"), order.inspect

        kit = css.index("@layer components.lc") || css.index(/@layer components\s*\{\s*@layer lc\b/)
        assert kit, "The kit's layer is missing"
        assert_operator kit, :<, css.index(".host-rule"), "A host component rule must come after the kit's"
      end
    end

    test "a host build reaches the gem's stylesheet through the engines entry" do
      Tailwindcss::Engines.bundle
      generated = Rails.root.join("app/assets/builds/tailwind/lostcoords_ui.css").read
      target = generated[/@import "([^"]+)"/, 1]

      assert Pathname(target).absolute?, generated
      assert_equal ENTRY.to_s, target

      css = build(Rails.root.join("app/assets/tailwind/application.css").read, directory: Rails.root.join("app/assets/tailwind"))
      assert_includes css, ".duration-\\(--lc-motion-control\\)"
      assert_includes css, ".lc-copy-content"
    end

    private
      def build(input, directory: nil)
        Dir.mktmpdir do |dir|
          path = File.join(directory || dir, "stylesheet-test-#{SecureRandom.hex(4)}.css")
          File.write(path, input)
          _, error, status = Open3.capture3(Tailwindcss::Ruby.executable, "-i", path, "-o", "#{dir}/out.css")
          assert status.success?, error
          File.read("#{dir}/out.css")
        ensure
          File.delete(path) if directory && path && File.exist?(path)
        end
      end
  end
end
