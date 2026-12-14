require "yaml"

module Lostcoords::Ui
  # spec/components/<component>.yml: a component's public surface as data that Ruby and Bun both read,
  # the source of Component's declarations. A file is Component's declaring calls in order. Its style
  # is YAML.dump's (test/spec_test.rb holds each file to it):
  #
  #   component: badge                 # the module's name, underscored
  #   needs: markup                    # markup: HTML alone (a case in spec/cases is required); omitted: it has behaviour
  #   cases: required                  # a component with behaviour whose markup the cases also hold every renderer to
  #   renderers: [rails]               # omitted: rails and typescript, and a test holds it to packages/ui/jsx/components
  #   helpers: [lc_badge]              # omitted: lc_<component>
  #   classes: [lc-badge]              # each surface kind (Component::KINDS) is a list of names
  #   elements: [{ tags: [span], only: lc_badge }]   # Component#element: tags, option, via, only
  #   root: { class: lc-badge, slot: badge }   # the root element's class and data-slot (lc_root, lc_element)
  #   modifiers:                       # the classes its options add, in order: option, then as needed omit: (the value that adds
  #     - { option: shape, omit: square }   # nothing), when: (the only value that does), prefix:, name: (called that, not the value)
  #   arguments:                       # the helper's positional arguments in Ruby's order (test/spec_test.rb holds them to
  #                                    # its signature), then its block; type: is TypeScript's, required: true where Ruby's is
  #     - { name: url, doc: "…", type: string, required: true, only: lc_button_link_to }
  #   options:
  #     - { name: tone, doc: "…", values: [default, primary] }   # type: for an option with no values: and no flag, TypeScript's
  #     - { name: busy, doc: "…", flag: true, only: lc_button }
  #   removed: [{ name: shape, value: rounded, instead: "use shape: :square", version: "0.24.0" }]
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
  # take it.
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
      component.renderers = data["renderers"]
      Array(data["elements"]).each do |element|
        component.element(*element.fetch("tags"), option: element["option"]&.to_sym, via: element["via"], only: symbols(element["only"]))
      end
      component.root = data["root"]
      component.modifiers = Array(data["modifiers"])
      component.pieces = (data["pieces"] || {}).transform_keys(&:to_sym)
      component.derived = Array(data["derived"])
      Array(data["arguments"]).each { component.argument(it.fetch("name").to_sym, it.fetch("doc"), only: symbols(it["only"])) }
      Array(data["options"]).each { declare(component, it) }
      Array(data["removed"]).each { component.removed(it.fetch("name").to_sym, it.fetch("instead"), it.fetch("version"), value: removed_value(it["value"])) }
      Array(data["events"]).each do |event|
        component.event(event.fetch("name"), event.fetch("doc"), detail: event.fetch("detail", {}).to_h { |key, doc| [ key.to_sym, doc ] },
          bubbles: event.fetch("bubbles", true), cancelable: event.fetch("cancelable", false), internal: event.fetch("internal", false))
      end
      component.pattern(*data["pattern"].values_at("slug", "title")) if data["pattern"]
      Array(data["keyboard"]).each { component.key(it.fetch("keys"), it.fetch("action")) }
      Array(data["aria"]).each { component.aria(it.fetch("name"), it.fetch("doc")) }
    end

    private
      def symbols(value) = Array(value).map(&:to_sym)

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
  end
end
