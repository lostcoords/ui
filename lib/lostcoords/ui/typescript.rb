require "json"
require "lostcoords/ui/cases"

module Lostcoords::Ui
  # The TypeScript core's generated modules (packages/ui/jsx/generated), written by `bin/spec`
  # and held current by a test. They read spec/components/*.yml, config/locales/*.yml and Html's tables, so
  # the validators the core runs are the ones Component#parse is:
  #
  #   specs.ts       each component's helpers and parts: the element their keywords land on, their options
  #                  (values, default, required, flag) and the removed ones
  #   types.ts       one props type per helper, from the same data
  #   html.ts        the attribute tables of Html as `as const` arrays, the vocabulary "did you mean" reads and the
  #                  types derived from them: each element's attribute names and Rails' via: options, so a props type
  #                  admits exactly the attributes of the element it lands on
  #   tables.ts      the lists both languages share (spec/attributes.yml, spec/cases/normalize.yml)
  #
  # packages/ui/locales/index.ts is the kit's translations under lostcoords.ui, a pack per locale.
  #
  # packages/ui/check/generated/kit.ts is the data lc-check (the TSX ViewCheck) judges by: the contract's
  # names, the classes the helpers render, each component's classes, slots and look families, the theme's
  # tokens and the bare form controls.
  module Typescript
    extend self

    DIRECTORY = File.expand_path("../../../packages/ui/jsx/generated", __dir__)
    CHECK_DIRECTORY = File.expand_path("../../../packages/ui/check/generated", __dir__)
    HEADER = "// Written by bin/spec from spec/ and config/locales: do not edit.\n"

    def files
      specs = Spec.names.to_h { [ it, Spec.read(it) ] }
      {
        "specs.ts" => specs_module(specs),
        "types.ts" => types_module(specs),
        "html.ts" => html_module,
        "tables.ts" => tables_module
      }.transform_keys { File.join(DIRECTORY, it) }.merge(File.join(CHECK_DIRECTORY, "kit.ts") => kit_module, File.join(CHECK_DIRECTORY, "findings.ts") => findings_module, LOCALES_FILE => locales_module)
    end

    COMPONENTS = File.expand_path("../../../packages/ui/jsx/components", __dir__)
    LOCALES_FILE = File.expand_path("../../../packages/ui/locales/index.ts", __dir__)

    # The JSX component a helper is, and the prop an option is: lc_button_link_to is LcButtonLinkTo and
    # icon_position is iconPosition. The docs' TSX tab and the component generator both call these, so
    # one spelling is taught and written.
    def component_name(helper) = helper.to_s.split("_").map(&:capitalize).join
    def prop_name(option) = option.to_s.gsub(/_(\w)/) { $1.upcase }

    # The helpers the TypeScript core has a component for.
    def component_helpers = Component.all.select { it.renderers.include?("typescript") }.flat_map { it.helpers.map(&:to_s) }

    # The renderers that write a helper's markup, as api.json lists them: what its spec file declares.
    def renderers(helper) = Component.for(helper)&.renderers || %w[rails]

    def write = files.each { |path, content| FileUtils.mkdir_p(File.dirname(path)); File.write(path, content) }
    def current? = files.all? { |path, content| File.file?(path) && File.read(path) == content }

    # A prop as an error or a hint writes it: iconPosition, iconPosition="end", block={true}.
    def prop(name, value = nil)
      return prop_name(name) if value.nil?

      value.is_a?(String) || value.is_a?(Symbol) ? "#{prop_name(name)}=#{JSON.generate(value.to_s)}" : "#{prop_name(name)}={#{value.to_json}}"
    end

    # A hint written for Ruby (`use variant: :card`, `lc_button`) as TSX writes it (`use variant="card"`, `LcButton`).
    def tsx_text(text)
      text.gsub(/\blc_\w+/) { component_name(it) }
        .gsub(/\b([a-z]\w*): :(\w+)/) { prop($1, $2) }
        .gsub(/\b([a-z]\w*): (true|false)\b/) { prop($1, $2 == "true") }
        .gsub(/\b([a-z]\w*):(?=\s|\z|[,;)])/) { prop_name($1) }
        .gsub(/\b[a-z]+(?:_[a-z0-9]+)+\b/) { prop_name(it) }
    end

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

      def helpers_of(data) = Array(data["helpers"] || "lc_#{data['component']}")

      # A part is named as TSX writes it, Close; a helper, LcButton.
      def taker_name(taker, helpers) = component_name(taker)

      def specs_module(specs)
        body = specs.map do |name, data|
          helpers = helpers_of(data)
          takers = takers(data).to_h do |taker|
            elements = Array(data["elements"]).select { takes?(it, taker, helpers) }
            element = elements.any? ? { tags: elements.flat_map { it["tags"] }.uniq, option: elements.filter_map { it["option"] }.first&.then { prop_name(it) }, via: elements.flat_map { Array(it["via"]) }.uniq.map { it.start_with?("lc_") ? component_name(it) : it } } : nil
            options = Array(data["options"]).select { takes?(it, taker, helpers) }.map { option_data(it) }
            yields = Array(data["arguments"]).any? { takes?(it, taker, helpers) && it["type"].to_s.include?("=>") }
            parts = Array(data["arguments"]).filter_map { it["parts"] if takes?(it, taker, helpers) }.first&.then { component_name(it) }
            replaced = Array(data["arguments"]).select { takes?(it, taker, helpers) && it["replaces"] }.map { it["replaces"] == "content" ? "children" : prop_name(it["replaces"]) }
            [ taker_name(taker, helpers), { element:, options:, arguments: argument_names(data, taker, helpers), yields:, partsOf: parts, withBlock: replaced.any? ? argument_names(data, taker, helpers) - replaced : nil }.reject { |key, value| (key == :yields && !value) || (key == :withBlock && value.nil?) || (key == :partsOf && value.nil?) } ]
          end
          retired = ->(key) { Array(data[key]).map { { name: prop_name(it["name"]), value: it["value"], instead: tsx_text(it["instead"]), version: it["version"] }.compact } }
          rows = Array(data["modifiers"]).map { it.merge("option" => prop_name(it["option"]), "same_as" => (prop_name(it["same_as"]) if it["same_as"])).compact.transform_keys { |key| key.to_s == "same_as" ? :sameAs : key.to_sym } }
          pieces = data["pieces"]&.transform_values { |mark| mark.merge("attributes" => (prop_name(mark["attributes"]) if mark["attributes"])).compact.transform_keys(&:to_sym) }
          [ name, { helpers: helpers.map { component_name(it) }, root: data["root"]&.transform_keys(&:to_sym), pieces:, modifiers: rows.presence, takers:, removed: retired.("removed") }.compact ]
        end.to_h
        "#{HEADER}import type { ComponentSpec } from \"../spec.ts\"\n\nexport const specs: Record<string, ComponentSpec> = #{lines(body)}\n"
      end

      # The positional arguments a taker takes, as the props they are: the content is children, and a block is no argument.
      def argument_names(data, taker, helpers)
        Array(data["arguments"]).select { takes?(it, taker, helpers) && it["name"] != "block" && it["name"] != "attributes" }.map { argument_prop(it) }
      end

      # The prop an argument is: the content (an argument named content, or one with as: children) is children.
      def argument_prop(argument) = argument["name"] == "content" || argument["as"] == "children" ? "children" : prop_name(argument["name"])

      def option_data(option)
        values = option["values"]
        flag = option["flag"] || false
        data = { name: prop_name(option["name"]) }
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

      def types_module(specs)
        sources = Dir[File.join(COMPONENTS, "*.tsx")].sort
        exported = sources.flat_map { |path| File.read(path).scan(/^(?:export )?(?:class|type|interface) (\w+)|^export type \{ ([\w, ]+) \}/).flatten.compact.flat_map { it.split(", ") }.map { [ it, File.basename(path) ] } }.to_h
        body = +""
        builders = []
        specs.each do |name, data|
          helpers = helpers_of(data)
          takers(data).each do |taker|
            fields = Array(data["options"]).select { takes?(it, taker, helpers) }.map { field(it) }
            fields.unshift(*argument_fields(data, taker, helpers, builders))
            fields << "  /** Host settings for this render, overriding those supplied by connectHost */\n  host?: Host\n" if helpers.include?(taker) && Array(data["host"]).include?(taker)
            # Rails reads this from model.errors. A TSX host reports a failed save directly.
            fields << "  /** Start a tracked form dirty after a failed save */\n  modelErrors?: boolean\n" if taker == "lc_form_with"
            element = Array(data["elements"]).select { takes?(it, taker, helpers) }
            body << "\n/** The props of #{taker_name(taker, helpers)}. */\nexport type #{type_name(taker, helpers)} = #{attributes_type(element, specs, Array(data["options"]))} & {\n#{fields.join}}\n"
          end
        end
        imports = builders.uniq.sort.map { |type| "import type { #{type} } from \"../components/#{exported.fetch(type) { raise "No component exports #{type}; the builder types of spec/components/*.yml are exported from packages/ui/jsx/components" }}\"" }
        "#{HEADER}import type { IconName } from \"../components/icon.tsx\"\nimport type { Host } from \"../host.ts\"\nimport type { ImageSource } from \"../index.ts\"\nimport type { Attributes, Child, ElementAttributes } from \"../spec.ts\"\n#{imports.join("\n").then { it.empty? ? '' : "#{it}\n" }}#{body}"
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

          owner = specs.values.find { helpers_of(it).include?(helper) } or next
          helpers = helpers_of(owner)
          extra.concat(Array(owner["options"]).select { takes?(it, helper, helpers) }.map { prop_name(it["name"]) })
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

      # LcButtonProps for a helper; for a part, the helper's name and the part's: LcDialogCloseProps.
      def type_name(taker, helpers)
        helpers.include?(taker) ? "#{component_name(taker)}Props" : "#{component_name(helpers.first)}#{component_name(taker)}Props"
      end

      # What a taker is given beside its options: its positional arguments as props, and the content as children.
      def argument_fields(data, taker, helpers, builders)
        # The block is the children too: when an argument is already the children, the block adds no field of its own.
        arguments = Array(data["arguments"]).select { takes?(it, taker, helpers) && it["name"] != "attributes" }
        arguments = arguments.reject { it["name"] == "block" } if arguments.any? { it["name"] != "block" && argument_prop(it) == "children" }
        arguments.map do |argument|
          type = argument["type"] || "Child"
          builders.concat(type.scan(/\b\w*Builder\b/))
          content = argument["name"] == "block" || argument_prop(argument) == "children"
          doc = argument["doc"].to_s.gsub("*/", "* /").gsub(/\s+/, " ")
          optional = !argument["required"]
          "  /** #{doc.presence || argument['name']} */\n  #{content ? 'children' : prop_name(argument['name'])}#{'?' if optional}: #{type}\n"
        end.uniq
      end

      def field(option)
        doc = option["doc"].to_s.gsub("*/", "* /").gsub(/\s+/, " ")
        "  /** #{doc} */\n  #{prop_name(option['name'])}#{'?' unless option['required']}: #{ts_type(option)}\n"
      end

      def ts_type(option)
        return "boolean" if option["flag"]

        values = option["values"]
        if values
          types = values.map { value_type(it) }.uniq
          types << "null" if option["allow_nil"] || (option.key?("default") && option["default"].nil?)
          return types.join(" | ")
        end
        option.fetch("type") { raise "spec/components/*.yml: #{option['name']} has no values:, flag: or type:" }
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

      # The Html tables, once, as `as const` arrays: the checks read them as sets and the props types as unions, so
      # an element's attributes and Rails' via: options are written once. The names are TSX's.
      def html_module
        elements = Component::Html::ELEMENTS.transform_values { it.to_a.sort }
        via = Component::Html::VIA.transform_values { |names| names.to_a.sort.map { prop_name(it) } }
        global = (Component::Html::GLOBAL + Component::Html::EVENTS + %w[data aria]).sort
        <<~TS
          #{HEADER}/** The attributes any element takes. */
          export const globalAttributes = #{JSON.generate(global)} as const
          /** The attributes of each element, beside the global ones. */
          export const elementAttributes = #{JSON.generate(elements)} as const
          /** The options of the Rails helpers a component passes through to, such as button_to's. */
          export const viaOptions = #{JSON.generate(via)} as const
          export const ariaNames = #{JSON.generate(Component::Html::ARIA.to_a.sort)} as const
          /** Groups of words for one thing, so a wrong one can name the kit's. */
          export const vocabulary = #{JSON.generate(Component::Html::VOCABULARY.map { |group| group.map { prop_name(it) } })} as const

          export type GlobalAttribute = (typeof globalAttributes)[number]
          export type ElementAttribute = { [Tag in keyof typeof elementAttributes]: (typeof elementAttributes)[Tag][number] }
          export type ViaOption = { [Name in keyof typeof viaOptions]: (typeof viaOptions)[Name][number] }
        TS
      end

      # The lists Ruby and TypeScript share, from spec/cases/normalize.yml and spec/attributes.yml,
      # and Rails' boolean attributes, read from ActionView.
      def tables_module
        attributes = YAML.safe_load_file(File.expand_path("../../../spec/attributes.yml", __dir__), aliases: false)
        random = Cases::NORMALIZE.fetch("random")
        hosts = Spec.names.filter_map { Spec.read(it)["hosts"] }
        hosts = { tags: hosts.reduce({}) { |all, host| all.merge(host.fetch("tags", {})) }, turbo: hosts.flat_map { it.fetch("turbo", []) }.uniq.sort, htmx: hosts.flat_map { it.fetch("htmx", []) }.uniq.sort }
        <<~TS
          #{HEADER}export const voidElements: ReadonlySet<string> = new Set(#{JSON.generate(Cases::NORMALIZE.fetch("void"))})
          /** The prefixes of the ids Rails draws at random, and how many letters or digits follow. */
          export const randomIds = { prefixes: #{JSON.generate(random.fetch("prefixes"))}, length: #{random.fetch("length")}, counters: #{JSON.generate(random.fetch("counters"))} }
          export const tokenLists: readonly (readonly [string, string])[] = #{JSON.generate(attributes.fetch("token_lists"))}
          export const additiveAttributes: ReadonlySet<string> = new Set(#{JSON.generate(attributes.fetch("additive"))})
          /** Rails' boolean attributes: true writes name="name", false writes nothing. */
          export const booleanAttributes: ReadonlySet<string> = new Set(#{JSON.generate(ActionView::Helpers::TagHelper::BOOLEAN_ATTRIBUTES.map(&:to_s).sort)})
          /** What differs between Turbo's markup and htmx's (the `hosts:` of spec/components): the element Turbo writes and the one htmx writes in its place, the attributes only Turbo's element carries, and those only htmx's do. */
          export const hostMarkup = #{JSON.generate(hosts)} as const
        TS
      end

      # spec/view_check.yml as the TypeScript check needs it: each finding's id, rule, number, message and
      # severity on this host, the rules' wording and checks, and the data it judges by.
      def findings_module
        require "lostcoords/ui/agents"
        table = ViewCheckTable
        findings = table.findings.select { it.hosts.include?("typescript") }.map do |finding|
          { id: finding.id, rule: finding.rule, number: table.number(finding.rule), check: finding.check, message: finding.message, severity: finding.severity_on("typescript") }
        end
        rules = Agents.source["rules"].map { |rule| { id: rule["id"], text: rule["text"], checks: rule.dig("checks", "typescript") } }
        looks = table.looks.map { |look| { utility: look[:utility].source, family: look[:family], says: look[:says], options: look[:options] } }
        <<~TS
          #{HEADER}/** Every finding of the check, from spec/view_check.yml: its rule's place in the README is its number. */
          export const FINDINGS = #{JSON.pretty_generate(findings)} as const

          /** The rules' wording and the checks that hold each on this host (packages/ui/rules.json with the findings listed). */
          export const RULE_TEXTS: readonly { id: string; text: string; checks: readonly string[] }[] = #{JSON.pretty_generate(rules)}

          /** The look families a utility on a kit component's class sets, with the options that give each. */
          export const LOOK_ROWS: readonly { utility: string; family: string; says: string; options: readonly string[] }[] = #{JSON.pretty_generate(looks)}

          /** The controllers a breaking release removed, with what does their work now. */
          export const REMOVED_CONTROLLER_TEXTS: Readonly<Record<string, string>> = #{JSON.pretty_generate(table.removed_controllers("typescript"))}

          /** What stands where a menu or popover action was, with {identifier} for the controller's name. */
          export const PANEL_ACTION_TEXTS: Readonly<Record<string, string>> = #{JSON.pretty_generate(table.panel_actions("typescript"))}

          /** The kit's named spacing steps, by the integer a number stands for. */
          export const SPACING_STEPS: Readonly<Record<string, string>> = #{JSON.pretty_generate(table.spacing_steps)}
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

      # The kit's translations, a pack per locale as a named export (import { ja } from "@lostcoords/ui/locales"),
      # and locales, the packs by code. config/locales is the source.
      def locales_module
        locales = Dir[File.expand_path("../../../config/locales/*.yml", __dir__)].sort.to_h do |path|
          data = YAML.safe_load_file(path)
          locale = data.keys.first
          [ locale, data.dig(locale, "lostcoords", "ui") ]
        end
        packs = locales.map { |locale, messages| "/** The kit's text in #{locale}. */\nexport const #{locale.tr('-', '_')}: Messages = #{JSON.pretty_generate(messages)}\n" }
        <<~TS
          #{HEADER}export type Messages = { [key: string]: string | Messages }

          #{packs.join("\n")}
          /** Every pack, by locale code. */
          export const locales: Record<string, Messages> = { #{locales.keys.map { it.tr('-', '_') == it ? it : "#{JSON.generate(it)}: #{it.tr('-', '_')}" }.join(', ')} }
        TS
      end
  end
end
