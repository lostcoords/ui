require "test_helper"
require "open3"
require "tailwindcss/ruby"

module Lostcoords::Ui
  class StylesheetTest < ActiveSupport::TestCase
    ENTRY = Lostcoords::Ui::Engine.root.join("app/assets/tailwind/lostcoords_ui/engine.css")

    test "the one entry builds on its own" do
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
      Tailwindcss::Engines.bundle
      generated = Rails.root.join("app/assets/builds/tailwind/lostcoords_ui.css").read
      target = generated[/@import "([^"]+)"/, 1]

      assert Pathname(target).absolute?, generated
      assert_equal ENTRY.to_s, target

      css = build(Rails.root.join("app/assets/tailwind/application.css").read, directory: Rails.root.join("app/assets/tailwind"))
      assert_includes css, ".lc-button--secondary"
      assert_includes css, ".lc-glass--thick"
    end

    # Chromium files a rule under the id, class, attribute or element of the compound it styles, and
    # tries it only on elements that have one. A rule with none there, such as an :is() list, *, or a
    # :first-child of anything, is tried on every element in every style recalc: 150 of them made up
    # a quarter of a whole-page restyle in an app. Write a plain selector list instead (nesting under a
    # list becomes :is() again), or move the shared class out of the :is(). This reads the stylesheet
    # a host ships, minified, after Lightning CSS has flattened the nesting.
    UNKEYED_ALLOWED = {
      "[data-slot=dialog-body]>*" => "the dialog's body keeps every child of the host's at its height",
      ".lc-columns>*" => "the columns are the host's own blocks",
      ".lc-columns>:not(:last-child)" => "the columns are the host's own blocks",
      ".lc-dock>*" => "the dock takes the pointer back for whatever the host puts in it",
      ".lc-menu>*" => "a menu's children, the host's own forms and parts too, span its grid"
    }.freeze

    test "every kit selector gives Chromium a class, id, attribute or element to file it under" do
      unkeyed = KitSelectors.new(build(KIT_ONLY, minify: true)).rules.filter_map do |selector, at_rules|
        # Rules in a media query that doesn't match are never collected: these modes are a choice.
        next if at_rules.any? { |rule| rule.match?(/forced-colors:\s*active|prefers-reduced-motion:\s*reduce|\A@layer properties/) }
        next if KitSelectors.keyed?(selector) || UNKEYED_ALLOWED.key?(selector)

        selector
      end

      assert_equal [], unkeyed, "Give each one a key Chromium files it under; see UNKEYED_ALLOWED"
    end

    # A :has() on the root is checked again, across the whole page, whenever anything it names (or
    # names in any other :has() on the page) changes or enters anywhere. Set a state attribute on the
    # root from the component's controller instead, or keep the argument to a fixed depth (> body > …).
    test "no :has() on the root searches the whole page" do
      wide = KitSelectors.new(build(KIT_ONLY, minify: true)).rules.map(&:first).select do |selector|
        KitSelectors.root_has_arguments(selector).any? { |argument| !argument.start_with?(">") || argument.match?(/[^>+~(,]\s[^>+~)]/) }
      end

      assert_equal [], wide.uniq
    end

    KIT_ONLY = %(@import "tailwindcss/theme.css" layer(theme);\n@import "#{ENTRY}";)

    # The selectors in a flat (minified) stylesheet, each with the at-rules around it.
    class KitSelectors
      BUCKETED_PSEUDOS = %w[:root :host :focus :focus-visible :link :visited :any-link ::placeholder ::file-selector-button ::slotted ::part ::cue].freeze

      def initialize(css) = @css = css.gsub(%r{/\*.*?\*/}m, "")

      def rules
        rules = []
        stack = []
        prelude = +""
        quote = nil
        @css.each_char do |char|
          if quote
            quote = nil if char == quote
            prelude << char
            next
          end
          case char
          when '"', "'" then quote = char
                             prelude << char
          when "{"
            stack.push(prelude.strip)
            if !prelude.strip.start_with?("@") && stack[0..-2].none? { |rule| rule.start_with?("@keyframes") }
              self.class.split(prelude.strip).each { |selector| rules << [ selector, stack[0..-2] ] }
            end
            prelude = +""
          when "}" then stack.pop
                        prelude = +""
          when ";" then prelude = +""
          else prelude << char
          end
        end
        rules
      end

      # Top-level pieces of text, split at commas (or at combinators when by: is :combinator).
      def self.split(text, by: :comma)
        parts = [ +"" ]
        depth = 0
        text.each_char do |char|
          depth += 1 if "([".include?(char)
          depth -= 1 if ")]".include?(char)
          if depth.zero? && (by == :comma ? char == "," : " >+~".include?(char))
            parts << +""
          else
            parts.last << char
          end
        end
        parts.map(&:strip).reject(&:empty?)
      end

      def self.keyed?(selector)
        compound = split(selector, by: :combinator).last.to_s
        top = compound.gsub(/\((?:[^()]|\([^()]*\))*\)/, "()")
        return true if top.match?(/(?:\A|[^:\w-])[.#\[]|\A[a-z]/i) && !top.start_with?("*")
        return true if BUCKETED_PSEUDOS.any? { |pseudo| top.match?(/#{Regexp.escape(pseudo)}(?![\w-])/) }

        # A one-argument :is() or :where() is filed under its argument's key.
        compound.scan(/:(?:is|where)\(((?:[^()]|\([^()]*\))*)\)/).flatten.any? { |argument| split(argument).one? && keyed?(argument) }
      end

      # The arguments of each :has() whose compound is the root.
      def self.root_has_arguments(selector)
        selector.scan(/(?:\A|[\s>+~])((?::root|html|body)[^\s>+~]*?):has\(((?:[^()]|\([^()]*\))*)\)/).flat_map { |_, arguments| split(arguments) }
      end
    end

    private
      def build(input, directory: nil, minify: false)
        Dir.mktmpdir do |dir|
          path = File.join(directory || dir, "stylesheet-test-#{SecureRandom.hex(4)}.css")
          File.write(path, input)
          _, error, status = Open3.capture3(Tailwindcss::Ruby.executable, "-i", path, "-o", "#{dir}/out.css", *("--minify" if minify))
          assert status.success?, error
          File.read("#{dir}/out.css")
        ensure
          File.delete(path) if directory && path && File.exist?(path)
        end
      end
  end
end
