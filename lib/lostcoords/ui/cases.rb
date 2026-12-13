require "yaml"
require "nokogiri"
require "active_support/testing/time_helpers"

module Lostcoords::Ui
  # spec/cases/<component>.yml: the inputs every markup implementation is held to, and
  # spec/cases/expected/<component>.<case>.html: the HTML each must write for them, normalized. Ruby
  # writes the expected files first (bin/spec --expected), since it is the
  # reference; the TypeScript renderer is held to the same files.
  #
  #   component: badge
  #   cases:
  #     - name: tone-primary           # kebab-case, unique in the file
  #       helper: lc_badge             # omitted: the component's first
  #       args: ["New"]                # positional arguments, before the options
  #       props: { tone: primary }     # the options and attributes, as the helper's keywords
  #       content: "Text or <b>HTML</b>"   # the block, or a list of nodes: strings and parts
  #       locale: ja                   # the locale it renders in (en when omitted)
  #       now: "2026-12-10T12:00:00Z"  # the moment "now" is, for a case that reads the clock
  #
  # A prop or argument that is markup the caller vouches for (a helper's HTML in another's option) is { html: "<b>x</b>" },
  # and a moment is { time: "2026-12-10T12:00:30Z" }.
  #
  # untested:                      # what no case can give yet, each with the reason (Cases.untested checks it):
  #   - { name: available_at, why: "takes a Time" }          # an option
  #   - { name: "slot:badge-label", why: "…" }               # a slot, "class:lc-x", "attribute:data-lc-x" or "controller:lc-x"
  #
  # A part of a compound component is a node of the block's content, called on its builder:
  #
  #   content:
  #     - { part: actions, props: { class: x }, content: "Undo" }
  #
  # A node may also call another helper, as a block does: a combobox inside a field is what the field's
  # content does, so the helper sees the field.
  #
  #   content:
  #     - { helper: lc_combobox, props: { id: x, choices: [a] } }
  #
  # Strings in props are strings, except where an option's values name them (Component checks and
  # turns those into symbols), so a renderer in another language needs no symbol. Random ids are
  # masked by Cases.normalize; give id: where a case should show it.
  module Cases
    extend self
    extend ActiveSupport::Testing::TimeHelpers

    DIRECTORY = File.expand_path("../../../spec/cases", __dir__)
    # spec/cases/normalize.yml: the void elements, the random ids and the pairs normalize.test.ts also runs.
    NORMALIZE = YAML.safe_load_file(File.join(DIRECTORY, "normalize.yml"), aliases: false).freeze
    VOID = NORMALIZE.fetch("void").freeze
    RANDOM = /\b(#{Regexp.union(NORMALIZE.dig("random", "prefixes")).source})-[A-Za-z0-9]{#{NORMALIZE.dig("random", "length")}}\b|\b(#{Regexp.union(NORMALIZE.dig("random", "counters")).source})-\d+(?!\d)/

    def path(component) = File.join(DIRECTORY, "#{component}.yml")
    def expected_path(component, name) = File.join(DIRECTORY, "expected", "#{component}.#{name}.html")
    def names = (Dir[File.join(DIRECTORY, "*.yml")].map { File.basename(it, ".yml") } - %w[normalize]).sort
    def read(component) = YAML.safe_load_file(path(component), aliases: false)

    # The names a component's cases leave out on purpose, each with the reason it has to give.
    def untested(file)
      Array(file["untested"]).map do |entry|
        raise ArgumentError, "untested: of #{file['component']} takes { name:, why: }, not #{entry.inspect}" unless entry.is_a?(Hash) && entry["name"].present? && entry["why"].to_s.strip.length > 10

        entry["name"].to_s
      end
    end

    # What the component declares (its classes, slots, data-lc-* attributes and controllers) that no case's expected HTML
    # holds, as "class:lc-x" and so on. A name that a browser spec asserts counts: a controller writes it at runtime.
    def unrendered(component, name)
      html = Dir[File.join(DIRECTORY, "expected", "#{name}.*.html")].sort.map { File.read(it) }.join("\n")
      surface = Component.named(name).surface
      used = html.scan(/ class=["']([^"']*)["']/).flatten.flat_map(&:split).to_set
      slots = html.scan(/ data-slot="([^"]*)"/).flatten.to_set
      controllers = html.scan(/ data-controller="([^"]*)"/).flatten.flat_map(&:split).to_set
      asserted = browser_specs
      [
        *surface[:classes].reject { used.include?(it) || asserted.include?(it) }.map { "class:#{it}" },
        *surface[:slots].reject { slots.include?(it) || asserted.include?(it) }.map { "slot:#{it}" },
        *surface[:attributes].reject { html.include?("#{it}=") || asserted.include?(it) }.map { "attribute:#{it}" },
        *surface[:controllers].reject { controllers.include?(it) || asserted.include?(it) }.map { "controller:#{it}" }
      ]
    end

    # What the browser asserts: the specs, and the interactions of the case files (test/browser/cases.spec.js runs those).
    def browser_specs = @browser_specs ||= [ *Dir[File.join(DIRECTORY, "../../test/browser/**/*.js")].map { File.read(it) }, *names.map { interactions(it).to_yaml } ].join("\n")

    # The interactions of a component's cases: [{ "name", "steps" }], as the case files write them.
    def interactions(component) = read(component).fetch("cases").flat_map { Array(it["interactions"]) }

    # The keys a component's interactions press.
    def keys_pressed(component) = interactions(component).flat_map { it.fetch("steps") }.filter_map { |step| step["press"].then { |press| press.is_a?(Hash) ? press["key"] : press } }

    # The expected files no case writes.
    def orphans
      cases = names.flat_map { |name| read(name).fetch("cases").map { expected_path(name, it["name"]) } }
      Dir[File.join(DIRECTORY, "expected", "*.html")] - cases
    end

    # bin/spec --expected: rewrites the expected HTML of the components' cases (every component's when none is given, which also removes the files no case writes).
    def write_expected(components = names)
      view = self.view
      orphans.each { File.delete(it) } if components == names
      components.flat_map do |component|
        read(component).fetch("cases").filter_map do |kase|
          path = expected_path(component, kase["name"])
          html = render(view, kase, component)
          next if File.exist?(path) && File.read(path) == html

          File.write(path, html)
          path
        end
      end
    end

    # bin/spec --cases: a starting file for the component, once.
    def write_skeleton(component)
      raise ArgumentError, "#{path(component)} exists: edit it" if File.exist?(path(component))

      File.write(path(component), "# #{component}: the inputs every markup implementation is held to (see lib/lostcoords/ui/cases.rb)\n" + YAML.dump(skeleton(view, component)).delete_prefix("---\n"))
      path(component)
    end

    # A view to render cases in: the dummy app's, with a request, as a page has.
    def view
      controller = ApplicationController.new
      controller.request = ActionDispatch::TestRequest.create
      controller.view_context
    end

    # The HTML a case writes through view's helper, normalized.
    def render(view, kase, component)
      helper = (kase["helper"] || Component.named(component).helpers.first).to_sym
      args = revive(Array(kase["args"]))
      props = symbolize(kase["props"] || {})
      content = kase["content"]
      at = kase["now"] ? Time.iso8601(kase["now"]) : nil
      html = I18n.with_locale((kase["locale"] || "en").to_sym) do
        run = lambda do
          if content.nil?
            view.public_send(helper, *args, **props)
          else
            view.public_send(helper, *args, **props) { |*builder| nodes(view, content, builder.first) }
          end
        end
        at ? travel_to(at, &run) : run.call
      end
      normalize(html.to_s)
    end

    # HTML as the cases hold it: elements one per line, indented by depth, attributes sorted and
    # double-quoted, text with its whitespace collapsed, no comments, void elements unclosed.
    def normalize(html)
      lines = []
      Nokogiri::HTML.fragment(html).children.each { walk(it, 0, lines) }
      lines.join("\n").gsub(RANDOM) { "#{$1 || $2}-RANDOM" } + "\n"
    end

    # What the cases of a component don't give: each option of each helper, and each value of it, as
    # "lc_badge tone: warning". An option an implementation takes must be in some case.
    def uncovered(owner, cases, untested = [])
      parts_uncovered(owner, cases, untested) + owner.helpers.flat_map do |helper|
        given = cases.select { (it["helper"] || owner.helpers.first.to_s) == helper.to_s }.map { it["props"] || {} }
        owner.options_for(helper).reject { it.required || untested.include?(it.name.to_s) }.flat_map do |option|
          seen = given.select { it.key?(option.name.to_s) }.map { it[option.name.to_s] }
          wanted = option.values ? option.values.reject { it == ActiveSupport::SafeBuffer } : [ nil ]
          wanted = [ true ] if option.flag?
          wanted.reject { |value| seen.any? { |got| value.nil? ? true : (value.is_a?(Class) ? got.is_a?(value) : got == (value.is_a?(Symbol) ? value.to_s : value.is_a?(Array) ? value.map(&:to_s) : value)) } }
            .map { |value| "#{helper} #{option.name}#{": #{value.inspect}" unless value.nil?}" }
        end
      end
    end

    # The options of the component's parts (a tab's panel, an item of a menu) no case gives to a part: a part is a node
    # { part: panel, props: … } anywhere in a case's content, and an option whose only: names it belongs to it.
    def parts_uncovered(owner, cases, untested)
      nodes = ->(content) { Array(content).grep(Hash).flat_map { |node| [ node, *nodes.(node["content"]) ] } }
      given = cases.flat_map { nodes.(it["content"]) }.select { it.key?("part") }.group_by { it["part"] }
      owner.options.flat_map do |option|
        option.only.map(&:to_s).reject { |only| owner.helpers.map(&:to_s).include?(only) }.filter_map do |part|
          next if option.required || untested.include?(option.name.to_s) || untested.include?("#{part}.#{option.name}")
          next unless given.key?(part)

          wanted = option.flag? ? [ true ] : (option.values || [ nil ]).reject { it == ActiveSupport::SafeBuffer }
          seen = given[part].map { it.fetch("props", {})[option.name.to_s] }
          missing = wanted.reject { |value| value.nil? ? seen.any? { !it.nil? } : seen.any? { |got| value.is_a?(Class) ? got.is_a?(value) : got == (value.is_a?(Symbol) ? value.to_s : value) } }
          "#{part} #{option.name}#{": #{missing.map(&:inspect).join(', ')}" if missing.any? && !missing.include?(nil)}" if missing.any?
        end
      end
    end

    # A starting file for a component, written by `bin/spec --cases <component>` once: a default case,
    # then cases that give every option each of its values (several options at once while the helper
    # accepts them, one at a time where it doesn't). Edit it: add parts, and a case for what the
    # skeleton can't guess.
    def skeleton(view, component)
      owner = Component.named(component)
      cases = owner.helpers.flat_map do |helper|
        base = { "helper" => (helper.to_s unless helper == owner.helpers.first), **sample_call(view, helper) }.compact
        taken = owner.options_for(helper)
        required = taken.select(&:required).to_h { [ it.name.to_s, sample(it, 0) ] }
        base["props"] = required if required.any?
        variants = taken.reject(&:required).flat_map { |option| samples(option).each_with_index.map { |value, index| [ index, option.name.to_s, value ] } }
        slots = variants.group_by(&:first).sort.map { |index, rows| rows.to_h { |_, name, value| [ name, value ] }.then { [ index, it ] } }
        made = [ named(base, "default", base["props"] || {}) ] + slots.flat_map { |index, props| workable(view, owner, helper, base, index, props) }
        helper == owner.helpers.first ? made : made.map { it.merge("name" => "#{helper.to_s.delete_prefix('lc_').tr('_', '-')}-#{it['name']}") }
      end
      JSON.parse({ "component" => component, "cases" => cases }.to_json)
    end

    private
      def named(base, name, props) = { "name" => name, **base.except("props"), "props" => props.presence }.compact

      def sample_call(view, helper)
        params = view.method(helper).parameters
        positional = params.select { |kind, _| %i[req opt].include?(kind) }.map(&:last)
        block = params.any? { |kind, _| kind == :block } && !(positional.include?(:content) && positional.include?(:url))
        wanted = ->(kind, name) { kind == :req || (kind == :opt && name == :url) || (kind == :opt && name == :content && !block) }
        args = params.select { |kind, name| %i[req opt].include?(kind) }.take_while { |kind, name| wanted.(kind, name) }.map { |_, name| sample_argument(name) }
        { "args" => args.presence, "content" => ("Sample" if block) }.compact
      end

      def sample_argument(name)
        { url: "/path", href: "/path", name: "plus", icon: "plus", id: "sample", title: "Sample" }.fetch(name, "Sample")
      end

      # One slot of the diagonal: every option at once, else each alone, so a combination the helper
      # refuses (elevated: with glass) costs a case rather than the value.
      def workable(view, owner, helper, base, index, props)
        label = props.map { |name, value| [ name.tr("_", "-"), value.is_a?(Hash) || value.is_a?(Array) ? nil : value.to_s.tr("_", "-").parameterize.presence ].compact.join("-") }.join("-").first(48).delete_suffix("-")
        whole = named(base, (label.presence || "values-#{index + 1}"), base.fetch("props", {}).merge(props))
        return [ whole ] if renders?(view, whole, owner)

        props.filter_map do |name, value|
          single = named(base, "#{name.tr('_', '-')}-#{value.is_a?(Hash) || value.is_a?(Array) ? 'value' : value.to_s.tr("_", "-").parameterize.presence || 'value'}", base.fetch("props", {}).merge(name => value))
          single if renders?(view, single, owner)
        end
      end

      def renders?(view, kase, owner)
        render(view, kase, owner.name.demodulize.underscore)
        true
      rescue ArgumentError, NoMethodError, KeyError, TypeError
        false
      end

      def samples(option)
        return [ true ] if option.flag?

        values = option.values&.map { |value| sample_value(value) }&.compact
        values.presence || [ fallback(option) ]
      end

      # An option that names no values: a hash for its attributes, a number beside a number, else text.
      def fallback(option)
        case option.default
        when Hash then { "data" => { "probe" => "1" } }
        when Integer, Float then option.default + 1
        when true, false then !option.default
        else "Sample"
        end
      end

      def sample(option, index) = samples(option)[index]

      def sample_value(value)
        case value
        when Symbol then value.to_s
        when Class then { Numeric => 2, Integer => 2, String => "Sample" }[value]
        when Array then value.map(&:to_s)
        else value
        end
      end

      # { html: "…" } is markup the caller vouches for, { time: "…" } a moment.
      def revive(value)
        case value
        when Hash
          if value.keys == [ "html" ] then ActiveSupport::SafeBuffer.new(value["html"])
          elsif value.keys == [ "time" ] then Time.iso8601(value["time"])
          else value.transform_values { revive(it) }
          end
        when Array then value.map { revive(it) }
        else value
        end
      end

      def marker?(value) = value.keys == [ "html" ] || value.keys == [ "time" ]

      def symbolize(value)
        case value
        when Hash then marker?(value) ? revive(value) : value.to_h { |key, inner| [ key.to_sym, symbolize(inner) ] }
        when Array then value.map { symbolize(it) }
        else value
        end
      end

      def nodes(view, content, builder)
        return view.raw(content) if content.is_a?(String)

        view.safe_join(Array(content).map do |node|
          next view.raw(node) if node.is_a?(String)

          args = Array(node["args"])
          props = symbolize(node["props"] || {})
          receiver, part = node.key?("helper") ? [ view, node["helper"].to_sym ] : [ builder, node.fetch("part").to_sym ]
          node["content"] ? receiver.public_send(part, *args, **props) { |*inner| nodes(view, node["content"], inner.first) } : receiver.public_send(part, *args, **props)
        end)
      end

      def walk(node, depth, lines)
        pad = "  " * depth
        case node
        when Nokogiri::XML::Element
          attributes = node.attribute_nodes.sort_by(&:name).map { %( #{it.name}="#{escape(it.value, true)}") }.join
          lines << "#{pad}<#{node.name}#{attributes}>"
          return if VOID.include?(node.name)

          node.children.each { walk(it, depth + 1, lines) }
          lines << "#{pad}</#{node.name}>"
        when Nokogiri::XML::Text
          text = node.text.gsub(/\s+/, " ").strip
          lines << "#{pad}#{escape(text, false)}" unless text.empty?
        end
      end

      def escape(text, attribute)
        text = text.gsub("&", "&amp;").gsub("<", "&lt;")
        attribute ? text.gsub('"', "&quot;") : text.gsub(">", "&gt;")
      end
  end
end
