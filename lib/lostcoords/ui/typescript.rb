require "json"

module Lostcoords::Ui
  # The TypeScript core's generated modules (packages/ui/html/generated), written by `bin/spec`
  # and held current by a test. They read spec/components/*.yml, config/locales/*.yml and Html's tables, so
  # the validators the core runs are the ones Component#parse is:
  #
  #   specs.ts       each component's helpers and parts: the element their keywords land on, their options
  #                  (values, default, required, flag) and the removed and deprecated ones
  #   types.ts       one props type per helper, from the same data
  #   signatures.ts  each helper's positional arguments, from its Ruby signature
  #   html.ts        the attribute tables of Html and the vocabulary "did you mean" reads
  #   attributes.ts  the same tables as types: each element's attribute names and Rails' via: options, so a
  #                  props type admits exactly the attributes of the element it lands on
  #   icons.ts       IconName, the union of the vendored Heroicons
  #   locales.ts     the kit's translations under lostcoords.ui, per locale
  #
  # packages/ui/check/generated/kit.ts is the data lc-check (the TSX ViewCheck) judges by: the contract's
  # names, the classes the helpers render, each component's classes, slots and look families, the theme's
  # tokens and the bare form controls.
  module Typescript
    extend self

    DIRECTORY = File.expand_path("../../../packages/ui/html/generated", __dir__)
    CHECK_DIRECTORY = File.expand_path("../../../packages/ui/check/generated", __dir__)
    HEADER = "// Written by bin/spec from spec/ and config/locales: do not edit.\n"

    def files
      specs = Spec.names.to_h { [ it, Spec.read(it) ] }
      {
        "specs.ts" => specs_module(specs),
        "types.ts" => types_module(specs),
        "signatures.ts" => signatures_module(specs),
        "html.ts" => html_module,
        "tables.ts" => tables_module,
        "attributes.ts" => attributes_module,
        "icons.ts" => icons_module,
        "locales.ts" => locales_module
      }.transform_keys { File.join(DIRECTORY, it) }.merge(File.join(CHECK_DIRECTORY, "kit.ts") => kit_module)
    end

    COMPONENTS = File.expand_path("../../../packages/ui/html/components", __dir__)

    # Whether the core has the component: its module lands only when its cases pass in `bun test packages/ui`.
    def ported?(component) = File.file?(File.join(COMPONENTS, "#{component.to_s.demodulize.underscore}.tsx"))

    # The JSX component a helper is, and the prop an option is: lc_button_link_to is LcButtonLinkTo and
    # icon_position is iconPosition. The docs' TSX tab and the component generator both call these, so
    # one spelling is taught and written.
    def component_name(helper) = helper.to_s.split("_").map(&:capitalize).join
    def prop_name(option) = option.to_s.gsub(/_(\w)/) { $1.upcase }

    # The helpers the TypeScript core has a component for.
    def component_helpers = Component.all.select { ported?(it.name) }.flat_map { it.helpers.map(&:to_s) }

    # The renderers that write a helper's markup, as api.json lists them.
    def renderers(helper)
      owner = Component.for(helper)
      [ "rails", *("typescript" if owner && ported?(owner.name)) ]
    end

    def write = files.each { |path, content| FileUtils.mkdir_p(File.dirname(path)); File.write(path, content) }
    def current? = files.all? { |path, content| File.file?(path) && File.read(path) == content }

    # Each taker of a component: its helpers, and every part named in an only:.
    def takers(data)
      helpers = Array(data["helpers"] || "lc_#{data['component']}")
      parts = %w[options arguments elements].flat_map { |key| Array(data[key]).flat_map { Array(it["only"]) } }.uniq - helpers
      helpers + parts
    end

    def takes?(declared, taker, helpers) = Array(declared["only"]).include?(taker) || (Array(declared["only"]).empty? && helpers.include?(taker))

    private
      # One entry to a line, so a change to one component is a one-line diff.
      def lines(body) = "{\n#{body.map { |key, value| "  #{JSON.generate(key)}: #{JSON.generate(value)}," }.join("\n")}\n}"

      def specs_module(specs)
        body = specs.map do |name, data|
          helpers = Array(data["helpers"] || "lc_#{name}")
          takers = takers(data).to_h do |taker|
            elements = Array(data["elements"]).select { takes?(it, taker, helpers) }
            element = elements.any? ? { tags: elements.flat_map { it["tags"] }.uniq, option: elements.filter_map { it["option"] }.first, via: elements.flat_map { Array(it["via"]) }.uniq } : nil
            options = Array(data["options"]).select { takes?(it, taker, helpers) }.map { option_data(it) }
            [ taker, { element:, options: } ]
          end
          retired = ->(key) { Array(data[key]).map { { name: it["name"], value: it["value"], instead: it["instead"], version: it["version"] }.compact } }
          [ name, { helpers:, takers:, removed: retired.("removed"), deprecated: retired.("deprecated") } ]
        end.to_h
        "#{HEADER}import type { ComponentSpec } from \"../spec.ts\"\n\nexport const specs: Record<string, ComponentSpec> = #{lines(body)}\n"
      end

      def option_data(option)
        values = option["values"]
        flag = option["flag"] || false
        data = { name: option["name"] }
        data[:flag] = true if flag
        data[:required] = true if option["required"]
        data[:allowNil] = true if option["allow_nil"]
        data[:values] = values.map { value(it) } if values && !flag
        unless option["required"]
          default = option.key?("default") ? option["default"] : (flag ? false : values&.first)
          data[:default] = default.is_a?(Hash) && default.key?("t") ? { t: default["t"], with: default["with"] }.compact : value(default)
        end
        data
      end

      def value(value)
        case value
        when Hash
          return value["string"] if value.key?("string")
          return { type: value["type"] } if value.key?("type")
          return { range: value["range"] } if value.key?("range")

          value
        when Array then value.map { value(it) }
        else value
        end
      end

      # An option or argument no values: list types, by its name.
      NAMED_TYPES = {
        "icon" => "IconName",
        "available_at" => "Date",
        "url" => "string", "href" => "string", "name" => "string", "id" => "string", "src" => "string",
        "as" => "string", "color" => "string", "waiting_label" => "string", "placeholder" => "string",
        "transition_name" => "string", "storage_key" => "string", "initials" => "string",
        "label" => "Child", "hint" => "Child", "error" => "Child", "title" => "Child", "subtitle" => "Child",
        "key" => "string", "value" => "unknown", "tooltip" => "Child", "leading" => "Child", "trailing" => "Child", "detail" => "Child",
        "legend" => "Child", "empty" => "Child", "text" => "Child", "message" => "Child"
      }.freeze

      def named_type(name)
        NAMED_TYPES.fetch(name) { name.end_with?("_label") ? "Child" : name.end_with?("_param", "_name") ? "string" : "unknown" }
      end

      # Arguments the Ruby helper takes with a default only so a block can stand in for them: a link needs its url.
      REQUIRED_ARGUMENTS = %w[url].freeze

      def types_module(specs)
        out = +"#{HEADER}import type { Attributes, Child, ElementAttributes } from \"../spec.ts\"\nimport type { IconName } from \"./icons.ts\"\n"
        view = Cases.view
        specs.each do |name, data|
          helpers = Array(data["helpers"] || "lc_#{name}")
          takers(data).each do |taker|
            fields = Array(data["options"]).select { takes?(it, taker, helpers) }.map { field(it) }
            fields.unshift(*(helpers.include?(taker) ? positional_fields(view, taker, data) : part_fields(data, taker)))
            element = Array(data["elements"]).select { takes?(it, taker, helpers) }
            out << "\n/** The options and attributes of #{taker}. */\nexport type #{type_name(taker, helpers)} = #{attributes_type(element, specs, Array(data["options"]))} & {\n#{fields.join}}\n"
          end
        end
        out
      end

      # The attributes a taker's element takes beside its options, as ElementAttributes<tags, Rails via: helpers,
      # names of the kit helpers' options> and those options typed (Partial of the kit helper's props): any attribute
      # of the element, and data-, aria- and hx- ones.
      def attributes_type(elements, specs, options)
        return "Attributes" if elements.empty?

        tags, via, extra = attribute_sources(elements, specs, options)
        arguments = [ tags, via, extra ].map { |names| names.empty? ? "never" : names.map { it == :any ? "string" : JSON.generate(it) }.join(" | ") }
        arguments.pop while arguments.last == "never"
        kit = elements.flat_map { Array(it["via"]) }.uniq.grep(/\Alc_/).map { " & Partial<#{type_name(it, [ it ])}>" }.join
        "ElementAttributes<#{arguments.join(', ')}>#{kit}"
      end

      # [tags, via, extra]: what Html.attribute? and Component#attribute? let through, as names. A kit helper in
      # via: adds its own options and its own element's attributes.
      def attribute_sources(elements, specs, options, seen = [])
        tags = elements.flat_map { |element| element["tags"] + (element["option"] ? option_tags(options, element["option"]) : []) }.uniq
        via = elements.flat_map { Array(it["via"]) }.uniq
        extra = []
        via.grep(/\Alc_/).each do |helper|
          next if seen.include?(helper)

          owner = specs.values.find { Array(it["helpers"] || "lc_#{it['component']}").include?(helper) } or next
          helpers = Array(owner["helpers"] || "lc_#{owner['component']}")
          extra.concat(Array(owner["options"]).select { takes?(it, helper, helpers) }.map { it["name"] })
          inner = attribute_sources(Array(owner["elements"]).select { takes?(it, helper, helpers) }, specs, Array(owner["options"]), seen + [ helper ])
          tags |= inner[0]
          via |= inner[1]
          extra.concat(inner[2])
        end
        [ tags.include?(:any) ? [ :any ] : tags, via.grep_v(/\Alc_/), extra.uniq.sort ]
      end

      # The elements an as: option can name: its values, or any element when it takes a free string.
      def option_tags(options, name)
        values = options.find { it["name"] == name }&.dig("values")
        values ? values.grep(String) : [ :any ]
      end

      def type_name(taker, helpers)
        pascal = ->(name) { name.delete_prefix("lc_").split("_").map(&:capitalize).join }
        helpers.include?(taker) ? "#{pascal.(taker)}Props" : "#{pascal.(helpers.first)}#{pascal.(taker)}PartProps"
      end

      # What a helper takes before its options, but for the content, which is the function's second argument.
      def positional_fields(view, helper, data)
        docs = Array(data["arguments"]).to_h { [ it["name"], it["doc"] ] }
        view.method(helper).parameters.select { |kind, name| %i[req opt].include?(kind) && name != :content }.map do |kind, name|
          doc = docs[name.to_s].to_s.gsub("*/", "* /").gsub(/\s+/, " ")
          optional = kind == :opt && REQUIRED_ARGUMENTS.exclude?(name.to_s)
          type = NAMED_TYPES.fetch(name.to_s, "Child")
          "  /** #{doc.presence || name} */\n  #{name}#{'?' if optional}: #{type}\n"
        end
      end

      # The positional arguments of a part, named as props: tabs.panel("One") is panel({ label: "One" }). The spec
      # names them (arguments with only:), the Ruby builder says which are optional: the part's method, or for a
      # menu's, the DockMenu's.
      def part_fields(data, part)
        method = builder_method(data["component"], part)
        parameters = method ? method.parameters.to_h { |kind, name| [ name.to_s, kind ] } : {}
        Array(data["arguments"]).select { Array(it["only"]).include?(part) && %w[attributes block].exclude?(it["name"]) }.map do |argument|
          name = argument["name"]
          doc = argument["doc"].to_s.gsub("*/", "* /").gsub(/\s+/, " ")
          "  /** #{doc} */\n  #{name}#{'?' if parameters[name] == :opt}: #{NAMED_TYPES.fetch(name, 'Child')}\n"
        end
      end

      # The Ruby builder method of a part, in lib/lostcoords/ui/parts.rb; a menu_action is DockMenu's action.
      def builder_method(component, part)
        klass = Parts.const_get(component.camelize, false) if Parts.const_defined?(component.camelize, false)
        klass, part = Parts::DockMenu, "action" if part == "menu_action"
        klass.instance_method(part) if klass && klass.method_defined?(part)
      end

      def field(option)
        doc = option["doc"].to_s.gsub("*/", "* /").gsub(/\s+/, " ")
        "  /** #{doc} */\n  #{option['name']}#{'?' unless option['required']}: #{ts_type(option)}\n"
      end

      def ts_type(option)
        return "boolean" if option["flag"]

        values = option["values"]
        if values
          types = values.map { value_type(it) }.uniq
          types << "null" if option["allow_nil"] || (option.key?("default") && option["default"].nil?)
          return types.join(" | ")
        end
        default = option["default"]
        return "Attributes" if default == {} || option["name"].end_with?("_attributes")
        return "number" if default.is_a?(Numeric)

        named_type(option["name"])
      end

      def value_type(value)
        case value
        when Hash
          return "string" if value.key?("string")
          return "number" if value.key?("range")

          { "integer" => "number", "number" => "number", "string" => "string", "hash" => "Attributes", "html" => "Child" }.fetch(value["type"], "unknown")
        when Array then "readonly [#{value.map { value_type(it) }.join(', ')}]"
        when String then JSON.generate(value)
        else value.inspect
        end
      end

      # The positional arguments of each helper, from its Ruby signature, in order.
      def signatures_module(specs)
        view = Cases.view
        body = specs.keys.sort.flat_map { |name| Component.named(name).helpers }.to_h do |helper|
          [ helper.to_s, view.method(helper).parameters.select { |kind, _| %i[req opt].include?(kind) }.map { |_, name| name.to_s } ]
        end
        "#{HEADER}/** The positional arguments of each helper, in Ruby's order: the first of lc_button_link_to is its content, the second its url. */\nexport const signatures: Record<string, readonly string[]> = #{lines(body)}\n"
      end

      def icons_module
        names = Icons.catalog.values.flat_map(&:keys).uniq.sort
        "#{HEADER}/** A vendored Heroicon, in every set (outline, solid, mini and micro). */\nexport type IconName =\n#{names.map { "  | #{JSON.generate(it)}" }.join("\n")}\n"
      end

      # Each element's attribute names as types, the same tables as html.ts: a props type draws on them.
      def attributes_module
        elements = Component::Html::ELEMENTS.transform_values { it.to_a.sort }
        union = ->(names) { names.empty? ? "never" : names.map { JSON.generate(it) }.join(" | ") }
        global = Component::Html::GLOBAL + Component::Html::EVENTS + %w[data aria]
        <<~TS
          #{HEADER}/** The attributes any element takes. */
          export type GlobalAttribute = #{union.(global.sort)}

          /** The attributes of each element, beside the global ones. */
          export type ElementAttribute = {
          #{elements.sort.map { |tag, names| "  #{JSON.generate(tag)}: #{union.(names)}" }.join("\n")}
          }

          /** The options of the Rails helpers a component passes through to, such as button_to's. */
          export type ViaOption = {
          #{Component::Html::VIA.sort.map { |name, names| "  #{JSON.generate(name)}: #{union.(names.to_a.sort)}" }.join("\n")}
          }
        TS
      end

      # The lists Ruby and TypeScript share, from spec/cases/normalize.yml and spec/attributes.yml,
      # and Rails' boolean attributes, read from ActionView.
      def tables_module
        attributes = YAML.safe_load_file(File.expand_path("../../../spec/attributes.yml", __dir__), aliases: false)
        random = Cases::NORMALIZE.fetch("random")
        <<~TS
          #{HEADER}export const voidElements: ReadonlySet<string> = new Set(#{JSON.generate(Cases::NORMALIZE.fetch("void"))})
          /** The prefixes of the ids Rails draws at random, and how many letters or digits follow. */
          export const randomIds = { prefixes: #{JSON.generate(random.fetch("prefixes"))}, length: #{random.fetch("length")} }
          export const tokenLists: readonly (readonly [string, string])[] = #{JSON.generate(attributes.fetch("token_lists"))}
          export const additiveAttributes: ReadonlySet<string> = new Set(#{JSON.generate(attributes.fetch("additive"))})
          /** Rails' boolean attributes: true writes name="name", false writes nothing. */
          export const booleanAttributes: ReadonlySet<string> = new Set(#{JSON.generate(ActionView::Helpers::TagHelper::BOOLEAN_ATTRIBUTES.map(&:to_s).sort)})
        TS
      end

      def html_module
        elements = Component::Html::ELEMENTS.transform_values { it.to_a.sort }
        <<~TS
          #{HEADER}export const globalAttributes = new Set(#{JSON.generate((Component::Html::GLOBAL + Component::Html::EVENTS + %w[data aria]).sort)})
          export const elementAttributes: Record<string, ReadonlySet<string>> = Object.fromEntries(
            Object.entries(#{JSON.generate(elements)}).map(([tag, names]) => [tag, new Set(names)]),
          )
          export const viaOptions: Record<string, ReadonlySet<string>> = Object.fromEntries(
            Object.entries(#{JSON.generate(Component::Html::VIA.transform_values { it.to_a.sort })}).map(([name, names]) => [name, new Set(names)]),
          )
          export const ariaNames = new Set(#{JSON.generate(Component::Html::ARIA.to_a.sort)})
          export const vocabulary: readonly (readonly string[])[] = #{JSON.generate(Component::Html::VOCABULARY.map { |group| group.map(&:to_s) })}
        TS
      end

      # What ViewCheck reads from the installed kit, as the TSX check needs it (see ViewCheck::Kit).
      def kit_module
        require "lostcoords/ui/view_check"
        kit = ViewCheck::Kit
        components = Spec.names.sort.to_h do |name|
          component = Component.named(name)
          [ name, { helpers: component.helpers.map(&:to_s), classes: component.surface[:classes], slots: component.surface[:slots],
                    controllers: component.surface[:controllers], looks: (kit.looks[component] || []).map(&:to_s).sort } ]
        end
        data = {
          contract: Contract.to_h.slice(*Component::KINDS).transform_values(&:sort),
          rendered: kit.rendered_classes.to_a.sort,
          components:,
          theme: kit.theme_tokens.sort.to_h { |name, values| [ name, values.to_a.sort ] },
          phoneWidth: kit.phone_width,
          bareControls: kit.bare_controls.map(&:to_s).sort,
          autocompleteDefaults: kit.autocomplete_defaults.to_a.sort
        }
        "#{HEADER}export const kit = #{JSON.pretty_generate(data)} as const\n"
      end

      def locales_module
        locales = Dir[File.expand_path("../../../config/locales/*.yml", __dir__)].sort.to_h do |path|
          data = YAML.safe_load_file(path)
          locale = data.keys.first
          [ locale, data.dig(locale, "lostcoords", "ui") ]
        end
        "#{HEADER}export type Messages = { [key: string]: string | Messages }\n\nexport const locales: Record<string, Messages> = #{JSON.pretty_generate(locales)}\n"
      end
  end
end
