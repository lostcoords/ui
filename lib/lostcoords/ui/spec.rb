require "yaml"

module Lostcoords::Ui
  # spec/components/<component>.yml: a component's public surface as data that Ruby and Bun both read,
  # the source of Component's declarations for each component that has one (the DSL in its helper
  # file, for the rest). A file is the DSL's calls in order:
  #
  #   component: badge                 # the module's name, underscored
  #   needs: markup                    # markup: HTML alone (a case in spec/cases is required); omitted: it has behaviour
  #   cases: required                  # a component with behaviour whose markup the cases also hold every renderer to
  #   helpers: [lc_badge]              # omitted: lc_<component>
  #   classes: [lc-badge]              # each surface kind (Component::KINDS) is a list of names
  #   elements: [{ tags: [span], only: lc_badge }]   # Component#element: tags, option, via, only
  #   arguments: [{ name: content, doc: "…" }]
  #   options:
  #     - { name: tone, doc: "…", values: [default, primary] }
  #     - { name: busy, doc: "…", flag: true, only: lc_button }
  #   removed: [{ name: shape, value: rounded, instead: "use shape: :square", version: "0.24.0" }]
  #   deprecated: [...]                # the same, with the release that removes it
  #   pattern: { slug: tabs, title: Tabs }
  #   keyboard: [{ keys: [ArrowLeft], action: "…" }]
  #   aria: [{ name: "role=tablist", doc: "…" }]
  #   events:                          # Component#event; bubbles: is true, cancelable: and internal: false when left out
  #     - { name: "lc-tabs:change", doc: "…", detail: { value: "…" } }
  #
  # Neutral spellings for what only Ruby has. In values: and default:, a string is a symbol (a name
  # such as md or primary); `{ string: "1" }` is a String; `{ type: integer }` is a class (integer,
  # number, string or html); `{ range: [2, 3] }` a Range; a nested list a list. default: is the first
  # value when left out (`default: ~` for nil); `{ t: "lostcoords.ui.menu.label", with: { index: "%{index}" } }`
  # is the kit's translation of a key, looked up each time. only: names the helpers (or parts) that
  # take it. `bin/spec --dump <component>` writes a component's file from its DSL, once.
  module Spec
    extend self

    DIRECTORY = File.expand_path("../../../spec/components", __dir__)
    TYPES = { "integer" => Integer, "number" => Numeric, "string" => String, "hash" => Hash, "html" => ActiveSupport::SafeBuffer }.freeze

    # The component's file: an ejected copy's own (Ejected::SPECS in the app) or the kit's.
    def path(name)
      file = "#{name.to_s.demodulize.underscore}.yml"
      own = Ejected.spec_path(file) if name.to_s.start_with?("Lostcoords::Ui::Ejected::")
      own && File.file?(own) ? own : File.join(DIRECTORY, file)
    end

    def exist?(name) = File.file?(path(name))
    def names = Dir[File.join(DIRECTORY, "*.yml")].map { File.basename(it, ".yml") }.sort

    def read(name) = YAML.safe_load_file(path(name), aliases: false)

    # A removed option's value: a name is a symbol, and true and false stay themselves.
    def removed_value(value) = value.is_a?(String) ? value.to_sym : value

    # Declares what the file holds on component, which has none yet.
    def apply(component, data)
      surface = (Component::KINDS - %i[events]).to_h { |kind| [ kind, data[kind.to_s] ] }.compact
      helpers = data.key?("helpers") ? data["helpers"].map(&:to_sym) : [ :"lc_#{data.fetch('component')}" ]
      component.component(helpers:, **surface)
      component.needs = data["needs"]
      component.cases = data["cases"]
      Array(data["elements"]).each do |element|
        component.element(*element.fetch("tags"), option: element["option"]&.to_sym, via: element["via"], only: symbols(element["only"]))
      end
      Array(data["arguments"]).each { component.argument(it.fetch("name").to_sym, it.fetch("doc"), only: symbols(it["only"])) }
      Array(data["options"]).each { declare(component, it) }
      Array(data["removed"]).each { component.removed(it.fetch("name").to_sym, it.fetch("instead"), it.fetch("version"), value: removed_value(it["value"])) }
      Array(data["deprecated"]).each { component.deprecated(it.fetch("name").to_sym, it.fetch("instead"), it.fetch("version"), value: removed_value(it["value"])) }
      Array(data["events"]).each do |event|
        component.event(event.fetch("name"), event.fetch("doc"), detail: event.fetch("detail", {}).to_h { |key, doc| [ key.to_sym, doc ] },
          bubbles: event.fetch("bubbles", true), cancelable: event.fetch("cancelable", false), internal: event.fetch("internal", false))
      end
      component.pattern(*data["pattern"].values_at("slug", "title")) if data["pattern"]
      Array(data["keyboard"]).each { component.key(it.fetch("keys"), it.fetch("action")) }
      Array(data["aria"]).each { component.aria(it.fetch("name"), it.fetch("doc")) }
    end

    # The component's file, as bin/spec --dump writes it, from its declarations.
    def dump(component)
      surface = component.surface.except(:events).reject { |_, names| names.empty? }.transform_keys(&:to_s)
      data = {
        "component" => component.name.demodulize.underscore,
        "needs" => component.needs,
        "cases" => component.cases,
        "helpers" => (component.helpers.map(&:to_s) if component.helpers != [ :"lc_#{component.name.demodulize.underscore}" ]),
        **surface,
        "elements" => component.elements.map { { "tags" => it.tags, "option" => it.option&.to_s, "via" => it.via.presence, "only" => listed(it.only) }.compact },
        "arguments" => component.arguments.map { { "name" => it.name.to_s, "doc" => it.doc, "only" => listed(it.only) }.compact },
        "options" => component.options.map { dump_option(it) },
        "events" => component.events.map { dump_event(it) },
        "removed" => component.removals.map { { "name" => it.name.to_s, "value" => (it.value.is_a?(Symbol) ? it.value.to_s : it.value), "instead" => it.instead, "version" => it.version }.compact },
        "deprecated" => component.deprecations.map { { "name" => it.name.to_s, "value" => (it.value.is_a?(Symbol) ? it.value.to_s : it.value), "instead" => it.instead, "version" => it.version }.compact },
        "pattern" => (component.pattern && { "slug" => component.pattern.slug, "title" => component.pattern.title }),
        "keyboard" => component.keyboard.map { { "keys" => it.keys.map(&:to_s), "action" => it.action } },
        "aria" => component.aria.map { { "name" => it.name, "doc" => it.doc } }
      }.compact.reject { |key, value| key != "helpers" && value.respond_to?(:empty?) && value.empty? }
      "# #{component.name.demodulize.underscore}: the source of its options, parts and names (see lib/lostcoords/ui/spec.rb)\n" + YAML.dump(data).delete_prefix("---\n")
    end

    private
      def dump_event(event)
        { "name" => event.name, "doc" => event.doc, "detail" => event.detail.to_h { |key, doc| [ key.to_s, doc ] }.presence,
          "bubbles" => (false unless event.bubbles), "cancelable" => (true if event.cancelable), "internal" => (true if event.internal) }.compact
      end

      def symbols(value) = Array(value).map(&:to_sym)
      def listed(only) = only.map(&:to_s).presence

      def declare(component, data)
        name = data.fetch("name").to_sym
        only = symbols(data["only"])
        return component.flag(name, data.fetch("doc"), only: only.presence) if data["flag"]

        values = data["values"]&.map { decode(it) }
        options = { required: data["required"] || false, only: only.presence, allow_nil: data["allow_nil"] || false }
        options[:default] = decode_default(data["default"]) if data.key?("default")
        component.option(name, data.fetch("doc"), values, **options)
      end

      def decode(value)
        case value
        when String then value.to_sym
        when Array then value.map { decode(it) }
        when Hash then decode_tagged(value)
        else value
        end
      end

      def decode_default(value)
        return value.empty? ? {} : decode_tagged(value) if value.is_a?(Hash)

        decode(value)
      end

      def decode_tagged(tagged)
        case tagged.keys
        in [ "string" ] then tagged["string"]
        in [ "type" ] then TYPES.fetch(tagged["type"]) { raise ArgumentError, "Unknown type: #{tagged['type']}" }
        in [ "range" ] then Range.new(*tagged["range"])
        in [ "t" ] | [ "t", "with" ]
          key, with = tagged["t"], (tagged["with"] || {}).to_h { |name, text| [ name.to_sym, text ] }
          -> { Support.t(key, **with) }
        else raise ArgumentError, "Unknown spelling in a spec: #{tagged.inspect}"
        end
      end

      def dump_option(option)
        data = { "name" => option.name.to_s, "doc" => option.doc }
        if option.flag?
          data["flag"] = true
        else
          data["values"] = option.values.map { encode(it) } if option.values
          data["required"] = true if option.required
          data["allow_nil"] = true if option.allow_nil
          data["default"] = encode_default(option) unless option.required || option.default == option.values&.first
        end
        data["only"] = listed(option.only) if option.only.any?
        data
      end

      def encode(value)
        case value
        when Symbol then value.to_s
        when String then { "string" => value }
        when Class then { "type" => TYPES.key(value) || raise(ArgumentError, "Unknown type in a spec: #{value}") }
        when Range then { "range" => [ value.begin, value.end ] }
        when Array then value.map { encode(it) }
        when Hash then value.empty? ? {} : raise(ArgumentError, "No spelling for #{value.inspect} in a spec")
        when nil, true, false, Numeric then value
        else raise ArgumentError, "No spelling for #{value.inspect} in a spec"
        end
      end

      # A lambda default is read by running it with Support.t recording the key it asks for.
      def encode_default(option)
        return encode(option.default) unless option.default.respond_to?(:call)

        asked = []
        original = Support.method(:t)
        Support.define_singleton_method(:t) { |key, **with| asked << [ key, with ]; original.call(key, **with) }
        begin
          option.default.call
        ensure
          Support.define_singleton_method(:t, original)
        end
        raise ArgumentError, "default of #{option.name} must be one Support.t call to go in a spec" unless asked.one?

        key, with = asked.first
        { "t" => key, "with" => (with.transform_keys(&:to_s) if with.any?) }.compact
      end
  end
end
