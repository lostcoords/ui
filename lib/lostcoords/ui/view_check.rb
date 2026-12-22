require "prism"
require "lostcoords/ui"
require "lostcoords/ui/stylesheet_check"
require "lostcoords/ui/view_check_table"

module Lostcoords::Ui
  # Reads an app's views, helpers, scripts and stylesheets for the kit's rules (the README's "The
  # rules") and the general web rules, and finds each place the app broke one, with its fix:
  #
  #   ViewCheck.new(root: Rails.root, allow: { "app/views/x.html.erb:kit_class" => "why it may stay" }).findings
  #
  # Every name it judges by (the classes a helper renders, each helper's options, the controllers,
  # variables and input defaults) is read from the installed kit, so a renamed option or class
  # changes what it says. ERB is read as Ruby: each tag's code is kept at its place in the template
  # and the markup around it blanked, so Prism parses a call that spans lines or passes **options,
  # and every node keeps its template line. The markup is read with the code masked.
  #
  # allow: maps "path:rule", "path:rule:token" (the class, attribute or name that triggered the
  # finding, which an edit above it doesn't move), "path:line:rule" (path may be a glob) or a Regexp
  # matched against the finding to the reason it may stay. An entry no finding needs any more is a finding itself
  # (stale_allow), so an allowlist can only shrink. A warning is reported, never failed.
  # An app checks itself with assert_lc_views (lostcoords/ui/test/view_assertions).
  class ViewCheck
    # What each finding says is wrong, from spec/view_check.yml: a kit rule's with its number in the README's
    # rules, a general web rule's (from WCAG, the HTML spec and Vercel's Web Interface Guidelines) without.
    VIEW_FINDINGS = ViewCheckTable.check("views").select { it.hosts.include?("rails") }.freeze
    KIT_RULES = VIEW_FINDINGS.reject { it.rule == "web_rules" }.to_h { [ it.id, "#{ViewCheckTable.number(it.rule)}. #{it.message}" ] }.freeze
    WEB_RULES = VIEW_FINDINGS.select { it.rule == "web_rules" }.to_h { [ it.id, it.message ] }.freeze

    RULES = KIT_RULES.merge(WEB_RULES).freeze
    WARNINGS = VIEW_FINDINGS.select { it.warning?("rails") }.map(&:id).freeze

    # token: what triggered the finding (the class, attribute or name), for allow:'s "path:rule:token";
    # the first `quoted` name in the message when a rule gives none. A field's finding takes the field's
    # name, a tabindex its value and an image its src; a finding that names nothing (a viewport, an
    # unload listener) has none, and "path:rule" allows it.
    Finding = Data.define(:path, :line, :rule, :message, :token) do
      def initialize(path:, line:, rule:, message:, token: nil) = super(path:, line:, rule:, message:, token: token || message[/`([^`]+)`/, 1])

      def warning? = WARNINGS.include?(rule)

      # The config.lostcoords_ui.allow key that accepts it, apart from its neighbours.
      def key = "views:#{path}:#{rule}#{":#{token}" if token}"
      def to_s = "#{path}#{":#{line}" if line}: #{rule}: #{message}"
    end

    SOURCES = "app/**/*.{erb,rb,js,css}".freeze

    attr_reader :root

    # root: the app. allow: as above. rules: the rules to check, all by default. own: the app's own
    # names that start lc- (as assert_lc_contract's allow:). exclude: globs of paths under root to
    # leave unread, such as "app/views/admin/**/*" while another change rewrites them.
    def initialize(root:, allow: {}, rules: RULES.keys, own: [], exclude: [])
      unexplained = allow.reject { |_, reason| reason.is_a?(String) && !reason.strip.empty? }.keys
      raise ArgumentError, "Give each allowed finding the reason it may stay: #{unexplained.map(&:inspect).join(", ")}" if unexplained.any?
      allow.each_key { |key| allow_entry(key) }
      unknown = rules - RULES.keys
      raise ArgumentError, "Unknown rules: #{unknown.join(", ")}; the rules are #{RULES.keys.join(", ")}" if unknown.any?

      @root = root.to_s
      @allow = allow
      @rules = rules
      @own = own
      @exclude = exclude
    end

    # Every finding, warnings included, in file order, then each stale allowlist entry.
    def findings
      @findings ||= begin
        found = (scan + contract_findings).select { |finding| @rules.include?(finding.rule) && !excluded?(finding.path) }.uniq
        found = found.sort_by { |finding| [ finding.path, finding.line.to_i, finding.rule.to_s ] }
        used = Set.new
        kept = found.reject do |finding|
          entry = @allow.keys.find { |key| allows?(key, finding) }
          used << entry if entry
          entry
        end
        kept + (@allow.keys - used.to_a).map do |key|
          Finding.new(path: "allow", line: nil, rule: :stale_allow, message: "#{key.is_a?(Regexp) ? key.inspect : "views:#{key}".inspect} is allowed, but no finding needs it any more; delete it from the allowlist")
        end
      end
    end

    # The line's tail that names the key to accept a finding, which a stale entry has none of.
    def self.allow_hint(finding) = finding.rule == :stale_allow ? "" : %( (allow: #{finding.key.inspect}))

    def failures = findings.reject(&:warning?)
    def warnings = findings.select(&:warning?)

    private
      def excluded?(path) = @exclude.any? { |glob| File.fnmatch?(glob, path, File::FNM_PATHNAME | File::FNM_EXTGLOB) }

      ENTRY = /\A(?<path>[^:]+):(?:(?<line>\d+):)?(?<rule>[a-z_]+)(?::(?<token>.+))?\z/m

      # The parts of an allow: key: path, line, rule and token; a Regexp has none.
      def allow_entry(key)
        return if key.is_a?(Regexp)

        entry = ENTRY.match(key.to_s)
        unless entry && RULES.key?(entry[:rule].to_sym) && !(entry[:line] && entry[:token])
          raise ArgumentError, "allow: #{key.inspect} is not \"path:rule\", \"path:rule:token\" (the class or name in the finding, as `quoted` in its message), \"path:line:rule\" or a Regexp; the rules are #{RULES.keys.join(", ")}"
        end
        entry
      end

      def allows?(key, finding)
        return key.match?(finding.to_s) if key.is_a?(Regexp)

        entry = allow_entry(key)
        entry[:rule] == finding.rule.to_s && File.fnmatch?(entry[:path], finding.path, File::FNM_PATHNAME | File::FNM_EXTGLOB) &&
          (entry[:line].nil? || entry[:line].to_i == finding.line) && (entry[:token].nil? || entry[:token] == finding.token)
      end

      CLASS_CONTEXT = /\bclass(?:Name)?\s*(?:=|:)\s*(?:"([^"]*)"|'([^']*)')|classList\.(?:add|remove|toggle)\(([^)]*)\)/
      JS_SELECTOR_CALL = /(?:querySelector(?:All)?|closest|matches)\(\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`)/

      # A script that selects `.name`, which no view, helper, stylesheet or script of the app, and no class of the kit, renders.
      def stale_selectors(paths)
        sources = paths.to_h { |path| [ path, File.read(path) ] }
        # What renders a class: markup, helpers and stylesheets in full, and a script's own class lists.
        rendered = sources.flat_map { |path, source| path.end_with?(".js") ? source.scan(CLASS_CONTEXT).flatten.compact : [ source ] }
        known = (rendered.join("\n").delete("\\").scan(/[\w-]+/) + Contract.classes.to_a).to_set
        sources.select { |path, _| path.end_with?(".js") }.flat_map do |path, source|
          relative = path.delete_prefix("#{@root}/")
          source.lines.each_with_index.flat_map do |text, index|
            text.scan(JS_SELECTOR_CALL).flatten.compact.flat_map { |selector| selector.gsub(/\$\{[^}]*\}/, "").scan(/\.([a-zA-Z][\w-]*)/).flatten }.uniq.reject { known.include?(it) }
              .map { |name| Finding.new(path: relative, line: index + 1, rule: :stale_selector, message: "selects `.#{name}`, which no view, helper, script or stylesheet renders; the markup it looked for is gone", token: ".#{name}") }
          end
        end
      end

      def scan
        sources = Dir[File.join(@root, SOURCES)].reject { |path| path.include?("/assets/builds/") }.sort
        found = sources.flat_map do |path|
          relative = path.delete_prefix("#{@root}/")
          source = File.read(path)
          page_events(relative, Contract.code_lines(path)) + case File.extname(path)
          when ".erb" then Template.new(relative, source).findings
          when ".rb" then RubySource.new(relative, source).findings
          when ".js" then Script.new(relative, source).findings
          when ".css" then Stylesheet.new(relative, source, own: @own).findings
          end
        end
        stale_selectors(sources) + found
      end

      PAGE_EVENT = /turbo:(?<event>load|render|visit|before-visit|before-render)(?![\w-])/
      PAGE_EVENTS = { "load" => "lc:arrive", "render" => "lc:arrive", "visit" => "lc:leave", "before-visit" => "lc:leave", "before-render" => "lc:leave" }.freeze

      # A listener for the host's own page events, which the kit's lc:arrive and lc:leave stand in front of.
      def page_events(path, lines)
        lines.each_with_index.flat_map do |text, index|
          text.scan(PAGE_EVENT).flatten.uniq.map do |event|
            Finding.new(path:, line: index + 1, rule: :page_event, token: "turbo:#{event}", message: "`turbo:#{event}` is Turbo's event; listen for `#{PAGE_EVENTS.fetch(event)}` on the document, which carries detail.target and fires under every host (a page's setup on lc:arrive, its teardown on lc:leave)")
          end
        end
      end

      def contract_findings
        Contract.unpublished(root: @root, allow: @own).map do |path, line, name|
          if name.start_with?("--_lc-")
            Finding.new(path:, line:, rule: :private_variable, message: "`#{name}` is the kit's private variable, which changes in any release; set a published --lc-* variable, or ask the kit to publish one")
          else
            Finding.new(path:, line:, rule: :unpublished, message: "`#{name}` is not in lostcoords-ui #{VERSION}'s contract; see CHANGELOG.md for what replaced it, or pass own: for the app's own")
          end
        end
      end

    # What the installed kit renders and takes, read from its components and sources.
    module Kit
      extend self

      # The controllers a breaking release removed, with what does their work now, and what stands where
      # a menu or popover action was (spec/view_check.yml).
      REMOVED_CONTROLLERS = ViewCheckTable.removed_controllers("rails").freeze
      PANEL_ACTIONS = ViewCheckTable.panel_actions("rails").transform_values { |text| ->(identifier) { text.gsub("{identifier}", identifier) } }.freeze

      def spacing_steps = ViewCheckTable.spacing_steps

      def controller?(identifier) = Contract.controllers.include?(identifier) || REMOVED_CONTROLLERS.key?(identifier)

      THEME = Engine.root.join("packages/ui/css/theme.css")

      # The phone layout's width in pixels, read from the --breakpoint-sm the kit's stylesheet sets
      # and its viewport helper reads, so a script that tests the number itself is found whatever it is.
      def phone_width
        @phone_width ||= begin
          size = theme_tokens.fetch("--breakpoint-sm").first
          size.end_with?("rem") ? (size.to_f * 16).round : size.to_i
        end
      end

      # Each custom property the kit's theme sets, with every value it sets it to (the dark theme's
      # too): a property of one value is a default an app restates for nothing.
      def theme_tokens
        @theme_tokens ||= File.read(THEME).gsub(%r{/\*.*?\*/}m, "").scan(/^\s*(--[\w-]+)\s*:\s*([^;{}]+);/).each_with_object(Hash.new { |hash, key| hash[key] = Set.new }) do |(name, value), tokens|
          tokens[name] << value.squish
        end
      end

      DISPLAY = /\A(?:block|inline|inline-block|flex|inline-flex|grid|inline-grid|contents|table|flow-root|list-item)\z/

      # The lc-* classes the kit's helpers render: each its helpers, partials and form builder
      # write, and the modifiers lc_class builds from one (lc-button--primary from lc-button). The
      # declared lists are left out: a class only a list names, such as lc-picker-option, is for
      # the app's own markup.
      def rendered_classes
        @rendered_classes ||= begin
          source = Dir[Engine.root.join("{app/helpers,app/views,lib/lostcoords/ui}/**/*.{rb,erb}")].map { |path| File.read(path) }.join("\n")
          source = source.gsub(/%w\[[^\]]*\]/m, "").gsub(/<%#.*?%>/m, "").gsub(/^\s*#.*$/, "")
          emitted = source.scan(/(?<![\w-])lc-[a-z][a-z0-9-]*[a-z0-9]/).to_set
          emitted.merge(Component.all.flat_map { |component| component.marks.filter_map { it["class"] } })
          Contract.classes.select { |name| emitted.include?(name) || emitted.include?(name.split("--").first) }.to_set
        end
      end

      def rendered?(name) = rendered_classes.include?(name)

      # Whether the kit's stylesheet sets a look family (Classes::LOOK) on the element of a component:
      # on its classes, in the part of a selector that styles the element. With no component, as on
      # a form builder control of a kind the kit doesn't name, every family.
      def styles?(component, family)
        return true unless component

        (looks[component] || Set.new).include?(family)
      end

      def looks
        @looks ||= begin
          owners = Component.all.flat_map { |component| component.surface[:classes].map { |name| [ name, component ] } }.to_h
          css = Dir[Engine.root.join("packages/ui/css/components/*.css")].map { |path| File.read(path) }.join("\n")
          Stylesheet.new("kit", css).rules.each_with_object(Hash.new { |hash, key| hash[key] = Set.new }) do |rule, looks|
            # A part another component styles (.lc-button .lc-icon) is that component's look.
            components = rule.selectors.flat_map do |selector|
              *context, subject = StylesheetCheck.split(selector, by: :combinator).map { |compound| compound.gsub(/:(?:has|not|is|where)#{StylesheetCheck::PARENS}/, "") }
              own = subject.to_s.scan(/\.(lc-[\w-]+)/).flatten.filter_map { |name| owners[name] }
              around = context.join(" ").scan(/\.(lc-[\w-]+)/).flatten.filter_map { |name| owners[name] }
              (around - own).empty? ? own : []
            end.uniq
            next if components.empty?

            families = rule.declarations.flat_map do |property, value, _|
              if property == "@apply"
                value.split.drop(1).filter_map { |token| Classes.split(token).last.then { |utility| utility.match?(DISPLAY) ? :display : Classes.look(utility)&.family } }
              else
                Classes::LOOK.select { |look| property.match?(look.properties) }.map(&:family) + (property == "display" ? [ :display ] : [])
              end
            end
            components.each { |component| looks[component].merge(families) }
          end
        end
      end

      # Whether a selector names a kit class (not a utility), a kit slot or a data-lc-* attribute.
      def names_part?(selector)
        selector.scan(/\.(lc-[\w-]+)/).flatten.any? { |name| Contract.classes.include?(name) } ||
          selector.scan(/\[data-slot[~|^$*]?=["']?([\w-]+)/).flatten.any? { |slot| Contract.slots.include?(slot) } ||
          selector.match?(/\[data-lc-/)
      end

      def owner(name) = component_with(:classes, name) || component_with(:classes, name.split("--").first)

      def component_with(kind, name) = Component.all.find { |component| component.surface.fetch(kind).include?(name) }

      def helpers_of(component)
        return "its helper" unless component

        *rest, last = component.helpers
        rest.any? ? "#{rest.join(", ")} or #{last}" : last.to_s
      end

      # The helpers that render a bare form control: they take a form field's name: and no label or
      # title, so the app labels it.
      def bare_controls
        @bare_controls ||= Component.all.flat_map do |component|
          component.helpers.select do |helper|
            options = component.options_for(helper)
            names = options.map(&:name) + component.arguments_for(helper).map(&:name)
            options.find { |option| option.name == :name }&.doc.to_s.match?(/\b(?:form|field|input)\b/i) && (names & %i[label title]).empty?
          end
        end.to_set
      end

      # The autocomplete the kit's inputs give each type themselves.
      def autocomplete_defaults
        @autocomplete_defaults ||= Input::TYPE_DEFAULTS.filter_map { |type, attributes| type.to_s if attributes[:autocomplete] }.to_set
      end

      # The input type each form builder method renders.
      def builder_inputs = FormBuilder::INPUTS

      # What to pass instead of a kit class on a kit helper: the option that renders the modifier,
      # or the helper that renders the class.
      def option_for(name, component, helper)
        base, modifier = name.split("--", 2)
        owner = component_with(:classes, name) || component_with(:classes, base)
        if modifier && owner && owner == component && helper
          option = component.options_for(helper).find do |candidate|
            values = Array(candidate.values)
            values.include?(modifier.tr("-", "_").to_sym) || values.include?(modifier.to_sym) || (values == [ false, true ] && candidate.name.to_s == modifier.tr("-", "_"))
          end
          if option
            value = option.values == [ false, true ] ? "true" : ":#{modifier.tr("-", "_")}"
            return "pass #{option.name}: #{value}"
          end
          return "ask the kit for an option; #{helper} renders it itself"
        end
        "render it with #{helpers_of(owner)}"
      end

      # The options a helper declares among names, with their values: "size: (sm, md, lg)".
      def options(component, helper, names)
        return [] unless component && helper

        declared = component.options_for(helper)
        names.filter_map do |name|
          option = declared.find { |candidate| candidate.name == name } or next
          values = Array(option.values).grep(Symbol)
          values.any? ? "#{name}: (#{values.join(", ")})" : "#{name}:"
        end
      end
    end

    # A class token, its variants and its utility: "max-sm:[&>svg]:hidden".
    module Classes
      extend self

      # What a utility on a kit component's class: sets that is look, with the options that give it.
      # Width, margin, flex and grid placement, order, self-* and position are placement, and pass.
      # Each is flagged on a kit helper whose own stylesheet sets that family on its element, which
      # the utility would override (an lc_icon has no size of its own, so class: "size-4" sizes it).
      Look = Data.define(:utility, :family, :properties, :says, :options)
      LOOK = ViewCheckTable.looks.map { Look.new(**it) }.freeze

      # [variants, utility] of a token, split at colons outside brackets and parentheses.
      def split(token)
        parts = [ +"" ]
        depth = 0
        token.each_char do |char|
          depth += 1 if "[(".include?(char)
          depth -= 1 if "])".include?(char)
          depth.zero? && char == ":" ? parts << +"" : parts.last << char
        end
        [ parts[0...-1], parts.last.delete_prefix("!").delete_suffix("!").delete_prefix("-") ]
      end

      def look(utility) = LOOK.find { |look| utility.match?(look.utility) }

      # A variant that reaches into a component's parts: one that names a kit class, slot or data-lc-*
      # attribute, anywhere; on the class: of a kit helper that renders parts of its own, any
      # descendant variant ([&_svg], [&>span], *, **).
      def reaching?(variants, parts)
        variants.any? do |variant|
          Kit.names_part?(variant) || (parts && (variant.match?(/\A\[&\s*[_>~+]/) || %w[* **].include?(variant)))
        end
      end

      # A plain `hidden`, without another token showing the element at a breakpoint or state.
      def hidden?(tokens)
        split_tokens = tokens.map { |token| split(token) }
        split_tokens.any? { |variants, utility| variants.empty? && utility == "hidden" } &&
          split_tokens.none? { |variants, utility| variants.any? && utility.match?(Kit::DISPLAY) }
      end
    end

    # Shared by every source: the line of a character offset.
    module Lines
      def line_at(offset)
        @line_starts ||= [ 0 ] + @source.enum_for(:scan, /\n/).map { Regexp.last_match.end(0) }
        @line_starts.bsearch_index { |start| start > offset } || @line_starts.size
      end

      def finding(line, rule, message, token: nil) = Finding.new(path: @path, line:, rule:, message:, token:)

      # An email's markup is written for mail clients, which ignore a stylesheet.
      def mailer? = @path.match?(/mailer/)
    end

    # The checks on class tokens, on a kit helper's class: or an element's own.
    module ClassChecks
      # tokens: [[token, line]]. kit: [component, helper] of a kit helper call; element: the tag name
      # of a hand-written element ("submit" for a form's submit), which may carry a kit class only
      # where no helper renders it.
      def check_classes(tokens, kit: nil, element: nil)
        names = tokens.map(&:first)
        component, helper = kit
        found = tokens.flat_map do |token, line|
          variants, utility = Classes.split(token)
          own = []
          if Classes.reaching?(variants, kit && component && component.surface[:slots].size > 1)
            own << finding(line, :restyle, "`#{token}` reaches into a kit component's parts#{" (#{helper})" if helper}; set its --lc-* variables, or ask the kit for an option")
          elsif kit && Kit.rendered?(utility)
            own << finding(line, :kit_class, "`#{utility}` is the kit's own class on #{helper || "a kit control"}; #{Kit.option_for(utility, component, helper)}")
          elsif kit && (look = Classes.look(utility)) && Kit.styles?(component, look.family)
            fix = Kit.options(component, helper, look.options)
            fix = fix.any? ? "use #{fix.join(" or ")}" : "set its --lc-* variables, or ask the kit for an option"
            own << finding(line, :look_class, "`#{token}` overrides #{look.says} of #{helper || "a kit control"}, which the kit sets; class: only places it (width, margin, flex or grid), so #{fix}")
          end
          own.concat(focus_restated(token, line))
          own.concat(spacing_step(token, line, rhythm_only: !kit)) if own.empty?
          own << finding(line, :transition_all, "`#{token}` animates every property, layout ones too; name them (transition-colors, transition-opacity, transition-transform)") if utility == "transition-all"
          own << finding(line, :rebuilt, "`#{token}` spins a hand-made spinner; use lc_spinner, or lc_button busy: for a pending button") if utility == "animate-spin"
          own << finding(line, :rebuilt, "`#{token}` looks like a hand-made toast; use the kit's toasts (lc_toast, flash through lc_toast_region)") if utility.match?(/\A(?!lc-)[a-z][\w-]*\z/) && utility.match?(/(?:\A|-)toasts?(?:-|\z)/)
          own
        end
        # The kit classes written by hand on one element, in one finding.
        written = kit || element_allowed?(element) ? [] : tokens.select { |token, _| Kit.rendered?(Classes.split(token).last) }
        if written.any?
          owners = written.map { |token, _| Kit.owner(token) }.uniq
          found.unshift(finding(written.first.last, :kit_class, "`#{written.map(&:first).join(" ")}` by hand: the #{written.one? ? "class" : "classes"} of #{owners.map { |owner| Kit.helpers_of(owner) }.join("; ")}; render the element with the helper (a kit class goes by hand only on an element no helper renders, such as a <label> or form.submit under a plain form_with)"))
        end

        found.concat(hand_rolled_stack(tokens)) if !kit && element && element != "script"

        # A control whose stylesheet sets its display, which a hidden class would fight.
        displayed = kit ? Kit.styles?(component, :display) : names.any? { |name| (owner = Kit.owner(Classes.split(name).last)) && Kit.rendered?(Classes.split(name).last) && Kit.styles?(owner, :display) }
        if displayed && Classes.hidden?(names)
          line = (tokens.find { |token, _| Classes.split(token) == [ [], "hidden" ] } || tokens.first).last
          found << finding(line, :hidden_class, "`hidden` class on #{helper || "a kit control"}: the kit's controls set their own display, which a class fights; pass hidden: (the attribute), set element.hidden in a script, or hide at a breakpoint (hidden sm:inline-flex)")
        end
        found
      end

      def element_allowed?(element) = %w[label summary submit].include?(element)

      # Focus is the kit's global halo: an app doesn't restate an outline, nor remove it where a fill alone would mark focus.
      def focus_restated(token, line)
        variants, utility = Classes.split(token)
        focus = variants.any? { |variant| variant.match?(/\Afocus/) }
        if utility.match?(/\Aoutline-offset-/) || utility.match?(/\A\[outline(?:-offset)?:/) || (focus && utility.match?(/\Aoutline-(?!(?:none|0)\z)/))
          [ finding(line, :focus_restated, "`#{token}` restates the focus outline; focus is the kit's global halo, so drop it") ]
        elsif variants.include?("focus-visible") && utility.match?(/\Aoutline-(?:none|0)\z/)
          [ finding(line, :focus_restated, "`#{token}` removes the focus halo; a fill alone doesn't mark keyboard focus, so keep it; a link inside lc_card(variant: :interactive) with lc_link(stretch: true) shows the ring on the card") ]
        else
          []
        end
      end

      SPACING_UTILITY = /\A(?:gap(?:-[xy])?|space-[xy]|[mp][xytblrse]?)-(?<step>[1-6])\z/
      PSEUDO_ELEMENTS = %w[before after placeholder file marker selection backdrop].freeze
      SPACING_NAMES = "1 tight, 2 related, 3 heading, 4 content, 5 inset, 6 group"

      # A whole number of the spacing scale on a kit helper's class:, where the kit has a name for the step.
      # Fractions, negatives and arbitrary values are left alone, and so is a utility look_class reports.
      def spacing_step(token, line, rhythm_only: false)
        variants, utility = Classes.split(token)
        step = SPACING_UTILITY.match(utility) or return []
        # On an element no helper renders, only the spacing between things (gap, space, margin) is the kit's rhythm: padding
        # inside a chip, a cell or a link's focus area is the component's own, and a pseudo-element's offset is a detail.
        return [] if rhythm_only && (utility.start_with?("p") || variants.intersect?(PSEUDO_ELEMENTS))
        return [] if token.split(":").last.start_with?("-")

        named = Kit.spacing_steps.fetch(step[:step])
        prefix = variants.map { "#{it}:" }.join
        replacement = "#{prefix}#{utility.sub(/-\d\z/, "-#{named}")}"
        [ finding(line, :spacing_step, "`#{token}` counts the spacing in numbers; the kit names the step, `#{replacement}` (#{SPACING_NAMES}), so one change of its scale moves every page together") ]
      end

      STACK_BLOCKERS = /\A(?:items|justify|content|place|grid-cols|grid-rows|auto-cols|auto-rows|flex-row|flex-wrap|flex-nowrap|flex-col-reverse|columns|divide|space)-|\A(?:inline-flex|inline-grid)\z/

      # A plain element whose class is only a column or a grid and a gap: lc_stack, which takes the same steps.
      def hand_rolled_stack(tokens)
        split = tokens.map { |token, line| [ token, line, *Classes.split(token) ] }
        return [] if split.any? { |_, _, variants, utility| variants.any? && utility.match?(/\A(?:flex|grid|gap|block|hidden)/) }

        utilities = split.select { |_, _, variants, _| variants.empty? }.map(&:last)
        return [] unless (utilities.include?("flex") && utilities.include?("flex-col")) || (utilities.include?("grid") && !utilities.include?("flex"))
        return [] if utilities.any? { it.match?(STACK_BLOCKERS) }

        gap = utilities.find { it.match?(/\Agap-(?:\d+|tight|related|heading|content|group|inset|section|region)\z/) } or return []
        size = gap.delete_prefix("gap-")
        step = Kit.spacing_steps[size] || size
        gaps = %w[tight related heading content group inset section region]
        use = gaps.include?(step) ? "lc_stack gap: :#{step}" : "lc_stack gap: (#{gaps.join(", ")})"
        line = split.find { |_, _, _, utility| utility == gap }[1]
        shape = utilities.include?("grid") ? "grid" : "flex flex-col"
        [ finding(line, :hand_rolled_stack, "`#{shape} #{gap}` is a stack written by hand; render it with #{use} (as: :section, :ul or :form for the element), and class: places it. lc_stack is flex, so a child's justify-self-* needs self-*", token: gap) ]
      end

      # What a component renders, which markup of the same shape is written by hand.
      WIDGETS = {
        details: "a hand-built <details>; use lc_collapsible, which keeps its state and motion",
        dialog: "a hand-built <dialog>; use lc_dialog or lc_sheet, which open with data-lc-dialog-open and keep focus",
        tablist: "a hand-built role=\"tablist\"; use lc_tabs, which wires the keys and the selected state",
        popover: "a hand-built popover; use lc_popover, lc_menu or lc_panel, which place and dismiss it"
      }.freeze

      # A popover that is a FloatingPanel's panel (data-slot="panel") is the kit's documented base for an app's own
      # panel, so it passes: a view can't see which controller extends FloatingPanel, so the slot is the marker.
      def check_widget(element, role, popover, line, slot: nil)
        popover &&= slot != "panel"
        kinds = [ (element.to_sym if %w[details dialog].include?(element)), (:tablist if role == "tablist"), (:popover if popover) ].compact
        kinds.map { |kind| finding(line, :hand_built_widget, WIDGETS.fetch(kind), token: kind == :tablist ? "tablist" : kind.to_s) }
      end

      # An inline style that hides: the kit's controls set their own display, and the style is the last word on it.
      def check_inline_hiding(style, line)
        return [] unless style.to_s.match?(/(?:\A|;)\s*display\s*:\s*none\b/)

        [ finding(line, :hidden_class, "an inline `display: none` hides the element past what the kit's controls set and a script can toggle cleanly; use the hidden attribute (hidden: true on a helper, element.hidden in a script)", token: "display:none") ]
      end

      # The kit's own controllers only: an lc-* controller the contract doesn't list is the app's own,
      # or rule 3's. lc-menu and lc-popover are no controllers: the kit runs them from the document,
      # from an element marked data-lc-menu or data-lc-popover.
      def check_controller(value, line)
        value.to_s.split.select { |identifier| Kit.controller?(identifier) }.map do |identifier|
          next finding(line, :hand_wired, "data-controller=\"#{identifier}\" wires the kit's controller by hand; #{Kit::REMOVED_CONTROLLERS[identifier]}", token: identifier) unless Contract.controllers.include?(identifier)

          component = Kit.component_with(:controllers, identifier)
          finding(line, :hand_wired, "data-controller=\"#{identifier}\" wires the kit's controller by hand; render #{Kit.helpers_of(component)}, which attaches it. Open a dialog with data-lc-dialog-open=\"<id>\" or openDialog, and reach a menu or popover through its host and panelFor", token: identifier)
        end
      end

      def check_action(value, line)
        value.to_s.scan(/(?:->|\A|\s)(lc-[\w-]+)#(\w+)/).filter_map do |identifier, action|
          next unless Kit.controller?(identifier)
          next if Contract.actions.include?("#{identifier}##{action}")

          fix = Kit::PANEL_ACTIONS[action]&.call(identifier) if %w[lc-menu lc-popover].include?(identifier)
          fix ||= case action
          when /\Aopen|\Ashow/ then "open a dialog with data-lc-dialog-open=\"<id>\" on the button, or openDialog"
          when /\Aclose|\Ahide|\Adismiss/ then "close it with data-lc-dialog-close on the button (on a form, once it saved), the component's own close part, or closeDialog"
          else "let the component's own trigger run it (a menu or popover through its host and panelFor)"
          end
          finding(line, :hand_wired, "`#{identifier}##{action}` calls the kit's controller by hand; #{fix}")
        end
      end

      # Each autocomplete a field asks for, from its name or type: "email".
      def autocomplete_for(type, name)
        key = name.to_s.downcase
        leaf = key.scan(/[a-z0-9_]+/).last.to_s
        scope = key.scan(/[a-z0-9_]+/)[-2].to_s
        return "one-time-code" if type.to_s == "otp" || leaf.match?(/\A(?:otp|otp_code|one_time_code|one_time_password|totp|verification_code)\z/)
        return "current-password or new-password" if type.to_s == "password" || leaf.match?(/\A(?:password|new_password|current_password|password_confirmation)\z/)
        return "email" if type.to_s == "email" || leaf.match?(/(?:\A|_)e?mail(?:_address)?\z/)
        return "tel" if type.to_s == "tel" || leaf.match?(/(?:\A|_)(?:phone|tel|telephone|mobile)(?:_number)?\z/)
        return "street-address, postal-code or address-level2" if leaf.match?(/\A(?:address|street|street_address|address_line\d?|postal_code|postcode|zip|zip_code|zipcode|city)\z/)
        return "name, given-name or family-name" if leaf.match?(/\A(?:first|last|full|given|family)_?name\z/) || (leaf == "name" && scope.match?(/\A(?:user|person|profile|account|member|contact|customer)\z/))
        "nickname" if leaf == "nickname"
      end

      def check_field(line, kind:, type:, name:, labelled:, placeholder:, autocomplete:, kit_defaults: false)
        found = []
        unless labelled
          found << if placeholder
            finding(line, :placeholder_label, "#{kind}'s placeholder is its only label, and it goes as the person types; label it (lc_field, form.field, <label for>, or aria-label)", token: name&.to_s)
          else
            finding(line, :unlabelled, "#{kind} has no label; label it (lc_field, form.field, <label for>, a wrapping <label>, aria-label or aria-labelledby)", token: name&.to_s)
          end
        end
        wanted = autocomplete_for(type, name) unless %w[hidden submit button reset checkbox radio file range color search].include?(type.to_s)
        wanted = nil if kit_defaults && Kit.autocomplete_defaults.include?(type.to_s)
        found << finding(line, :autocomplete, "#{kind} (#{[ type, name ].compact.join(" ")}) asks for personal data without autocomplete; add autocomplete=\"#{wanted}\" so the browser can fill it", token: name&.to_s) if wanted && !autocomplete
        found
      end

      def check_tabindex(value, line)
        return [] unless value.to_s.strip.match?(/\A\d+\z/) && value.to_i.positive?

        [ finding(line, :tabindex, "tabindex=\"#{value}\" moves the element ahead of the page's order; use 0 (or -1), and order the markup instead", token: value.to_s.strip) ]
      end

      def check_viewport(content, line)
        return [] unless content.to_s.match?(/user-scalable\s*=\s*(?:no|0)|maximum-scale/i)

        [ finding(line, :viewport_zoom, "the viewport stops people zooming (#{content.to_s[/user-scalable\s*=\s*\w+|maximum-scale\s*=\s*[\d.]+/i]}); write width=device-width, initial-scale=1 alone") ]
      end

      def unnamed_icon(line, kind)
        finding(line, :unnamed_icon, "#{kind} shows only an icon and has no name; use lc_icon_button, which takes the name as its label, or add aria-label")
      end

      def html_lang(line)
        finding(line, :html_lang, "<html> has no lang: browsers pick the font for Han characters from it (without it Japanese kanji can come out in a Chinese or Korean face), screen readers pick the voice and the spellchecker the dictionary; write lang=\"<%= I18n.locale %>\"")
      end

      def lazy_priority(line)
        finding(line, :lazy_priority, "loading=\"lazy\" with fetchpriority=\"high\": the image that should load first waits for layout; drop loading=\"lazy\"")
      end

      # Whether a template's content between a button's or link's tags shows only icons: its text and
      # its ERB, less the icon calls, are blank, and nothing in it names it.
      def icon_only?(content)
        return false if content.match?(/sr-only|aria-label|<title\b|\balt="[^"§]/)

        rest = content.gsub(/<%==?-?(.*?)-?%>/m) { Regexp.last_match(1).match?(ICON_CALL) ? "" : "TEXT" }
        rest = rest.gsub(/<%#.*?%>|<%.*?%>/m, "").gsub(%r{<svg\b.*?</svg>}m, "").gsub(/<[^>]*>/, "").gsub(/&nbsp;|\s/, "")
        rest.empty? && content.match?(/<svg\b|<%=\s*\(?\s*#{ICON_NAME}/)
      end

      ICON_NAME = /(?:lc_icon|\w*_icon|icon|heroicon|inline_svg\w*|svg_tag)\b/
      ICON_CALL = /\A\s*\(?\s*#{ICON_NAME}/
    end

    # An .rb file: its calls, as in a template.
    class RubySource
      include Lines
      include ClassChecks

      def initialize(path, source)
        @path = path
        @source = source
      end

      def findings = Calls.new(self, Prism.parse(@source, partial_script: true).value).findings + no_store

      # What a template adds: nothing in Ruby.
      def label_region?(_offset) = false
      def label_for?(_id, suffix: false) = false
      def content(_from, _to) = nil

      attr_reader :path

      private
        # A page whose response says no-store is never kept for Back; an API's or a token's may be.
        def no_store
          return [] unless @path.match?(%r{\Aapp/(?:controllers|helpers)/}) && !@path.match?(%r{/(?:api|oauth)/})
          return [] if @source.match?(/ActionController::API\b|< *Api::/)

          @source.lines.each_with_index.filter_map do |text, index|
            code = text.sub(/#.*/, "")
            next unless code.match?(/\bno_store\b(?!\s*[:=])|Cache-Control["']\s*(?:\]\s*=|,)\s*["'][^"']*no-store/i) && !code.match?(/\bdef\s+no_store/)

            finding(index + 1, :no_store, "Cache-Control: no-store keeps the page out of the back-forward cache, so Back reloads it; use private or no-cache, or allow it for a page that must not be kept (one showing a secret)")
          end
        end
    end

    # The Prism walk over a Ruby file or a template's code.
    class Calls
      # The helpers that write an element, and which.
      TAGS = {
        link_to: "a", link_to_if: "a", link_to_unless: "a", link_to_unless_current: "a", mail_to: "a",
        button_to: "button", button_tag: "button", image_tag: "img", submit_tag: "submit", submit: "submit",
        label_tag: "label", label: "label", form_with: "form", form_for: "form", turbo_frame_tag: "turbo-frame"
      }.freeze
      FIELD_TAGS = {
        text_field_tag: "text", email_field_tag: "email", password_field_tag: "password", telephone_field_tag: "tel",
        phone_field_tag: "tel", url_field_tag: "url", search_field_tag: "search", number_field_tag: "number",
        date_field_tag: "date", text_area_tag: "textarea", textarea_tag: "textarea", select_tag: "select",
        check_box_tag: "checkbox", checkbox_tag: "checkbox", radio_button_tag: "radio"
      }.freeze
      BUILDER_FIELDS = {
        text_area: "textarea", textarea: "textarea", select: "select", collection_select: "select",
        grouped_collection_select: "select", time_zone_select: "select", check_box: "checkbox", checkbox: "checkbox",
        radio_button: "radio", file_field: "file"
      }.freeze
      # The kit helper whose wrapper a kit form builder's control takes its data: on.
      BUILDER_HELPERS = FormBuilder::INPUTS.keys.to_h { [ it, :lc_input ] }.merge(
        %i[select collection_select grouped_collection_select time_zone_select weekday_select].to_h { [ it, :lc_select ] },
        choice: :lc_checkbox, switch: :lc_switch
      ).freeze
      FORMS = %i[form_with form_for fields_for fields lc_form_with].freeze
      LABELLING = %i[label label_tag lc_field].freeze
      LINKS = %i[link_to button_to button_tag link_to_if link_to_unless].freeze

      attr_reader :regions, :labels

      def initialize(file, tree)
        @file = file
        @tree = tree
        @values = {}
        @builders = {}
        @labels = Set.new
        @regions = []
        collect(tree)
      end

      def findings
        @findings = []
        walk(@tree)
        @findings
      end

      private
        def finding(...) = @file.finding(...)

        # Assignments (a class list kept in a variable or constant), form builders, labels and the
        # blocks that label what they hold.
        def collect(node)
          case node
          when Prism::LocalVariableWriteNode, Prism::ConstantWriteNode, Prism::InstanceVariableWriteNode
            @values[node.name] = @values.key?(node.name) ? nil : node.value
          when Prism::CallNode
            if node.block.is_a?(Prism::BlockNode)
              names = block_parameters(node.block)
              kind = node.name == :lc_form_with ? :kit : :plain
              names.each { |name| @builders[name] = kind } if FORMS.include?(node.name) || node.name.end_with?("fields_for")
              @regions << (node.block.location.start_character_offset...node.block.location.end_character_offset) if labelling?(node)
            end
            if %i[label label_tag].include?(node.name) && (target = node.arguments&.arguments&.first)
              @labels << (first_argument(node) || target.slice)
              # label_tag(cond ? "a_id" : "b_id", …) labels either.
              target.breadth_first_search { |child| @labels << child.unescaped if child.is_a?(Prism::StringNode); false } unless first_argument(node)
            end
            options = keywords(node).first
            @labels << (string(options["for"]) || options["for"].slice) if options["for"]
            @labels << (string(options["id"]) || options["id"].slice) if options["id"] && labelling?(node)
          end
          node.compact_child_nodes.each { |child| collect(child) }
        end

        def labelling?(call)
          return true if LABELLING.include?(call.name) || element(call) == "label" || string(keywords(call).first["as"]) == "label"

          component = kit_component(call)
          component && (component.options_for(call.name).map(&:name) + component.arguments_for(call.name).map(&:name)).include?(:label)
        end

        def block_parameters(block)
          parameters = block.parameters.is_a?(Prism::BlockParametersNode) ? block.parameters.parameters : nil
          parameters ? parameters.requireds.filter_map { |parameter| parameter.name if parameter.respond_to?(:name) } : []
        end

        def walk(node)
          check_call(node) if node.is_a?(Prism::CallNode)
          node.compact_child_nodes.each { |child| walk(child) }
        end

        def kit_component(call) = call.receiver.nil? && call.name.start_with?("lc_") ? Component.for(call.name) : nil

        # :kit for an lc_form_with builder, :plain for form_with's, :maybe for a form local of a partial.
        def builder(receiver)
          return unless receiver
          name = receiver.name if receiver.is_a?(Prism::LocalVariableReadNode) || (receiver.is_a?(Prism::CallNode) && receiver.receiver.nil? && receiver.arguments.nil?)
          return unless name

          @builders[name] || (:maybe if name.to_s.match?(/\A(?:f|form|builder|\w+_form|form_builder)\z/))
        end

        def check_call(call)
          options, splat = keywords(call)
          line = call.location.start_line
          component = kit_component(call)
          builder = builder(call.receiver)
          kit_builder = builder == :kit

          if (value = options["class"])
            tokens = tokens(value)
            if component
              @findings.concat(@file.check_classes(tokens, kit: [ component, call.name ]))
            elsif kit_builder && builder_component(call.name)
              @findings.concat(@file.check_classes(tokens, kit: [ builder_component(call.name), builder_helper(call.name) ]))
            elsif (element = element(call))
              @findings.concat(@file.check_classes(tokens, element:))
            end
          end
          @findings.concat(@file.check_inline_hiding(string(options["style"]), line)) if options["style"] && !@file.mailer?
          @findings.concat(@file.check_widget(element(call), string(options["role"]), options.key?("popover"), line, slot: string(options["data-slot"] || pairs(options["data"])["slot"]))) unless component
          check_data(options, line)
          check_wrapper_data(call, options, component, line)
          check_builder_wrapper_data(call, options, line) if kit_builder
          @findings.concat(@file.check_tabindex(literal(options["tabindex"]), line)) if options["tabindex"]
          @findings << finding(line, :paste_blocked, "onpaste blocks pasting, which password managers and people with motor impairments need; let paste through") if options["onpaste"]
          @findings << @file.lazy_priority(line) if literal(options["loading"]) == "lazy" && literal(options["fetchpriority"]) == "high"
          return if splat

          check_image(call, options, line) if call.name == :image_tag
          check_viewport_tag(call, options, line)
          check_icon_only(call, options, component, line)
          check_field_call(call, options, component, builder, line)
        end

        def builder_component(name)
          case name
          when :submit, :button then Button
          when *Kit.builder_inputs.keys then Input
          end
        end

        def builder_helper(name) = builder_component(name)&.helpers&.first

        def element(call)
          return call.name.to_s.tr("_", "-") if call.receiver.is_a?(Prism::CallNode) && call.receiver.name == :tag && call.receiver.receiver.nil?
          return first_argument(call).to_s if call.name == :content_tag && call.receiver.nil?
          return "input" if FIELD_TAGS.key?(call.name) || Kit.builder_inputs.key?(call.name) || BUILDER_FIELDS.key?(call.name)

          TAGS[call.name] if call.receiver.nil? || builder(call.receiver) || %i[submit label].include?(call.name)
        end

        def check_data(options, line)
          data = options["data"]
          pairs = data.is_a?(Prism::HashNode) || data.is_a?(Prism::KeywordHashNode) ? pairs(data) : {}
          controller = pairs["controller"] || options["data-controller"]
          action = pairs["action"] || options["data-action"]
          @findings.concat(@file.check_controller(string(controller), line)) if controller
          return unless action

          @findings.concat(@file.check_action(string(action), line))
          @findings << finding(line, :unload, "an unload listener keeps the page out of the back-forward cache; listen for pagehide") if string(action).to_s.match?(/(?:\A|\s)(?:before)?unload@window/)
        end

        # A Stimulus target or action in the data: of a control whose data: lands on its wrapper (the
        # span of a select, the label of a checkbox, a grouped input's span): it binds to the wrapper.
        def check_wrapper_data(call, options, component, line, helper: call.name, shown: call.name)
          return unless component && (wrapper = component.wrapper(helper, options.keys.map { it.tr("-", "_").to_sym }))

          component.wrapped_data(pairs(options["data"]).keys + options.keys.grep(/\Adata-/)).each do |name|
            @findings << finding(line, :wrapped_data, "`data: { #{name}: … }` on #{shown} lands on its <#{wrapper}>, not on the control, so a Stimulus target or action written for the control binds to the wrapper; pass it in `input_attributes: { data: { #{name}: … } }`, and allow it only where the wrapper is meant", token: name)
          end
        end

        # The same of a form builder's control, which renders the helper that FormBuilder names:
        # f.select's html_options and f.choice's keywords land on the span or label, f.text_field's
        # only with icon:, leading:, trailing: or format:. form.field renders the one as: names.
        def check_builder_wrapper_data(call, options, line)
          helper = BUILDER_HELPERS[call.name == :field ? (literal(options["as"]) || "text_field").to_sym : call.name] or return
          component = Component.for(helper) or return
          check_wrapper_data(call, options, component, line, helper:, shown: "#{call.receiver.slice}.#{call.name}")
        end

        def check_image(call, options, line)
          src = first_argument(call)
          @findings << finding(line, :img_alt, "image_tag without alt:; describe the image, or alt: \"\" for a decorative one", token: src) unless options.key?("alt")
          sized = options.key?("size") || (options.key?("width") && options.key?("height")) || sized_by_class?(tokens(options["class"]).map(&:first))
          @findings << finding(line, :img_size, "image_tag without width: and height: (or size:), so the page shifts as it loads; lc_image gives its asset's own width and height, and CSS still sets the size", token: src) unless sized
        end

        def check_viewport_tag(call, options, line)
          return unless call.name == :meta || (call.receiver.is_a?(Prism::CallNode) && call.receiver.name == :tag && call.name == :meta)
          return unless string(options["name"]) == "viewport"

          @findings.concat(@file.check_viewport(string(options["content"]), line))
        end

        def check_icon_only(call, options, component, line)
          named = %w[aria-label aria-labelledby title].any? { |key| options.key?(key) } || pairs(options["aria"]).keys.intersect?(%w[label labelledby])
          return if named

          arguments = call.arguments&.arguments.to_a.reject { |argument| argument.is_a?(Prism::KeywordHashNode) }
          if component
            # A kit button given an icon: and no content, as lc_button icon: "x-mark".
            declared = component.options_for(call.name).map(&:name)
            return unless call.name.to_s.match?(/button|link/) && declared.include?(:icon) && component.arguments_for(call.name).map(&:name).include?(:content) && options.key?("icon")
            return if arguments.any? || call.block

            return @findings << @file.unnamed_icon(line, call.name.to_s)
          end
          return unless LINKS.include?(call.name) || (call.receiver.is_a?(Prism::CallNode) && call.receiver.name == :tag && %i[a button].include?(call.name))

          icon = if call.block.is_a?(Prism::BlockNode)
            content = @file.content(call.block.opening_loc.end_character_offset, call.block.closing_loc.start_character_offset)
            content ? @file.icon_only?(content) : only_icons?(call.block.body)
          elsif (first = arguments.first)
            icon_call?(first)
          end
          @findings << @file.unnamed_icon(line, call.name.to_s) if icon
        end

        def only_icons?(body)
          statements = body.is_a?(Prism::StatementsNode) ? body.body : [ body ].compact
          statements.any? && statements.all? { |statement| icon_call?(statement) }
        end

        def icon_call?(node) = node.is_a?(Prism::CallNode) && node.receiver.nil? && node.slice.match?(ClassChecks::ICON_CALL)

        def check_field_call(call, options, component, builder, line)
          type, name, kind, kit_defaults = field(call, options, component, builder)
          return if type.nil? || (options["hidden"] && !options["hidden"].is_a?(Prism::FalseNode)) || pairs(options["aria"])["hidden"].is_a?(Prism::TrueNode) || string(options["aria-hidden"]) == "true"

          labelled = @file.label_region?(call.location.start_character_offset) || @regions.any? { |region| region.cover?(call.location.start_character_offset) } ||
            %w[aria-label aria-labelledby title label].any? { |key| options.key?(key) } || pairs(options["aria"]).keys.intersect?(%w[label labelledby]) ||
            (options["id"] && [ string(options["id"]), options["id"].slice ].compact.any? { |id| @labels.include?(id) || @file.label_for?(id) }) ||
            (name && (@labels.include?(name.to_s) || @file.label_for?(name.to_s.tr("[]", "_").squeeze("_").delete_suffix("_"), suffix: true)))
          @findings.concat(@file.check_field(line, kind:, type:, name:, labelled:, placeholder: options.key?("placeholder"), autocomplete: options.key?("autocomplete"), kit_defaults:))
        end

        # [type, name, what it is, whether the kit gives the type's autocomplete] of a call that renders a form control.
        def field(call, options, component, builder)
          given = string(options["type"])
          if component
            return unless Kit.bare_controls.include?(call.name)

            [ given || "text", string(options["name"]), call.name.to_s, true ]
          elsif builder && (Kit.builder_inputs.key?(call.name) || BUILDER_FIELDS.key?(call.name))
            return if given == "hidden"

            [ (Kit.builder_inputs[call.name] || BUILDER_FIELDS[call.name]).to_s, first_argument(call), "#{call.receiver.slice}.#{call.name} :#{first_argument(call)}", builder != :plain ]
          elsif call.receiver.nil? && FIELD_TAGS.key?(call.name)
            [ FIELD_TAGS[call.name], first_argument(call), "#{call.name} #{first_argument(call).inspect}", false ]
          elsif call.receiver.is_a?(Prism::CallNode) && call.receiver.name == :tag && %i[input select textarea].include?(call.name)
            return if %w[hidden submit button reset image].include?(given)

            @findings << finding(call.location.start_line, :input_type, "tag.input without type:; give it one (text, email, …), so the keyboard and autofill fit") if call.name == :input && !options.key?("type")
            [ given || call.name.to_s, string(options["name"]), "tag.#{call.name}", false ]
          end
        end

        def sized_by_class?(names) = ClassChecks.sized?(names)

        # [{"key" => value node}, whether a **splat passes more] of a call's keyword arguments and hashes.
        def keywords(call)
          hashes = call.arguments&.arguments.to_a.select { |argument| argument.is_a?(Prism::KeywordHashNode) || argument.is_a?(Prism::HashNode) }
          [ hashes.map { |hash| pairs(hash) }.reduce({}, :merge), hashes.any? { |hash| hash.elements.any?(Prism::AssocSplatNode) } ]
        end

        def pairs(hash)
          return {} unless hash.is_a?(Prism::HashNode) || hash.is_a?(Prism::KeywordHashNode)

          hash.elements.grep(Prism::AssocNode).filter_map do |pair|
            key = pair.key
            name = key.unescaped if key.is_a?(Prism::SymbolNode) || key.is_a?(Prism::StringNode)
            [ name.tr("_", "-"), pair.value ] if name
          end.to_h
        end

        def first_argument(call)
          first = call.arguments&.arguments&.first
          first.unescaped if first.is_a?(Prism::SymbolNode) || first.is_a?(Prism::StringNode)
        end

        def string(node, depth = 0)
          case node
          when Prism::StringNode, Prism::SymbolNode then node.unescaped
          when Prism::InterpolatedStringNode then node.parts.map { |part| part.is_a?(Prism::StringNode) ? part.unescaped : "§" }.join
          when Prism::LocalVariableReadNode, Prism::ConstantReadNode then depth < 3 && @values[node.name] ? string(@values[node.name], depth + 1) : nil
          end
        end

        def literal(node) = node.is_a?(Prism::IntegerNode) ? node.value.to_s : string(node)

        # [[token, line]] of the classes a value holds as written: strings, arrays, class_names and
        # lc_tw lists, conditionals, and a variable or constant assigned once in the file.
        def tokens(node, seen = Set.new)
          case node
          when Prism::StringNode
            text = node.unescaped
            line = node.location.start_line
            offset = 0
            text.split(/(\s+)/).filter_map do |piece|
              at = line + text[0, offset].count("\n")
              offset += piece.size
              [ piece, at ] unless piece.strip.empty?
            end
          when Prism::InterpolatedStringNode
            node.parts.flat_map { |part| part.is_a?(Prism::StringNode) ? tokens(part, seen) : [] }.reject { |token, _| token.empty? }
          when Prism::ArrayNode then node.elements.flat_map { |element| tokens(element, seen) }
          when Prism::HashNode, Prism::KeywordHashNode then node.elements.grep(Prism::AssocNode).flat_map { |pair| tokens(pair.key, seen) }
          when Prism::CallNode
            if node.receiver.nil? && %i[class_names token_list lc_tw].include?(node.name)
              node.arguments&.arguments.to_a.flat_map { |argument| tokens(argument, seen) }
            elsif %i[+ join compact presence].include?(node.name)
              tokens(node.receiver, seen) + node.arguments&.arguments.to_a.flat_map { |argument| tokens(argument, seen) }
            else
              []
            end
          when Prism::IfNode, Prism::UnlessNode
            [ node.statements, node.respond_to?(:subsequent) ? node.subsequent : node.else_clause ].compact.flat_map { |child| tokens(child, seen) }
          when Prism::AndNode then tokens(node.right, seen)
          when Prism::ElseNode, Prism::ParenthesesNode, Prism::StatementsNode, Prism::OrNode
            node.compact_child_nodes.flat_map { |child| tokens(child, seen) }
          when Prism::LocalVariableReadNode, Prism::ConstantReadNode, Prism::InstanceVariableReadNode
            value = @values[node.name]
            value && seen.add?(node.name) ? tokens(value, seen) : []
          else
            []
          end
        end
    end

    module ClassChecks
      # Whether classes give an image both dimensions: size-*, w-* with h-* or aspect-*. An auto
      # (h-auto, w-auto) takes its size from the file, so it gives none: the image is 0px tall
      # until the file arrives.
      def self.sized?(names)
        utilities = names.map { |name| Classes.split(name).last }.reject { |name| name.end_with?("-auto") }
        utilities.any? { |name| name.start_with?("size-") } ||
          (utilities.any? { |name| name.match?(/\A(?:w|min-w|max-w)-/) } && utilities.any? { |name| name.match?(/\A(?:h|min-h|max-h|aspect)-/) })
      end
    end

    # An ERB template: its code through Calls, its markup through a tag scanner with the code masked.
    class Template
      include Lines
      include ClassChecks

      ERB = /<%(?<flag>==?|-|\#|%)?(?<code>.*?)(?<close>-?%>)/m
      ELEMENT = %r{<!--.*?-->|<(?<raw>script|style)\b[^>]*>.*?</\k<raw>\s*>|<(?<close>/?)(?<name>[a-zA-Z][\w:.-]*)(?<attributes>(?:[^<>"']|"[^"]*"|'[^']*')*)>}m
      ATTRIBUTE = /(?<name>[^\s"'>\/=]+)(?:\s*=\s*(?:"(?<double>[^"]*)"|'(?<single>[^']*)'|(?<bare>[^\s>]+)))?/
      Element = Data.define(:name, :attributes, :dynamic, :start, :finish, :line)
      Attribute = Data.define(:value, :offset)
      UNNAMED_INPUTS = %w[hidden submit button reset image].freeze

      attr_reader :path

      def initialize(path, source)
        @path = path
        @source = source
        @ruby = +""
        @markup = +""
        last = 0
        source.scan(ERB) do
          match = Regexp.last_match
          text = source[last...match.begin(0)]
          @ruby << blank(text)
          @markup << text
          if [ "#", "%" ].include?(match[:flag])
            @ruby << blank(match[0])
          else
            @ruby << " " * (2 + match[:flag].to_s.size) << match[:code] << ";" << " " * (match[:close].size - 1)
          end
          @markup << match[0].gsub(/[^\n]/, "§")
          last = match.end(0)
        end
        @ruby << blank(source[last..])
        @markup << source[last..]
      end

      def findings
        scan_markup
        calls = Calls.new(self, Prism.parse(@ruby, partial_script: true).value)
        @ruby_regions = calls.regions
        @ruby_labels = calls.labels
        calls.findings + @elements.flat_map { |element| check_element(element) }
      end

      def label_region?(offset) = @label_regions.any? { |region| region.cover?(offset) }

      # Whether a <label for> names the id, or with suffix: an id that ends in it (user_email for :email).
      def label_for?(id, suffix: false) = @label_fors.include?(id) || (suffix && @label_fors.any? { |name| name.end_with?("_#{id}") })

      # The markup of a block written across ERB tags (<%= link_to … do %>…<% end %>), from the end
      # of the tag that opens it to the start of the tag that closes it; nil for a block inside one tag.
      def content(from, to)
        start = @source.index("%>", from)
        finish = @source.rindex("<%", to)
        @source[(start + 2)...finish] if start && finish && start + 2 <= finish && start < to
      end

      private
        def blank(text) = text.gsub(/[^\n]/, " ")

        def scan_markup
          @elements = []
          @regions = Hash.new { |regions, name| regions[name] = [] }
          open = Hash.new { |stacks, name| stacks[name] = [] }
          @markup.scan(ELEMENT) do
            match = Regexp.last_match
            next unless match[:name]

            name = match[:name].downcase
            if match[:close] == "/"
              start = open[name].pop
              @regions[name] << [ start, match.begin(0) ] if start
              next
            end
            attributes = {}
            dynamic = false
            base = match.begin(:attributes)
            match[:attributes].scan(ATTRIBUTE) do
              pair = Regexp.last_match
              key = pair[:name].downcase
              (dynamic = true) && next if key.include?("§")
              value = pair[:double] || pair[:single] || pair[:bare]
              value_offset = base + (pair.begin(:double) || pair.begin(:single) || pair.begin(:bare) || pair.begin(:name))
              attributes[key] = Attribute.new(value || true, value_offset)
            end
            element = Element.new(name, attributes, dynamic, match.begin(0), match.end(0), line_at(match.begin(0)))
            @elements << element
            open[name].push(element) if %w[label button a].include?(name) && !match[:attributes].end_with?("/")
          end
          @label_regions = @regions["label"].map { |open_element, close| open_element.finish...close }
          # A for written as one ERB tag is matched by its code: for="<%= f.field_id(:x) %>" names id: f.field_id(:x).
          @label_fors = @elements.filter_map do |element|
            attribute = element.attributes["for"] if element.name == "label"
            next unless attribute && attribute.value != true

            attribute.value.include?("§") ? @source[attribute.offset, attribute.value.size][/\A<%=\s*(.*?)\s*-?%>\z/m, 1] : attribute.value
          end.to_set
        end

        def value(element, name)
          attribute = element.attributes[name]
          attribute && attribute.value != true ? attribute.value : (attribute ? "" : nil)
        end

        def attribute_line(element, name) = element.attributes[name] ? line_at(element.attributes[name].offset) : element.line

        def check_element(element)
          found = []
          if (classes = element.attributes["class"]) && classes.value != true
            tokens = class_tokens(classes)
            name = element.name == "input" && %w[submit button reset image].include?(value(element, "type")) ? "submit" : element.name
            found.concat(check_classes(tokens, element: name))
          end
          found.concat(check_controller(value(element, "data-controller"), attribute_line(element, "data-controller"))) if element.attributes["data-controller"]
          if (action = value(element, "data-action"))
            found.concat(check_action(action, attribute_line(element, "data-action")))
            found << finding(attribute_line(element, "data-action"), :unload, "an unload listener keeps the page out of the back-forward cache; listen for pagehide") if action.match?(/(?:\A|\s)(?:before)?unload@window/)
          end
          found.concat(check_tabindex(value(element, "tabindex"), attribute_line(element, "tabindex"))) if element.attributes["tabindex"]
          found << finding(attribute_line(element, "onpaste"), :paste_blocked, "onpaste blocks pasting, which password managers and people with motor impairments need; let paste through") if value(element, "onpaste").to_s.match?(/return\s+false|preventDefault/)
          found << finding(element.line, :unload, "an unload listener keeps the page out of the back-forward cache; listen for pagehide") if element.attributes["onunload"]
          found << finding(attribute_line(element, "style"), :transition_all, "transition: all animates every property, layout ones too; name the properties") if value(element, "style").to_s.match?(/transition(?:-property)?\s*:\s*all\b/)
          found.concat(check_inline_hiding(value(element, "style"), attribute_line(element, "style"))) unless mailer?
          found.concat(check_widget(element.name, value(element, "role"), element.attributes.key?("popover"), element.line, slot: value(element, "data-slot")))
          found << html_lang(element.line) if element.name == "html" && !element.dynamic && !element.attributes.key?("lang")
          found << lazy_priority(element.line) if value(element, "loading") == "lazy" && value(element, "fetchpriority") == "high"
          found << finding(element.line, :rebuilt, "a hand-made <progress>; use lc_progress, or lc_meter for a measure", token: "progress") if element.name == "progress"
          found.concat(check_viewport(value(element, "content"), element.line)) if element.name == "meta" && value(element, "name") == "viewport"
          return found if element.dynamic

          found.concat(check_morph_id(element))
          found.concat(check_image(element)) if element.name == "img"
          found.concat(check_control(element)) if %w[input select textarea].include?(element.name)
          found.concat(check_icon_only(element)) if %w[button a].include?(element.name)
          found
        end

        def class_tokens(attribute)
          text = attribute.value
          offset = 0
          text.split(/(\s+)/).filter_map do |piece|
            at = line_at(attribute.offset + offset)
            offset += piece.size
            [ piece, at ] unless piece.strip.empty? || piece.include?("§")
          end
        end

        # A row marked for list motion (data-motion="added", or the kit's data-lc-motion) is matched through
        # a morph by its id: without one, the morph rewrites a deleted row into the next.
        MORPH_MARKERS = %w[data-motion data-lc-motion].freeze

        def check_morph_id(element)
          marker = MORPH_MARKERS.find { |name| element.attributes.key?(name) }
          return [] if marker.nil? || element.attributes.key?("id") || %w[html body].include?(element.name)

          [ finding(attribute_line(element, marker), :morph_without_id, "`#{marker}` marks a row that animates through a morph, and the row has no id; give it one (id=\"<%= dom_id(item) %>\"), so a morph keeps the row it means") ]
        end

        def check_image(element)
          found = []
          src = value(element, "src")
          found << finding(element.line, :img_alt, "<img> without alt; describe the image, or alt=\"\" for a decorative one", token: src) unless element.attributes.key?("alt")
          sized = (element.attributes.key?("width") && element.attributes.key?("height")) || value(element, "style").to_s.match?(/width.*height|height.*width/m) ||
            ClassChecks.sized?(value(element, "class").to_s.split)
          found << finding(element.line, :img_size, "<img> without width and height, so the page shifts as it loads; give its dimensions (lc_image does for an asset)", token: src) unless sized
          found
        end

        def check_control(element)
          type = value(element, "type")
          return [] if (element.name == "input" && UNNAMED_INPUTS.include?(type)) || element.attributes.key?("hidden") || value(element, "aria-hidden") == "true"

          found = []
          found << finding(element.line, :input_type, "<input> without type; give it one (text, email, …), so the keyboard and autofill fit") if element.name == "input" && type.nil?
          id = value(element, "id")
          labelled = label_region?(element.start) || @label_fors.include?(id) || %w[aria-label aria-labelledby title].any? { |key| element.attributes.key?(key) } ||
            @ruby_regions.any? { |region| region.cover?(element.start) } || (id && @ruby_labels.include?(id))
          kind = element.name == "input" ? "<input type=\"#{type || "text"}\">" : "<#{element.name}>"
          found + check_field(element.line, kind:, type: type || element.name, name: value(element, "name") || id, labelled:, placeholder: element.attributes.key?("placeholder"), autocomplete: element.attributes.key?("autocomplete"))
        end

        def check_icon_only(element)
          return [] if element.name == "a" && !element.attributes.key?("href")
          return [] if %w[aria-label aria-labelledby title].any? { |key| element.attributes.key?(key) }

          close = @regions[element.name].find { |start, _| start.equal?(element) }
          return [] unless close && icon_only?(@source[element.finish...close.last])

          [ unnamed_icon(element.line, "<#{element.name}>") ]
        end
    end

    # A script, line by line with its comments blanked.
    class Script
      include Lines
      include ClassChecks

      CLASS_LIST = /classList\.(?:add|remove|toggle)\(\s*((?:["'][^"']*["']\s*,?\s*)+)/

      def initialize(path, source)
        @path = path
        @source = source.gsub(%r{/\*.*?\*/}m) { |comment| comment.gsub(/[^\n]/, " ") }.gsub(%r{(?<![:"'`\\/])//[^\n]*}) { |comment| " " * comment.size }
      end

      def findings
        registers = @source.include?("registerDialog")
        @source.lines.each_with_index.flat_map do |text, index|
          line = index + 1
          found = []
          classes = text.scan(CLASS_LIST).flatten.flat_map { |list| list.scan(/["']([^"']*)["']/).flatten }
          found << finding(line, :hidden_class, "a hidden class: the kit's controls set their own display, which a class fights; set element.hidden") if classes.include?("hidden")
          found.concat(check_classes((classes - [ "hidden" ]).flat_map(&:split).map { |token| [ token, line ] }, element: "script"))
          classes.flat_map(&:split).grep(/\A(?:open|active|is-[\w-]+)\z/).uniq.each do |name|
            found << finding(line, :state_class, "`#{name}` is a state class the script writes; set an aria-* or data-* attribute and style it with a variant on that attribute", token: name)
          end
          text.scan(/setAttribute\(\s*["']data-controller["']\s*,\s*["']([^"']*)["']|dataset\.controller\s*=\s*["'`]([^"'`]*)|data-controller=\\?["']([^"'\\]*)/).flatten.compact.each { |value| found.concat(check_controller(value, line)) }
          text.scan(/data-action=\\?["']([^"'\\]*)/).flatten.each { |value| found.concat(check_action(value, line)) }
          found << finding(line, :unload, "an unload listener keeps the page out of the back-forward cache; listen for pagehide") if text.match?(/addEventListener\(\s*["']unload["']|\bonunload\s*=/)
          found << finding(line, :paste_blocked, "a paste listener that only prevents it blocks pasting, which password managers and people with motor impairments need; let paste through") if text.match?(/addEventListener\(\s*["']paste["']\s*,\s*\(?\w*\)?\s*=>\s*\{?\s*\w+\.preventDefault\(\)\s*;?\s*\}?\s*\)/)
          if (tab = text[/\.tabIndex\s*=\s*(\d+)/, 1] || text[/setAttribute\(\s*["']tabindex["']\s*,\s*["']?(\d+)/, 1])
            found.concat(check_tabindex(tab, line))
          end
          found << finding(line, :transition_all, "transition: all animates every property, layout ones too; name the properties") if text.match?(/transition(?:Property)?\s*=\s*["'`]all\b|(?<![\w-])transition-all(?![\w-])/) && classes.none?("transition-all")
          found.concat(rebuilt(text, line, registers))
          found.concat(viewport(text, line))
          found.concat(controller_lookup(text, line))
          found
        end
      end

      private
        MEDIA_QUERY = /matchMedia\(\s*(["'`])[^"'`]*?(width|prefers-reduced-motion)[^"'`]*\1\s*\)/
        WIDTH_TEST = /\b(?:innerWidth|clientWidth|viewport|width)\s*[<>]=?\s*(\d+)\b/

        # The phone breakpoint and the motion preference, which the viewport helper reads from the same
        # tokens the stylesheet's sm: and motion-reduce: variants use (and from data-motion on <html>).
        def viewport(text, line)
          found = text.to_enum(:scan, MEDIA_QUERY).map { [ Regexp.last_match(0), Regexp.last_match(2) ] }
          found << [ text[WIDTH_TEST], "width" ] if (width = text[WIDTH_TEST, 1]) && (width.to_i - Kit.phone_width).abs <= 1
          found.map do |match, kind|
            finding(line, :own_viewport, "`#{match}` reads the #{kind == "prefers-reduced-motion" ? "reduced-motion preference" : "viewport breakpoint"} in the script; import { atLeast, isAtLeast, isSheetViewport, PHONE_QUERY, prefersReducedMotion } from \"lostcoords/ui/helpers/viewport\", so JS and CSS agree on them", token: kind)
          end
        end

        # A controller the kit removed, looked up as getControllerForElementAndIdentifier(el, "lc-menu").
        def controller_lookup(text, line)
          text.scan(/getControllerForElementAndIdentifier\(.*?,\s*["']([\w-]+)["']\s*\)/).flatten.filter_map do |identifier|
            next unless (instead = Kit::REMOVED_CONTROLLERS[identifier])

            finding(line, :hand_wired, "`getControllerForElementAndIdentifier(…, \"#{identifier}\")` looks up a controller that no longer exists; #{instead}", token: identifier)
          end
        end

        def rebuilt(text, line, registers)
          {
            /navigator\.share\b/ => [ "navigator.share", "navigator.share: lc_share_button (or the kit's copy) shares with a fallback" ],
            /navigator\.clipboard\.write/ => [ "navigator.clipboard.write", "a clipboard write: lc_copy_button and delegateCopy copy with feedback" ],
            /new IntersectionObserver\b/ => [ "IntersectionObserver", "an IntersectionObserver: mark the element data-lc-in-view-watch (it gets data-lc-in-view and lc-in-view:enter / :leave events, from one shared observer), or render lc_reveal, lc_lazy_frame or lc_infinite_scroll, which use it" ],
            /localStorage.*theme|theme.*localStorage/i => [ "localStorage", "a theme kept in localStorage: lc_theme_switcher and setTheme keep it" ],
            /createElement\(\s*["']progress["']/ => [ "progress", "a hand-made <progress>: use lc_progress" ],
            /\.showModal\(\)/ => (registers ? nil : [ "showModal", "showModal() without registerDialog: the dialog never joins the kit's dismiss stack; open it with openDialog, or registerDialog it" ])
          }.filter_map { |pattern, (token, message)| finding(line, :rebuilt, message, token:) if message && text.match?(pattern) }
        end
    end

    # A stylesheet: each rule's resolved selectors and declarations, nesting followed.
    class Stylesheet
      include Lines

      Rule = Data.define(:selectors, :declarations, :line)
      STATE_CLASS = /\.(open|active|is-[\w-]+)(?![\w-])/

      def initialize(path, source, own: [])
        @path = path
        @source = source
        @own = own
      end

      # A scrollport clips both axes. A plain crop only warrants a warning where the
      # selector identifies a group of controls (images and ellipses use it too).
      def focus_clearance
        rules.filter_map do |rule|
          next if rule.declarations.any? { |key, value, _|
            (key.start_with?("padding") && value.include?("--lc-focus-clearance")) ||
              (key == "@apply" && value.match?(/\blc-(?:scroll-(?:x|y|room)|focus-ring-inset)\b/))
          }

          group = rule.selectors.any? { it.match?(/\b(?:form|fieldset|dialog|nav)\b|\[role=["']?(?:toolbar|menu|tablist|dialog)\b/) }
          clip = rule.declarations.find do |key, value, _|
            if key == "@apply"
              value.match?(/\boverflow(?:-[xy])?-(?:auto|scroll)\b/) || (group && value.match?(/\boverflow(?:-[xy])?-(?:hidden|clip)\b/))
            elsif key.match?(/\Aoverflow(?:-[xy]|-block|-inline)?\z/)
              value.match?(/\b(?:auto|scroll)\b/) || (group && value.match?(/\b(?:clip|hidden)\b/))
            end
          end
          next unless clip

          finding(clip.last, :focus_clearance, "A clipping container can cut off keyboard focus in `#{rule.selectors.first}`. Use lc-scroll-x or lc-scroll-y, reserve --lc-focus-clearance, or check inset rings", token: rule.selectors.first)
        end
      end

      def findings
        focus_clearance + rules.flat_map do |rule|
          found = rule.declarations.filter_map do |property, value, line|
            finding(line, :transition_all, "transition: all animates every property, layout ones too; name the properties") if property.match?(/\Atransition(?:-property)?\z/) && value.match?(/(?:\A|,)\s*all\b/)
          end
          found.concat(restated(rule))
          rule.selectors.flat_map { |selector| selector.scan(STATE_CLASS).flatten.uniq }.uniq.each do |name|
            found << finding(rule.line, :state_class, "`.#{name}` is a state class the app writes; state is an attribute (aria-expanded, data-open) and the rule is a variant or `[attribute]` selector on it", token: name)
          end
          # Setting a --lc-* variable is how to restyle; --_lc-* is rule 3's, and another custom
          # property the kit doesn't read changes nothing.
          restyled = rule.declarations.reject { |property, _, _| property.start_with?("--") }
          target = rule.selectors.find { |selector| kit_subject?(selector) }
          if target && restyled.any?
            found << finding(rule.line, :restyle, "`#{target}` sets #{restyled.map(&:first).uniq.join(", ")} on a kit component or its parts; set its --lc-* variables (the contract lists them), pass an option, or ask the kit for a variable")
          end
          found
        end
      end

      # Each rule's resolved selectors and declarations, outside @keyframes, @theme and the like.
      def rules = @rules ||= parse

      private
        # A custom property on :root, <html> or in an @theme block that the kit's theme sets to that one value already:
        # a second place to change it. Where the kit sets it differently in dark mode, the value is not its default.
        def restated(rule)
          return [] unless rule.selectors.all? { it.match?(/\A(?::root|html)\z/) }

          rule.declarations.filter_map do |property, value, line|
            next unless property.start_with?("--") && Kit.theme_tokens.key?(property) && Kit.theme_tokens[property] == Set[value.squish]

            finding(line, :restated_token, "`#{property}` is set to #{value.squish}, which is the kit's own value; delete it, and set the variable only where it differs", token: property)
          end
        end

        # A selector whose subject is a kit class or slot, or an attribute or pseudo-class alone ([aria-current="page"]) under one:
        # `.lc-nav-list [aria-current="page"]` styles the part the kit renders there.
        def kit_subject?(selector)
          *context, subject = StylesheetCheck.split(selector, by: :combinator).map { |compound| compound.gsub(/:(?:has|not)#{StylesheetCheck::PARENS}/, "") }
          kit = ->(text) { Kit.names_part?(text.to_s.gsub(/\.(lc-[\w-]+)/) { @own.include?(Regexp.last_match(1)) ? "" : Regexp.last_match(0) }) }
          kit.(subject) || (subject.to_s.match?(/\A(?:\[[^\]]*\]|::?[\w-]+(?:#{StylesheetCheck::PARENS})?)+\z/) && context.any? { |compound| kit.(compound) })
        end

        SKIPPED = /\A@(?:keyframes|-webkit-keyframes|font-face|property|utility|custom-variant|variant|counter-style|page)\b/

        def parse
          @rules = []
          stack = []
          buffer = +""
          start = nil
          quote = nil
          text = @source.gsub(%r{/\*.*?\*/}m) { |comment| comment.gsub(/[^\n]/, " ") }
          text.each_char.with_index do |char, index|
            if quote
              quote = nil if char == quote
              buffer << char
            elsif char == '"' || char == "'"
              quote = char
              start ||= index
              buffer << char
            elsif char == "{"
              prelude = buffer.strip
              parent = stack.last
              theme = prelude.match?(/\A@theme\b/) && parent.nil? # its variables are the page's, as :root's are
              stack.push({
                at: prelude.start_with?("@"),
                selectors: theme ? [ ":root" ] : (prelude.start_with?("@") ? parent&.dig(:selectors) : resolve(prelude, parent&.dig(:selectors))),
                skip: prelude.match?(SKIPPED) || parent&.dig(:skip),
                declarations: [],
                line: line_at(start || index)
              })
              buffer = +""
              start = nil
            elsif char == ";" || char == "}"
              declare(stack.last, buffer, start)
              buffer = +""
              start = nil
              if char == "}" && (frame = stack.pop) && frame[:selectors] && !frame[:skip] && frame[:declarations].any?
                @rules << Rule.new(frame[:selectors], frame[:declarations], frame[:line])
              end
            else
              start ||= index unless char.match?(/\s/)
              buffer << char
            end
          end
          @rules
        end

        def declare(frame, buffer, start)
          text = buffer.strip
          return if text.empty? || frame.nil?

          property, value = text.start_with?("@") ? [ text.split.first, text ] : text.split(":", 2)
          frame[:declarations] << [ property.strip, value.to_s.strip, line_at(start) ]
        end

        def resolve(prelude, parents)
          StylesheetCheck.split(prelude).flat_map do |selector|
            next [ selector ] unless parents

            parents.map { |parent| selector.include?("&") ? selector.gsub("&", parent) : "#{parent} #{selector}" }
          end
        end
    end
  end
end
