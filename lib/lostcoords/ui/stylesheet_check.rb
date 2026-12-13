require "open3"
require "tmpdir"
require "lostcoords/ui"
require "lostcoords/ui/stylesheets"

module Lostcoords::Ui
  # Reads a built stylesheet, minified or not, after Lightning CSS has flattened the nesting, and
  # finds the rules that make Chromium restyle far more than they style:
  #
  # - unkeyed: Chromium files a rule under the id, class, attribute or element of the compound it
  #   styles, and tries it only on elements that have one. A rule with none there, such as an :is()
  #   list, *, or Tailwind's space-y-* (> :not(:last-child)), is tried on every element in every
  #   restyle: 150 of them made up a quarter of a whole-page restyle in an app.
  # - root_has: a :has() on html, :root or body is checked again across the page whenever an element
  #   it names (or any other :has() on the page names) changes anywhere, unless its argument keeps
  #   to a fixed depth (> body > …).
  # - universal_has: every element under or beside a :has(), as Tailwind's group-has-* and
  #   peer-has-* write it (:is(:where(.group):has(…) *)), is restyled after any change to the DOM.
  # - has_target: a bare element or attribute after a :has() that is not on the element it styles
  #   (`.card:has(.link) a`, `.field:has(.chip) > [data-slot=input]`). Chromium has to find every such
  #   element under the :has() subject's ancestors whenever anything in them changes, so a table in
  #   a card restyled all its rows for each one selected.
  # - busy_ancestor: every element inside an [aria-busy], as group-aria-busy-* writes it, is
  #   restyled whenever Turbo marks <html> busy, twice a visit.
  #
  # Rules Chromium only collects when the visitor asks for the mode (forced colours, reduced motion)
  # and Tailwind's @property stand-ins in @layer properties are skipped.
  #
  # An allowed selector that no finding needs any more is a finding itself (stale_allow), so an
  # allowlist can only shrink: a rule the app deleted or fixed takes its entry with it.
  #
  #   StylesheetCheck.new(css, allow: { "::selection" => "why it has to name every element" }).findings
  #
  # An app checks its own stylesheet with assert_lc_stylesheet (lostcoords/ui/test/stylesheet_assertions)
  # or bin/rails lostcoords_ui:check_stylesheet, both through StylesheetCheck.for_app.
  class StylesheetCheck
    class Error < StandardError; end

    # What each finding costs.
    COSTS = {
      unkeyed: "names no class, id, attribute or element in the part it styles, so Chromium tries it on every element in every restyle",
      root_has: "is a :has() on the root, checked again across the page whenever what it names changes anywhere",
      universal_has: "styles every element under or beside a :has() (Tailwind's group-has-* or peer-has-*), so Chromium restyles the whole page after any change to the DOM",
      has_target: "styles a bare element or attribute after a :has() on another element, so Chromium restyles everything under that element's ancestors whenever anything in them changes",
      busy_ancestor: "styles every element inside an element with aria-busy (Tailwind's group-aria-busy-*), and Turbo marks <html> busy twice a visit, so every visit restyles the whole page",
      stale_allow: "is allowed, but no rule in the stylesheet needs it any more"
    }.freeze

    Finding = Data.define(:kind, :selector, :at_rules) do
      def message
        where = at_rules.reject { |rule| rule.match?(/\A@layer (?:theme|base|components|utilities)\z/) }.join(" ")
        "`#{selector}`#{" in #{where}" unless where.empty?} #{COSTS.fetch(kind)}; #{fix}"
      end

      # The key that accepts it in config.lostcoords_ui.allow.
      def key = "stylesheet:#{selector}"

      alias_method :to_s, :message

      def fix
        case kind
        when :root_has then "set an attribute on <html> from the script that changes the state, or keep the argument to a fixed depth (> body > …)"
        when :universal_has then "name the state as a variant of the element it styles: @custom-variant name (.ancestor:has(state) &)"
        when :has_target then "set the :has() element's own variables and read them where the element is styled, or key the target by a class a helper renders"
        when :busy_ancestor then "use in-aria-busy:, which styles the element itself"
        when :stale_allow then "delete it from the allowlist"
        else
          if selector.include?(">:not(:last-child)") then "use gap, or a border on each item, instead of space-* and divide-*"
          elsif selector.start_with?("::view-transition") then "write :root#{selector}"
          elsif selector.match?(/:(?:is|where)\(/) then "write a plain selector list, or one :where() per element, instead of :is() or :where() with several arguments"
          else "put a class or attribute on the element it styles"
          end
        end
      end
    end

    # Chromium never collects a rule inside these unless the visitor asks for the mode.
    NEVER_COLLECTED = [ /forced-colors:\s*active/, /prefers-reduced-motion:\s*reduce/, /\A@layer properties\z/ ].freeze

    # The kit's own layers, which its own test holds (test/stylesheet_test.rb).
    KIT_LAYER = /\Acomponents\.lc(?:-context)?(?:\.|\z)/

    # Pseudo-classes and elements Chromium files a rule under, as it does a class.
    # Balanced parentheses, nested to any depth.
    PARENS = /(?<parens>\((?:[^()]|\g<parens>)*\))/

    APP_ENTRY = "app/assets/tailwind/application.css"
    # An at-rule of a Tailwind entry whose quoted paths are relative to the entry's folder.
    DIRECTIVE = /^\s*@(?:import|source|plugin|reference|config)\b[^;{]*/
    # The files tailwindcss-rails and the kit write before a build: the kit's engine entry and the
    # stylesheet of config.lostcoords_ui.components.
    GENERATED = %r{/builds/tailwind/(lostcoords_ui(?:_components)?)\.css\z}

    BUCKETED_PSEUDOS = %w[:root :host :focus :focus-visible :link :visited :any-link ::placeholder ::file-selector-button ::slotted ::part ::cue].freeze

    class << self
      # The findings in an app's stylesheet, less the kit's layers and Tailwind's preflight, which
      # resets every box on purpose. With no path it builds app/assets/tailwind/application.css as
      # bin/rails tailwindcss:build does. In a booted Rails app, tailwindcss-rails and the kit first
      # write the files that import the kit's stylesheets, as that build does. Without one, as in a
      # plain Ruby bin/house-rules, nothing is written into the app: a copy of the entry is built,
      # with its relative paths made absolute and its imports of those files naming the kit's.
      # A path names a stylesheet that build wrote, minified or not. allow: and components: default
      # to config.lostcoords_ui's, which are the kit's defaults where no app is booted.
      def for_app(root:, path: nil, allow: Allow.for(:stylesheet), components: Engine.config.lostcoords_ui.components)
        new(css_for(root:, path:, components:), allow:, skip_kit: true, baseline: preflight)
      end

      # The app's built stylesheet: the one at path, or app/assets/tailwind/application.css as
      # bin/rails tailwindcss:build builds it (see for_app).
      def css_for(root:, path: nil, components: Engine.config.lostcoords_ui.components)
        if path
          build(path, chdir: root)
        elsif ::Rails.application
          Tailwindcss::Engines.bundle if defined?(Tailwindcss::Engines)
          Stylesheets.write(root, components)
          build(File.join(root, APP_ENTRY), chdir: root)
        else
          build_copy(root, components)
        end
      end

      # A selector as the built stylesheet writes it: no space around combinators, one space between
      # compounds.
      def normalize(text) = text.strip.gsub(/("[^"]*"|'[^']*')|\s*([>+~])(?!=)\s*|\s+/) { $1 || $2 || " " }

      # Whether the at-rules around a rule are the kit's own layers.
      def kit?(at_rules)
        layer = at_rules.filter_map { |rule| rule[/\A@layer\s+([\w.-]+)\z/, 1] }.join(".")
        layer.match?(KIT_LAYER)
      end

      # A stylesheet built by Tailwind's CLI, minified and flattened. A built stylesheet comes out
      # the same whether it went in minified or not.
      def build(entry, chdir: Dir.pwd)
        Dir.mktmpdir do |dir|
          _, error, status = Open3.capture3(tailwind, "-i", File.expand_path(entry), "-o", "#{dir}/out.css", "--minify", chdir: chdir.to_s)
          raise Error, "Tailwind could not build #{entry}:\n#{error}" unless status.success?

          File.read("#{dir}/out.css")
        end
      end

      def preflight
        @preflight ||= Dir.mktmpdir do |dir|
          File.write("#{dir}/preflight.css", %(@import "tailwindcss/preflight.css" layer(base);))
          build("#{dir}/preflight.css", chdir: dir)
        end
      end

      # Top-level pieces of a selector, split at commas, or at combinators with by: :combinator.
      def split(text, by: :comma)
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

      def keyed?(selector)
        compound = split(selector, by: :combinator).last.to_s
        top = compound.gsub(PARENS, "()")
        return true if top.match?(/(?:\A|[^:\w-])[.#\[]|\A[a-z]/i) && !top.start_with?("*")
        return true if BUCKETED_PSEUDOS.any? { |pseudo| top.match?(/#{Regexp.escape(pseudo)}(?![\w-])/) }

        # A one-argument :is() or :where() is filed under its argument's key.
        arguments(compound, /:(?:is|where)/).any? { |argument| split(argument).one? && keyed?(argument) }
      end

      # The arguments of each :has() whose compound is the root.
      def root_has_arguments(selector)
        arguments(selector, /(?:\A|[\s>+~])(?::root|html|body)[^\s>+~]*?:has/).flat_map { |argument| split(argument) }
      end

      # Whether a root :has() looks anywhere but at a fixed depth below the root.
      def wide_root_has?(selector)
        root_has_arguments(selector).any? { |argument| !argument.start_with?(">") || argument.match?(/[^>+~(,]\s[^>+~)]/) }
      end

      # :universal_has for `:has(…) *` or `:has(…) ~ *`, :has_target for `:has(…) a` or `:has(…) > [data-slot]`,
      # :busy_ancestor for `[aria-busy] *`, in the
      # selector or in an :is() or :where() inside it.
      def universal_ancestor(selector)
        texts = [ selector ] + arguments(selector, /:(?:is|where)/).flat_map { |argument| split(argument) }
        texts.each do |text|
          compounds(text).each_cons(2) do |(_, ancestor), (combinator, compound)|
            if compound == "*"
              return :universal_has if ancestor.include?(":has(") && combinator != ">"
              return :busy_ancestor if ancestor.include?("[aria-busy") && combinator == " "
            end
            return :has_target if ancestor.include?(":has(") && " >".include?(combinator) && !compound.match?(/\.[\w-]/)
          end
        end
        nil
      end

      private
        # What each pseudo-class the pattern names takes, inside its parentheses.
        def arguments(text, pseudo) = text.scan(/#{pseudo}#{PARENS}/).flatten.map { |parens| parens[1...-1] }

        # A selector's compounds at the top level, each with the combinator before it.
        def compounds(text)
          parts = [ [ nil, +"" ] ]
          combinator = nil
          depth = 0
          text.each_char do |char|
            depth += 1 if "([".include?(char)
            depth -= 1 if ")]".include?(char)
            if depth.zero? && " >+~".include?(char)
              combinator = char unless char == " " && combinator
            else
              if combinator
                parts << [ combinator, +"" ] unless parts.last.last.empty?
                combinator = nil
              end
              parts.last.last << char
            end
          end
          parts
        end

        # The app's entry, built from a copy in a temporary folder.
        def build_copy(root, components)
          entry = File.expand_path(APP_ENTRY, root)
          Dir.mktmpdir do |dir|
            generated = Hash.new do |files, name|
              files[name] = name == "lostcoords_ui" ? Stylesheets::ENGINE.to_s : Stylesheets.write(dir, components).to_s
            end
            css = File.read(entry).gsub(DIRECTIVE) do |directive|
              directive.gsub(/"(\.\.?(?:\/[^"]*)?)"/) do
                path = File.expand_path(Regexp.last_match(1), File.dirname(entry))
                %("#{path.match(GENERATED) ? generated[path[GENERATED, 1]] : path}")
              end
            end
            File.write("#{dir}/application.css", css)
            build("#{dir}/application.css", chdir: root)
          end
        end

        def tailwind
          require "tailwindcss/ruby"
          Tailwindcss::Ruby.executable
        rescue LoadError
          raise Error, "Building a stylesheet needs tailwindcss-ruby (tailwindcss-rails brings it); or pass the path of a built one"
        end
    end

    # allow: names a selector, as it reads in the built stylesheet, with the reason it may stay.
    # skip_kit: leaves out the kit's own layers. baseline: is a stylesheet whose rules are expected
    # and left out once each, such as Tailwind's preflight.
    def initialize(css, allow: {}, skip_kit: false, baseline: nil)
      unexplained = allow.reject { |_, reason| reason.is_a?(String) && !reason.strip.empty? }.keys
      raise ArgumentError, "Give each allowed selector the reason it may stay: #{unexplained.join(", ")}" if unexplained.any?

      @css = css
      @allow = allow.transform_keys { |selector| normalize(selector) }
      @skip_kit = skip_kit
      @baseline = baseline
    end

    # Each selector of the stylesheet, with the at-rules around it, outside @keyframes.
    def rules = @rules ||= parse(@css)

    def findings
      expected = @baseline ? self.class.new(@baseline).rules.tally : {}
      needed = Set.new
      found = rules.filter_map do |selector, at_rules|
        next if @skip_kit && kit?(at_rules)
        if expected.fetch([ selector, at_rules ], 0).positive?
          expected[[ selector, at_rules ]] -= 1
          next
        end
        next if at_rules.any? { |rule| NEVER_COLLECTED.any? { |pattern| rule.match?(pattern) } }
        next unless (kind = kind(selector))
        if @allow.key?(selector)
          needed << selector
          next
        end

        Finding.new(kind:, selector:, at_rules:)
      end.uniq
      found + (@allow.keys - needed.to_a).map { |selector| Finding.new(kind: :stale_allow, selector:, at_rules: []) }
    end

    private
      def kind(selector)
        return :root_has if self.class.wide_root_has?(selector)
        return :unkeyed unless self.class.keyed?(selector)

        self.class.universal_ancestor(selector)
      end

      def kit?(at_rules) = self.class.kit?(at_rules)

      def normalize(text) = self.class.normalize(text)

      def parse(css)
        rules = []
        stack = []
        prelude = +""
        quote = nil
        css.gsub(%r{/\*.*?\*/}m, "").each_char do |char|
          if quote
            quote = nil if char == quote
            prelude << char
            next
          end
          case char
          when '"', "'" then quote = char
                             prelude << char
          when "{"
            at_rules = stack.dup
            stack.push(prelude.strip.gsub(/\s+/, " "))
            unless prelude.strip.start_with?("@") || at_rules.any? { |rule| rule.start_with?("@keyframes") }
              self.class.split(prelude.strip).each { |selector| rules << [ normalize(selector), at_rules ] }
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
  end
end
