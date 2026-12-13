require "json"

module Lostcoords::Ui
  # The TypeScript core's generated modules (packages/ui/html/generated), written by `bin/spec --generate`
  # and held current by a test. They read spec/components/*.yml, config/locales/*.yml and Html's tables, so
  # the validators the core runs are the ones Component#parse is:
  #
  #   specs.ts       each component's helpers and parts: the element their keywords land on, their options
  #                  (values, default, required, flag) and the removed and deprecated ones
  #   types.ts       one props type per helper, from the same data
  #   signatures.ts  each helper's positional arguments, from its Ruby signature
  #   html.ts        the attribute tables of Html and the vocabulary "did you mean" reads
  #   locales.ts     the kit's translations under lostcoords.ui, per locale
  #
  # packages/ui/check/generated/kit.ts is the data lc-check (the TSX ViewCheck) judges by: the contract's
  # names, the classes the helpers render, each component's classes, slots and look families, the theme's
  # tokens and the bare form controls.
  module Typescript
    extend self

    DIRECTORY = File.expand_path("../../../packages/ui/html/generated", __dir__)
    CHECK_DIRECTORY = File.expand_path("../../../packages/ui/check/generated", __dir__)
    HEADER = "// Written by bin/spec --generate from spec/ and config/locales: do not edit.\n"

    def files
      specs = Spec.names.to_h { [ it, Spec.read(it) ] }
      {
        "specs.ts" => specs_module(specs),
        "types.ts" => types_module(specs),
        "signatures.ts" => signatures_module(specs),
        "html.ts" => html_module,
        "locales.ts" => locales_module
      }.transform_keys { File.join(DIRECTORY, it) }.merge(File.join(CHECK_DIRECTORY, "kit.ts") => kit_module)
    end

    COMPONENTS = File.expand_path("../../../packages/ui/html/components", __dir__)

    # Whether the core has the component: its module lands only when its cases pass in `bun test packages/ui`.
    def ported?(component) = File.file?(File.join(COMPONENTS, "#{component.to_s.demodulize.underscore}.tsx"))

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

      STRINGS = %w[url href name icon id].freeze

      def types_module(specs)
        out = +"#{HEADER}import type { Attributes, Child } from \"../spec.ts\"\n"
        view = Cases.view
        specs.each do |name, data|
          helpers = Array(data["helpers"] || "lc_#{name}")
          takers(data).each do |taker|
            fields = Array(data["options"]).select { takes?(it, taker, helpers) }.map { field(it) }
            fields.unshift(*positional_fields(view, taker, data)) if helpers.include?(taker)
            out << "\n/** The options and attributes of #{taker}. */\nexport type #{type_name(taker, helpers)} = Attributes & {\n#{fields.join}}\n"
          end
        end
        out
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
          "  /** #{doc.presence || name} */\n  #{name}#{'?' if kind == :opt}: #{STRINGS.include?(name.to_s) ? 'string' : 'Child'}\n"
        end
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

        "unknown"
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
