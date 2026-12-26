require "test_helper"
require "open3"
require "tailwindcss/ruby"
require "lostcoords/ui/stylesheet_check"

module Lostcoords::Ui
  class StylesheetTest < ActiveSupport::TestCase
    ENTRY = Lostcoords::Ui::Engine.root.join("app/assets/tailwind/lostcoords_ui/engine.css")

    test "the default entry builds on its own" do
      css = build(%(@import "tailwindcss";\n@import "#{ENTRY}";))

      assert_includes css, ".lc-button--secondary"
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
      lock = DummyLock.exclusive
      Tailwindcss::Engines.bundle
      Stylesheets.write(Rails.root, :all)
      generated = Rails.root.join("app/assets/builds/tailwind/lostcoords_ui.css").read
      target = generated[/@import "([^"]+)"/, 1]

      assert Pathname(target).absolute?, generated
      assert_equal ENTRY.to_s, target

      entry = Rails.root.join("app/assets/tailwind/application.css")
      # Keep the build input outside the app while other suites scan its source.
      input = entry.read.gsub(/(@(?:import|source) ")(\.\.?\/[^"]+)"/) do
        directive, path = Regexp.last_match.captures
        %(#{directive}#{entry.dirname.join(path).cleanpath}")
      end
      css = build(input)
      assert_includes css, ".lc-button--secondary"
      assert_includes css, ".lc-glass--menu"
    ensure
      lock&.close
    end

    # Chromium files a rule under the id, class, attribute or element of the compound it styles, and
    # tries it only on elements that have one; a :has() on the root is checked across the page; a rule
    # under a :has() or an [aria-busy] that ends in * restyles everything inside it. StylesheetCheck
    # reads the stylesheet a host ships, minified, after Lightning CSS has flattened the nesting.
    UNKEYED_ALLOWED = {
      "[data-slot=dialog-body]>*" => "the dialog's body keeps every child of the host's at its height",
      ".lc-columns>*" => "the columns are the host's own blocks",
      ".lc-columns>:not(:last-child)" => "the columns are the host's own blocks",
      ".lc-dock>*" => "the dock takes the pointer back for whatever the host puts in it",
      ".lc-menu>*" => "a menu's children, the host's own forms and parts too, span its grid",
      "[data-lc-list-motion] [data-lc-motion=added]>:where(html:not([data-motion=none],[data-motion=reduced]) *)" => "an added row's content, whatever the host puts in it, rises as the row opens",
      "[data-lc-list-motion] [data-lc-leaving]>:where(html:not([data-motion=none],[data-motion=reduced]) *)" => "a closing row's content, whatever the host puts in it, lets go before the row closes"
    }.freeze

    test "every kit selector gives Chromium a class, id, attribute or element to file it under" do
      assert_equal [], kit_findings(:unkeyed), "Give each one a key Chromium files it under; see UNKEYED_ALLOWED"
    end

    test "no :has() on the root searches the whole page" do
      assert_equal [], kit_findings(:root_has)
    end

    test "no kit rule styles a bare element or attribute after a :has() on another element" do
      assert_equal [], kit_findings(:has_target)
    end

    test "no kit rule styles every element under a :has() or an [aria-busy]" do
      assert_equal [], kit_findings(:universal_has, :busy_ancestor)
    end

    test "every selector UNKEYED_ALLOWED keeps is still in the stylesheet and still needs it" do
      assert_equal [], kit_findings(:stale_allow)
    end

    test "a spacing token never takes a name an app's width token has: max-w-page stays the container" do
      # max-w-*, w-* and size-* read --spacing-* before --container-*, so a --spacing-page (0.25.0's
      # first name for the marketing step) turned every app's max-w-page into 64px to 96px.
      css = build(%(@import "tailwindcss";\n@import "#{ENTRY}";\n@source inline("max-w-page max-w-region");), minify: true)

      assert_includes css, ".max-w-page{max-width:var(--container-page)}"
    end

    KIT_ONLY = %(@import "tailwindcss/theme.css" layer(theme);\n@import "#{ENTRY}";)

    private
      def kit_findings(*kinds)
        StylesheetCheck.new(build(KIT_ONLY, minify: true), allow: UNKEYED_ALLOWED).findings.select { |finding| kinds.include?(finding.kind) }.map(&:to_s)
      end

      def build(input, minify: false)
        Dir.mktmpdir do |dir|
          path = File.join(dir, "input.css")
          File.write(path, input)
          _, error, status = Open3.capture3(Tailwindcss::Ruby.executable, "-i", path, "-o", "#{dir}/out.css", *("--minify" if minify))
          assert status.success?, error
          File.read("#{dir}/out.css")
        end
      end
  end
end
