require "lostcoords/ui/stylesheet_check"

module Lostcoords::Ui
  # Reads a built stylesheet, minified or not, and finds the motion that breaks the Motion guide
  # (https://ui.lostcoords.com/motion):
  #
  # - long_duration: a transition or animation over 400ms. A sheet (--lc-duration-sheet), a highlight
  #   (--lc-duration-highlight or a keyframe that changes only colour) and a loop (infinite) may be longer.
  # - literal_duration: a duration written as a number (200ms) where a duration token goes, so
  #   one setting, and data-motion, reach it.
  # - hover_fade_in: a :hover or :active rule changes a colour on an element whose transition covers
  #   it, and does not set transition-duration to 0s: the fill fades in, which reads as lag.
  # - linear: a transition, or an animation that doesn't loop, uses linear.
  # - ease_in: an animation that starts at opacity 0 (an enter) uses ease-in.
  # - reduced_motion: a moving keyframe or a named transition with a positive duration runs outside
  #   prefers-reduced-motion: no-preference and with no rule that stops it for reduced motion.
  # - forced_duration: animation-duration or transition-duration of 1ms or less with !important, a reset
  #   that doesn't stop motion started from JavaScript.
  # - guessed_cap: max-height animated to a length, which is almost never what the content measures.
  #
  # The rules of an app's own stylesheet are checked; the kit's layers are left out, and the kit's own
  # test checks them with their own allowances. An allowed finding that no rule needs any more is a
  # finding itself (stale_allow).
  #
  #   MotionCheck.new(css, allow: { "hover_fade_in:.panel:hover" => "a link's colour, read at a glance" }).findings
  #
  # An app checks its own with assert_lc_motion (lostcoords/ui/test/motion_assertions) or
  # bin/rails lostcoords_ui:check_motion, both through MotionCheck.for_app.
  class MotionCheck
    MAX_MS = 400
    # What the guide lets run longer than MAX_MS.
    LONG_TOKENS = %w[--lc-duration-sheet --lc-duration-sheet-exit --lc-duration-highlight --lc-duration-sheet --lc-duration-sheet-exit].freeze
    COLOUR_PROPERTIES = %w[color background background-color border-color outline-color fill stroke box-shadow text-decoration-color].freeze
    MOVING_PROPERTIES = %w[translate scale rotate transform height max-height].freeze
    TRANSITION_PROPERTIES = (MOVING_PROPERTIES + %w[width max-width inline-size block-size]).freeze
    COVERED = { "background" => %w[background background-color], "background-color" => %w[background background-color], "color" => %w[color] }.freeze

    FIXES = {
      long_duration: "use a duration token at 400ms or less (--lc-duration-row, --lc-duration-hover-out), or --lc-duration-sheet for a sheet and --lc-duration-highlight for a colour wash",
      literal_duration: "write the duration token that fits (var(--lc-duration-hover-out), or duration-(--lc-duration-hover-out) in Tailwind)",
      hover_fade_in: "set transition-duration: 0s on the :hover and :active rule (hover:duration-0 in Tailwind), so the fill is instant in and fades out",
      linear: "use var(--lc-ease-standard) for a move on screen, or var(--lc-ease-decelerate) for an enter; linear is for constant motion, a loop that is infinite",
      ease_in: "use var(--lc-ease-decelerate) for an enter; ease-in starts slow, which reads as lag",
      reduced_motion: "put movement under motion-safe or use motion-reduce to stop the animation or transition, keeping only colour and opacity fades",
      forced_duration: "drop the reset; stop each moving animation under prefers-reduced-motion: reduce and keep colour and opacity fades of 100ms or less",
      guessed_cap: "animate to a measured height in a custom property, or use interpolate-size: allow-keywords behind @supports",
      stale_allow: "delete it from the allowlist"
    }.freeze

    COSTS = {
      long_duration: "runs %s, over #{MAX_MS}ms, so a person waits on it",
      literal_duration: "writes its duration as %s, which no setting reaches",
      hover_fade_in: "fades its %s in on hover or press, which reads as lag",
      linear: "uses linear on %s, which only suits constant motion",
      ease_in: "uses ease-in on an enter (%s), which starts slow",
      reduced_motion: "moves with %s for a person who asked for reduced motion",
      forced_duration: "sets %s with !important, a reset that doesn't stop motion started from JavaScript",
      guessed_cap: "animates max-height to %s, a cap that is rarely the height of the content",
      stale_allow: "is allowed, but no rule in the stylesheet needs it any more"
    }.freeze

    Finding = Data.define(:kind, :selector, :detail, :at_rules) do
      def key = "#{kind}:#{selector}"

      def message
        where = at_rules.reject { |rule| rule.match?(/\A@layer (?:theme|base|components|utilities)\z/) }.join(" ")
        about = "`#{selector}`#{" in #{where}" unless where.empty?}"
        return "`#{selector}` #{COSTS.fetch(kind)}; #{FIXES.fetch(kind)}" if kind == :stale_allow

        "#{about} #{format(COSTS.fetch(kind), detail)}; #{FIXES.fetch(kind)} (allow: #{"motion:#{key}".inspect})"
      end

      alias_method :to_s, :message
    end

    Rule = Data.define(:selectors, :declarations, :at_rules) do
      def declared(property) = declarations.reverse.find { |name, _, _| name == property }
    end

    class << self
      # The findings in an app's stylesheet, less the kit's layers. Built as StylesheetCheck.for_app
      # builds it; allow: defaults to the "motion:" entries of config.lostcoords_ui.allow.
      def for_app(root:, path: nil, allow: Allow.for(:motion), components: Engine.config.lostcoords_ui.components)
        new(StylesheetCheck.css_for(root:, path:, components:), allow:, skip_kit: true)
      end

      # Splits at the top level of parentheses and quotes.
      def split(text, on)
        parts = [ +"" ]
        depth = 0
        quote = nil
        text.each_char do |char|
          if quote then quote = nil if char == quote
          elsif "\"'".include?(char) then quote = char
          elsif char == "(" then depth += 1
          elsif char == ")" then depth -= 1
          end
          if depth.zero? && quote.nil? && on.include?(char) then parts << +"" else parts.last << char end
        end
        parts.map(&:strip).reject(&:empty?)
      end
    end

    # allow: maps "kind:selector" (the key each finding prints) to the reason it may stay.
    def initialize(css, allow: {}, skip_kit: false)
      unexplained = allow.reject { |_, reason| reason.is_a?(String) && !reason.strip.empty? }.keys
      raise ArgumentError, "Give each allowed finding the reason it may stay: #{unexplained.join(", ")}" if unexplained.any?

      @allow = allow.transform_keys { |key| key.partition(":").then { |kind, _, selector| "#{kind}:#{StylesheetCheck.normalize(selector)}" } }
      @skip_kit = skip_kit
      @rules = []
      @keyframes = {}
      read(css.b.gsub(%r{/\*.*?\*/}m, ""), 0, [])
      @variables = @rules.select { |rule| rule.selectors.intersect?([ ":root", "html", ":root,:host" ]) || rule.selectors.include?(":host") }
        .flat_map { |rule| rule.declarations.select { |name, _, _| name.start_with?("--") } }.to_h { |name, value, _| [ name, value ] }
    end

    attr_reader :rules, :keyframes

    def findings
      found = []
      @rules.each do |rule|
        next if @skip_kit && StylesheetCheck.kit?(rule.at_rules)

        durations(rule, found)
        curves(rule, found)
        reduced(rule, found)
        forced(rule, found)
        caps(rule, found)
        hover(rule, found)
      end
      found = found.uniq
      needed = found.map(&:key).select { |key| @allow.key?(key) }
      kept = found.reject { |finding| @allow.key?(finding.key) }
      kept + (@allow.keys - needed).map { |key| Finding.new(kind: :stale_allow, selector: key, detail: nil, at_rules: []) }
    end

    private
      def finding(kind, rule, detail) = rule.selectors.map { |selector| Finding.new(kind:, selector:, detail:, at_rules: rule.at_rules) }

      # Each comma item of a transition or animation, as [raw, resolved] with var() followed.
      def items(rule, *properties)
        properties.filter_map { |property| rule.declared(property)&.[](1) }.flat_map { |value| self.class.split(value, ",") }
          .map { |item| [ item, resolve(item) ] }
      end

      def resolve(text, depth = 0)
        return text if depth > 6

        text.gsub(/var\(\s*(--[\w-]+)\s*(?:,\s*((?:[^()]|\([^()]*\))*))?\)/) do
          # Keep an unknown duration in its slot, so a delay or the next duration cannot take its place.
          value = @variables[$1] || $2
          value ? resolve(value, depth + 1) : $&
        end
      end

      def milliseconds(text) = text.scan(/(?<![\w.-])(-?\d*\.?\d+)(ms|s)(?![\w-])/).map { |number, unit| number.to_f * (unit == "s" ? 1000 : 1) }

      def words(item) = self.class.split(item, " ")

      # The durations of a shorthand's items, or of a longhand's.
      def timings(rule)
        transition = items(rule, "transition").map { |raw, resolved| [ raw, resolved, milliseconds(resolved).first ] }
        longhand = items(rule, "transition-duration", "animation-duration").map { |raw, resolved| [ raw, resolved, milliseconds(resolved).first ] }
        animation = items(rule, "animation").map { |raw, resolved| [ raw, resolved, milliseconds(resolved).first ] }
        [ transition, animation, longhand ]
      end

      def durations(rule, found)
        timings(rule).flatten(1).each do |raw, resolved, duration|
          next unless duration
          next if rule.declarations.any? { |name, _, important| important && name.end_with?("-duration") }

          looping = resolved.split.include?("infinite") || rule.declared("animation-iteration-count")&.[](1) == "infinite"
          tokened = LONG_TOKENS.any? { |name| raw.include?(name) }
          if duration > MAX_MS && !looping && !tokened && !colour_only?(resolved)
            found.concat finding(:long_duration, rule, raw.strip.then { |text| text.include?("var(") ? "#{text} (#{duration.round}ms)" : text })
          end
          found.concat finding(:literal_duration, rule, raw[/(?<![\w.-])-?\d*\.?\d+m?s(?![\w-])/]) if duration > 1 && !raw.include?("var(") && !looping && !rule.at_rules.include?("@layer utilities")
        end
      end

      # An animation whose keyframes change only colour: a highlight.
      def colour_only?(resolved)
        names = words(resolved).select { |word| @keyframes.key?(word) }
        names.any? && names.all? { |name| (properties = @keyframes[name].flat_map { |_, declarations| declarations.map(&:first) }).any? && properties.all? { |property| COLOUR_PROPERTIES.include?(property) || property.start_with?("--") } }
      end

      def curves(rule, found)
        transitions = items(rule, "transition", "transition-timing-function")
        transitions.each { |_, resolved| found.concat finding(:linear, rule, "a transition") if words(resolved.tr(",", " ")).include?("linear") }
        animations = items(rule, "animation", "animation-timing-function")
        animations.each do |raw, resolved|
          tokens = words(resolved)
          next if rule.declared("animation-timeline")
          next if tokens.include?("infinite") || rule.declared("animation-iteration-count")&.[](1) == "infinite"

          found.concat finding(:linear, rule, "an animation") if tokens.include?("linear")
          entering = tokens.any? { |word| (frames = @keyframes[word]) && frames.any? { |selector, declarations| %w[from 0%].include?(selector) && declarations.any? { |name, value, _| name == "opacity" && value.to_f.zero? } } }
          found.concat finding(:ease_in, rule, raw.strip) if entering && tokens.include?("ease-in")
        end
      end

      # Match compiled motion-reduce rules by selector. A grouped rule can protect one selector
      # and leave another running. The kit's app variant adds :where() to the original selector.
      def reduced_rules
        @reduced_rules ||= @rules.each_with_object(Hash.new { |hash, selector| hash[selector] = [] }) do |rule, index|
          device = rule.at_rules.any? { |at| at.match?(/prefers-reduced-motion:\s*reduce\b/) }
          rule.selectors.each do |selector|
            base = selector.sub(/\A(?:html|:root)\[data-motion=["']?(?:reduced|none)["']?\]\s*|:where\(html\[data-motion=["']?(?:reduced|none)["']?\] \*\)/, "")
            index[base] << rule if device || base != selector
          end
        end
      end

      def motion_safe?(rule) = rule.at_rules.any? { |at| at.match?(/prefers-reduced-motion:\s*no-preference\b/) }

      # A button can declare a transition at rest and put its only lift under motion-safe:hover.
      # Compare the same element and pseudo-element across states, keeping any unguarded change.
      def guarded_poses
        @guarded_poses ||= @rules.each_with_object({}) do |rule, index|
          rule.declarations.each do |property, _, _|
            next unless TRANSITION_PROPERTIES.include?(property)

            rule.selectors.each do |selector|
              key = [ without_state(selector), property ]
              index[key] = index.fetch(key, true) && motion_safe?(rule)
            end
          end
        end
      end

      def reduced(rule, found)
        return if motion_safe?(rule)
        return if rule.at_rules.include?("@layer utilities")

        items(rule, "animation").each do |_, resolved|
          tokens = words(resolved.tr(",", " "))
          next if tokens.include?("infinite") || tokens.include?("none")

          moving = tokens.filter_map { |word| word if (frames = @keyframes[word]) && frames.any? { |_, declarations| moves?(declarations) } }
          next if moving.empty?

          found.concat finding(:reduced_motion, rule, moving.join(", ")).reject { |item| reduced_rules[item.selector].any? { |other| stops_animation?(other) } }
        end
        properties, durations = transitions(rule)
        return unless properties && durations

        moving = properties.each_with_index.filter_map do |property, index|
          property if TRANSITION_PROPERTIES.include?(property) && durations[index % durations.size].to_f.positive?
        end
        return if moving.empty?

        rule.selectors.each do |selector|
          unguarded = moving.reject { |property| guarded_poses[[ without_state(selector), property ]] }
          next if unguarded.empty? || reduced_rules[selector].any? { |other| stops_transition?(other) }

          found << Finding.new(kind: :reduced_motion, selector:, detail: unguarded.join(", "), at_rules: rule.at_rules)
        end
      end

      def moves?(declarations)
        declarations.any? { |name, value, _| MOVING_PROPERTIES.include?(name) && value != "none" || name == "filter" && value.include?("blur") }
      end

      def stops_animation?(rule)
        rule.declarations.any? { |name, value, _| %w[animation animation-name].include?(name) && value.split.first == "none" }
      end

      # Shorthands reset both lists. A shorter duration list repeats. An unresolved token, a
      # calculation or a property supplied by another rule needs a browser to decide.
      def transitions(rule)
        properties = durations = nil
        rule.declarations.each do |name, value, _|
          next unless %w[transition transition-property transition-duration].include?(name)

          list = self.class.split(resolve(value), ",")
          next if list.empty?

          unless name == "transition-duration"
            properties = list.map { |item| words(item).find { |word| TRANSITION_PROPERTIES.include?(word) } || words(item).first }
          end
          next if name == "transition-property"

          durations = list.map do |item|
            time = words(item).find { |word| word.match?(/\A(?:\d*\.?\d+m?s|(?:calc|var)\()/) }
            milliseconds(time).first if time && !time.include?("(")
          end
        end
        [ properties, durations ]
      end

      def stops_transition?(rule)
        properties, durations = transitions(rule)
        durations&.all? { |ms| ms&.zero? } || properties&.none? { |property| property == "all" || TRANSITION_PROPERTIES.include?(property) }
      end

      def forced(rule, found)
        rule.declarations.each do |name, value, important|
          next unless important && %w[animation-duration transition-duration].include?(name)

          found.concat finding(:forced_duration, rule, "#{name}: #{value}") if milliseconds(value).any? { |ms| ms <= 1 } && !value.include?("var(")
        end
      end

      def caps(rule, found)
        properties = items(rule, "transition", "transition-property").flat_map { |_, resolved| words(resolved.tr(",", " ")) }
        found.concat finding(:guessed_cap, rule, "a transition") if properties.include?("max-height") && rule.declarations.none? { |name, _, _| name == "interpolate-size" }
      end

      # A :hover or :active rule that sets a colour, on an element a transition of that colour covers.
      def hover(rule, found)
        changed = rule.declarations.map(&:first).select { |name| COVERED.key?(name) }
        return if changed.empty? || instant?(rule)

        @transitioning ||= @rules.select { |base| base.declarations.any? { |name, _, _| name.start_with?("transition") } }

        rule.selectors.each do |selector|
          subject = selector.split(/[ >+~]/).last
          next unless subject&.match?(/:(?:hover|active)(?![\w-])/)

          covered = @transitioning.any? { |base| base.selectors.any? { |s| base_of?(s, selector) } && fades?(base, changed) }
          found.concat finding(:hover_fade_in, rule, changed.uniq.join(" and ")).select { |item| item.selector == selector } if covered
        end
      end

      # A rule is instant when it sets a zero duration itself, or a rule of the same selector does: the
      # minifier splits a colour with a fallback into rules of its own, and the duration stays in one.
      def instant?(rule)
        zero = ->(other) { (duration = other.declared("transition-duration")&.[](1) || other.declared("transition")&.[](1)) && milliseconds(resolve(duration)).first&.zero? }
        return true if zero.(rule)

        @rules.any? { |other| other.at_rules.all? { |at| rule.at_rules.include?(at) } && (rule.selectors - other.selectors).empty? && zero.(other) }
      end

      def without_state(text) = text.gsub(/:(?:hover|active|focus-visible|focus|where|is|not)\((?:[^()]|\([^()]*\))*\)|:(?:hover|active|focus-visible|focus|disabled|enabled)(?![\w-])|\[[^\]]*\]/, "")

      # Whether base is the selector of the element selector styles, without the :hover or :active, with the
      # same ancestors and a subset of its classes.
      def base_of?(base, selector)
        base_context, _, base_subject = without_state(base).rpartition(/[ >+~]/)
        context, _, subject = without_state(selector).rpartition(/[ >+~]/)
        return false if base_subject.empty? || base_subject.include?(":") || base_context != context

        (base_subject.scan(/[.#][\w-]+/) - subject.scan(/[.#][\w-]+/)).empty? && base_subject.scan(/\A[a-z][\w-]*/) == subject.scan(/\A[a-z][\w-]*/).first(base_subject.scan(/\A[a-z][\w-]*/).size)
      end

      # Whether the rule's transition carries any of the properties, over a duration above 0.
      def fades?(rule, properties)
        pairs = items(rule, "transition").map { |_, resolved| [ words(resolved).first, milliseconds(resolved).first ] }
        list = pairs.select { |name, ms| name && !ms&.zero? }.map(&:first)
        longhand = rule.declared("transition-property")&.[](1)
        if longhand
          duration = milliseconds(resolve(rule.declared("transition-duration")&.[](1).to_s))
          list += self.class.split(longhand, ",") unless duration.any? && duration.all?(&:zero?)
        end
        list.any? { |name| %w[all color colors background background-color].include?(name) && (name == "all" || name == "colors" || properties.any? { |property| COVERED[property].include?(name) } || name == "background-color" && properties.include?("background")) }
      end

      # The parser. Lightning CSS has flattened the nesting.
      def read(css, from, at_rules)
        position = from
        prelude = +""
        quote = nil
        depth = 0
        while position < css.length
          char = css[position]
          if quote
            quote = nil if char == quote
            prelude << char
          elsif "\"'".include?(char)
            quote = char
            prelude << char
          elsif char == "(" then depth += 1
                                 prelude << char
          elsif char == ")" then depth -= 1
                                 prelude << char
          elsif char == "{" && depth.zero?
            head = prelude.strip.gsub(/\s+/, " ").force_encoding(Encoding::UTF_8)
            body_end = block_end(css, position)
            body = css[(position + 1)...body_end]
            if head.match?(/\A@(?:-webkit-)?keyframes\s/)
              @keyframes[head.split(" ", 2).last.delete("\"'")] = frames(body)
            elsif head.start_with?("@") && !head.match?(/\A@(?:font-face|property|page|counter-style|font-feature-values|view-transition)/)
              read(body, 0, at_rules + [ head ])
            elsif !head.start_with?("@")
              @rules << Rule.new(selectors: self.class.split(head, ",").map { |selector| StylesheetCheck.normalize(selector) }, declarations: declarations(body), at_rules:)
            end
            position = body_end
            prelude = +""
          elsif char == ";" && depth.zero?
            prelude = +""
          elsif char == "}"
            return position
          else
            prelude << char
          end
          position += 1
        end
        position
      end

      def block_end(css, open)
        depth = 0
        quote = nil
        (open...css.length).each do |index|
          char = css[index]
          if quote then quote = nil if char == quote
          elsif "\"'".include?(char) then quote = char
          elsif char == "{" then depth += 1
          elsif char == "}"
            depth -= 1
            return index if depth.zero?
          end
        end
        css.length
      end

      def declarations(body)
        self.class.split(body, ";").filter_map do |text|
          name, _, value = text.partition(":")
          next if value.empty?

          important = value.match?(/!\s*important\s*\z/)
          [ name.strip.downcase, value.force_encoding(Encoding::UTF_8).sub(/\s*!\s*important\s*\z/, "").strip, important ]
        end
      end

      def frames(body)
        result = []
        position = 0
        while (open = body.index("{", position))
          close = block_end(body, open)
          self.class.split(body[position...open], ",").each { |selector| result << [ selector.downcase, declarations(body[(open + 1)...close]) ] }
          position = close + 1
        end
        result
      end
  end
end
