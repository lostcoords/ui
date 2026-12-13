require "prism"
require "strscan"

# An ERB example as TSX: the same markup written for @lostcoords/ui/jsx, for the TSX tab beside
# each ERB example. The ERB is the source (it is what the page renders and what the tests check as an
# app's view), and the TSX is read from it, so the two can't drift:
#
#   lc_button "Save", variant: :secondary, icon_position: :end
#   => <LcButton variant="secondary" iconPosition="end">Save</LcButton>
#
# A helper becomes its component (lc_button_link_to is LcButtonLinkTo), its keywords camelCase props
# (data: and aria: hashes become data-* and aria-* attributes), its positional arguments the props
# its signature names (the first, `content`, the children), and a symbol a string. A block that yields a
# builder holds its parts, each a static member of its component: `<LcDialog.Close label="Stay" />`.
#
# An example with something TSX has no spelling for (a Rails form builder, a path helper, a loop) has
# no TSX: Result#blocked says what. test/docs/tsx_test.rb renders each TSX through @lostcoords/ui/jsx
# and holds it to the HTML the ERB writes.
module DocsTsx
  Result = Data.define(:source, :blocked) do
    def available? = !source.nil?
  end

  class Unsupported < StandardError; end

  # Where the components are imported from: one package, for any server that renders JSX to a string.
  PACKAGE = "@lostcoords/ui/jsx"

  # Examples whose TSX the TypeScript core doesn't render as Rails renders the ERB yet (docs_examples.test.tsx
  # holds each to it: it fails when one starts to match, so the entry goes). The tab says why instead.
  DIVERGENT = {
    "theme_switcher" => "a switcher needs name: in TypeScript, which has no request to number the radios in",
    "theme_switcher_menu" => "a switcher needs name: in TypeScript, which has no request to number the radios in",
    "theme_switcher_persist" => "a switcher needs name: in TypeScript, which has no request to number the radios in"
  }.freeze
  # Examples that only Turbo can run say so, with the reason, in the TSX tab: the first pattern that matches the ERB.
  TURBO_ONLY = {
    /lc_lazy_frame|turbo_frame_tag|lc_modal_frame|lc_infinite_scroll/ => "it loads a Turbo frame, and htmx has no frames",
    /poll/ => "it polls a Turbo frame; on htmx use hx-trigger=\"every\"",
    /validate: true|lc_validating|auto_submit|optimistic|warn_unsaved|draft: true/ => "it runs on Turbo's form submissions",
    /view_transition/ => "it is for Turbo's visits"
  }.freeze
  VOID = %w[area base br col embed hr img input link meta source track wbr].freeze
  WIDTH = 100
  # helper: the helper called, or the part's name when receiver (the builder variable) is set.
  # builder: the variable of the block it opens, if the block takes one.
  Call = Data.define(:helper, :receiver, :args, :props, :builder, :children, :names, :replaced, :owner, :child)
  Element = Data.define(:tag, :attributes, :children)
  Text = Data.define(:text)

  # The helpers that have a TSX component, from the spec (Lostcoords::Ui::Typescript.component_helpers).
  def self.helpers = @helpers ||= Lostcoords::Ui::Typescript.component_helpers

  # "Turbo only: why", for an example that needs Turbo, or nil.
  def self.turbo_only(erb)
    TURBO_ONLY.each { |pattern, why| return "Turbo only: #{why}" if erb.match?(pattern) }
    nil
  end

  def self.from(erb)
    nodes = Parser.new(erb).parse
    Result.new(Emitter.new(nodes).source, nil)
  rescue Unsupported => error
    Result.new(nil, error.message)
  end

  # The import line for the components a TSX source uses.
  def self.import(source)
    names = source.scan(/<(Lc\w+)/).flatten.uniq.sort
    names.any? ? %(import { #{names.join(", ")} } from "#{PACKAGE}"\n\n) : ""
  end

  def self.camel(name) = Lostcoords::Ui::Typescript.prop_name(name)
  def self.pascal(helper) = Lostcoords::Ui::Typescript.component_name(helper)

  # A Ruby value as the TSX source writes it: a symbol is a string and nil is undefined.
  def self.literal(value)
    case value
    when nil then "undefined"
    when Symbol then value.to_s.to_json
    when Array then "[#{value.map { literal(it) }.join(", ")}]"
    when Hash then value.empty? ? "{}" : "{ #{value.map { |key, item| "#{key}: #{literal(item)}" }.join(", ")} }"
    when String, Numeric, true, false then expression(value)
    else value.inspect
    end
  end

  # An option's doc as the TSX tab reads it: LcButton for lc_button, iconPosition for icon_position:, "end" for :end.
  def self.prose(doc)
    doc.to_s.gsub(/\blc_\w+/) { helpers.include?($&) ? pascal($&) : $& }
      .gsub(/\b([a-z]+(?:_[a-z]+)+):(?!:)/) { camel($1) }
      .gsub(/(?<![\w:]):([a-z][a-z_]*)\b/) { %("#{$1}") }
  end

  # Whether the component's children are a function of a builder (its spec's block argument says so); lc_form_with's
  # block gets Rails' form builder, which TSX has no use for.
  def self.yields?(helper)
    owner = Lostcoords::Ui::Component.for(helper) or return false
    Array(Lostcoords::Ui::Spec.read(owner.name)["arguments"]).any? { it["type"].to_s.include?("=>") && (Array(it["only"]).empty? || Array(it["only"]).include?(helper.to_s)) }
  end

  # The argument of a helper that is its content: the TSX writes it as the children.
  def self.child_argument(helper)
    owner = Lostcoords::Ui::Component.for(helper) or return
    Array(Lostcoords::Ui::Spec.read(owner.name)["arguments"]).find do
      (Array(it["only"]).empty? || Array(it["only"]).include?(helper.to_s)) && (it["name"] == "content" || it["as"] == "children")
    end&.dig("name")
  end

  # The component a part's block holds the parts of, when it is another's (a dock's nav holds LcNavList's links).
  def self.parts_of(owner_name, part)
    owner = Lostcoords::Ui::Component.all.find { |component| component.helpers.any? { pascal(it) == owner_name } } or return
    argument = Array(Lostcoords::Ui::Spec.read(owner.name)["arguments"]).find { it["parts"] && Array(it["only"]).include?(part.to_s) }
    argument && pascal(argument["parts"])
  end

  def self.signature(helper)
    @signatures ||= {}
    @signatures[helper] ||= view.method(helper).parameters.select { |kind, _| %i[req opt].include?(kind) }.map { |_, name| name.to_s }
  end

  def self.view = @view ||= Lostcoords::Ui::Cases.view

  # A Ruby value as a JSX attribute, or nil when it writes none.
  def self.attribute(name, value)
    case value
    when true then name
    when String then value.match?(/["\\\n{}]/) ? "#{name}={#{value.to_json}}" : %(#{name}="#{value}")
    else "#{name}={#{expression(value)}}"
    end
  end

  def self.expression(value)
    case value
    when nil then "null"
    when String then value.to_json
    when Numeric, true, false then value.to_s
    when Array then "[#{value.map { expression(it) }.join(", ")}]"
    when Hash then value.empty? ? "{}" : "{ #{value.map { |key, item| "#{key.match?(/\A[a-z_$][\w$]*\z/i) ? key : key.to_json}: #{expression(item)}" }.join(", ")} }"
    end
  end

  # Reads ERB (and the HTML around its helper calls) into nodes.
  class Parser
    TAG = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^\s"'=<>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/
    ERB = /<%(=|#|-)?(.*?)-?%>/m
    ATTRIBUTE = /([^\s"'=<>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/

    def initialize(source)
      @scanner = StringScanner.new(source)
      @stack = [ [ nil, [] ] ]
      @scopes = [ {} ]
      @owners = [ {} ]
    end

    def parse
      until @scanner.eos?
        if @scanner.scan(ERB) then erb(@scanner[1], @scanner[2].strip)
        elsif @scanner.scan(/<!--.*?-->/m) then next
        elsif @scanner.check(/<[a-zA-Z\/]/) then html
        else text(@scanner.scan(/(?:(?!<[%a-zA-Z\/!]).)+/m) || @scanner.getch)
        end
      end
      raise Unsupported, "an element is never closed" unless @stack.size == 1

      @stack.first.last
    end

    private
      def current = @stack.last.last

      def text(string)
        current << Text.new(string) unless string.strip.empty?
        current << Text.new(" ") if string.strip.empty? && string.include?(" ") && !string.include?("\n") && current.last.is_a?(Text)
      end

      def html
        raise Unsupported, "markup the TSX can't read: #{@scanner.rest[0, 30].inspect}" unless @scanner.scan(TAG)
        closing, tag, attributes, selfclosing = @scanner[1], @scanner[2], @scanner[3], @scanner[4]
        raise Unsupported, "a helper call inside a tag's attributes" if attributes.include?("<%")

        if closing == "/"
          frame = @stack.pop
          raise Unsupported, "a closing </#{tag}> with no opening" unless frame.first.is_a?(Element) && frame.first.tag == tag

          @stack.last.last << Element.new(tag, frame.first.attributes, frame.last)
        elsif VOID.include?(tag.downcase) || selfclosing == "/"
          current << Element.new(tag, html_attributes(attributes), [])
        else
          @stack << [ Element.new(tag, html_attributes(attributes), nil), [] ]
        end
      end

      def html_attributes(source)
        source.scan(ATTRIBUTE).map { |name, double, single, bare| [ name, double || single || bare || true ] }
      end

      def erb(kind, code)
        return if kind == "#"
        return close if code == "end"
        # A part called in a statement (<% tabs.panel "A" do %>) writes as it would with =.
        raise Unsupported, "Ruby that is not a helper call: #{code[0, 40]}" if kind.nil? && !code.match?(/\A[a-z_]\w*\.[a-z_]\w*[ (]/)

        block = code.match(/\s+do(?:\s*\|([^|]*)\|)?\z/)
        code = code.delete_suffix(block[0]) if block
        node = call(code, block && block[1].to_s.split(",").map(&:strip))
        if block
          @stack << [ node, [] ]
          @scopes << (node.builder ? { node.builder => node.helper } : {})
          @owners << (node.builder ? { node.builder => yielded_owner(node) } : {})
        else
          current << node
        end
      end

      def close
        frame = @stack.pop
        raise Unsupported, "an end with no block" unless frame.first.is_a?(Call)

        @scopes.pop
        @owners.pop
        current << frame.first.with(children: frame.last)
      end

      def call(code, builder)
        parsed = Prism.parse(code)
        raise Unsupported, "Ruby the TSX can't read: #{code[0, 40]}" unless parsed.success? && parsed.value.statements.body.one?

        node = parsed.value.statements.body.first
        raise Unsupported, "Ruby that is not a helper call: #{code[0, 40]}" unless node.is_a?(Prism::CallNode)

        receiver = receiver_of(node)
        name = node.name.to_s
        if receiver
          part = part_of(receiver, name) or raise Unsupported, "#{receiver}.#{name}, which no kit builder has"
          name = part.taker
          names = part.names
          child = part.child
          owner = owner_of(receiver) or raise Unsupported, "#{receiver}.#{name} has no component to be a part of"
        else
          raise Unsupported, "#{name}, which has no TSX component" unless DocsTsx.helpers.include?(name)

          names = DocsTsx.signature(name)
          child = DocsTsx.child_argument(name)
        end
        builder_name = builder&.first
        owner ||= nil
        args = node.arguments&.arguments.to_a
        raise Unsupported, "a block argument or splat in #{code[0, 40]}" if args.any? { it.is_a?(Prism::SplatNode) || it.is_a?(Prism::BlockArgumentNode) } || node.block

        keywords = args.last.is_a?(Prism::KeywordHashNode) ? args.pop : nil
        positional = args.map { value(it, code) }
        props = keywords ? hash(keywords, code) : {}
        raise Unsupported, "more arguments than #{name} takes" if positional.size > names.size

        Call.new(helper: name, receiver:, args: names.first(positional.size).zip(positional), props:, builder: builder_name, children: nil, names:, replaced: part&.replaced, owner:, child:)
      end

      # The component whose parts a block's variable writes: the helper's own, or what its part's block holds.
      def yielded_owner(node)
        return DocsTsx.pascal(node.helper) unless node.receiver

        DocsTsx.parts_of(owner_of(node.receiver), node.helper) || owner_of(node.receiver)
      end

      def owner_of(variable) = @owners.reverse.filter_map { it[variable] }.first

      def in_scope?(variable) = @scopes.any? { it.key?(variable) }

      def receiver_of(node)
        receiver = node.receiver
        return unless receiver
        raise Unsupported, "a call on #{receiver.slice[0, 30]}" unless receiver.is_a?(Prism::CallNode) && receiver.receiver.nil? && receiver.arguments.nil?

        receiver.name.to_s
      end

      Part = Data.define(:names, :replaced, :child, :taker)

      # The builder a block variable names, from the helper whose block declared it.
      def part_of(variable, name)
        owner = @scopes.reverse.each_with_object([]) { |scope, found| found << scope[variable] if scope[variable] }.first
        raise Unsupported, "#{variable}.#{name} outside a block that yields #{variable}" unless owner

        builders = DocsParts.all.select { |helper, _| helper.to_s == owner }.values.flatten.map(&:builder).uniq
        # A builder DocsParts doesn't list, named for its helper (lc_reorder yields Parts::Reorder).
        own = owner.delete_prefix("lc_").camelize
        builders = [ own ] if builders.empty? && Lostcoords::Ui::Parts.const_defined?(own, false)
        # A variable a part's block declared (dock.menu do |menu|) names its own builder.
        builders = DocsParts.all.values.flatten.select { it.receiver == variable }.map(&:builder).uniq if builders.empty?
        builders = DocsParts.all.values.flatten.map(&:builder).uniq if builders.empty?
        builders.each do |builder|
          klass = Lostcoords::Ui::Parts.const_get(builder)
          next unless klass.public_method_defined?(name)

          positional = klass.instance_method(name).parameters.select { |kind, _| %i[req opt].include?(kind) }.map { |_, parameter| parameter.to_s }
          return Part.new(*spec_names(owner, name, positional), (builder == "DockMenu" ? "menu_#{name}" : name))
        end
        nil
      end

      # The names the TSX props go by: the component's spec lists a part's positional arguments (a link's `content` is
      # its children), where Ruby's builder names them as it likes. The owner's own spec first, then any that has the part.
      def spec_names(owner, part, ruby_names)
        specs = [ Lostcoords::Ui::Component.for(owner)&.then { Lostcoords::Ui::Spec.read(it.name) }, *Lostcoords::Ui::Spec.names.map { Lostcoords::Ui::Spec.read(it) } ].compact
        specs.each do |data|
          arguments = Array(data["arguments"]).select { Array(it["only"]).include?(part) }
          declared = arguments.map { it["name"] } - [ "block" ]
          child = arguments.find { it["name"] == "content" || it["as"] == "children" }&.dig("name")
          return [ declared, arguments.find { it["replaces"] }&.dig("replaces"), child ] if declared.size == ruby_names.size
        end
        [ ruby_names, nil, nil ]
      end

      def value(node, code)
        case node
        when Prism::StringNode, Prism::SymbolNode then node.unescaped
        when Prism::IntegerNode, Prism::FloatNode then node.value
        when Prism::TrueNode then true
        when Prism::FalseNode then false
        when Prism::NilNode then nil
        when Prism::ParenthesesNode then value(node.body.body.first, code)
        when Prism::ArrayNode then node.elements.map { value(it, code) }
        when Prism::HashNode, Prism::KeywordHashNode then hash(node, code)
        else raise Unsupported, "#{node.slice[0, 30]}, which is Ruby the TSX can't spell"
        end
      end

      def hash(node, code)
        node.elements.each_with_object({}) do |element, hash|
          if element.is_a?(Prism::AssocSplatNode) && element.value.is_a?(Prism::CallNode) && element.value.receiver.nil? && element.value.arguments.nil? && in_scope?(element.value.name.to_s)
            # **field, the builder's own attributes: written as {...field}.
            hash["...#{element.value.name}"] = true
            next
          end
          raise Unsupported, "a splat in #{code[0, 40]}" unless element.is_a?(Prism::AssocNode) && element.key.respond_to?(:unescaped)

          hash[element.key.unescaped] = value(element.value, code)
        end
      end
  end

  # Writes nodes as TSX lines.
  class Emitter
    def initialize(nodes) = @nodes = nodes

    def source = (@nodes.empty? ? [] : lines(@nodes)).join("\n")

    private
      # A list of siblings as lines: mixed text and elements stay on one line, as JSX would trim a break between them.
      def lines(nodes)
        nodes = trim(nodes)
        if nodes.any?(Text) && nodes.size > 1
          [ nodes.map { inline(it) }.join ]
        else
          nodes.flat_map { node_lines(it) }
        end
      end

      def trim(nodes)
        nodes = nodes.dup
        nodes.shift while nodes.first.is_a?(Text) && nodes.first.text.strip.empty?
        nodes.pop while nodes.last.is_a?(Text) && nodes.last.text.strip.empty?
        nodes.reject { it.is_a?(Text) && it.text.strip.empty? && nodes.size > 1 && (nodes.none? { |other| other.is_a?(Text) && !other.text.strip.empty? }) }
      end

      def inline(node)
        case node
        when Text then node.text.squeeze(" \n\t").gsub(/\s+/, " ").gsub(/[{}]/) { "{\"#{it}\"}" }
        else node_lines(node).map(&:strip).join(" ")
        end
      end

      def node_lines(node)
        case node
        when Text then [ inline(node).strip ]
        when Element then element(node.tag, node.attributes.map { |name, value| html_attribute(name, value) }, node.children)
        when Call then call(node)
        end
      end

      def html_attribute(name, value) = value == true ? name : DocsTsx.attribute(name, value)

      def element(tag, attributes, children)
        children = trim(children || [])
        return [ open(tag, attributes, "/>") ] if children.empty?

        body = lines(children)
        single = body.size == 1 && !body.first.start_with?("{(")
        line = "#{open(tag, attributes, ">")}#{body.first}</#{tag}>" if single
        return [ line ] if line && line.size <= WIDTH

        opening = open(tag, attributes, ">")
        if opening.include?("\n") then [ *opening.lines.map(&:chomp), *indent(body), "</#{tag}>" ]
        else [ opening, *indent(body), "</#{tag}>" ]
        end
      end

      def open(tag, attributes, finish)
        one = "<#{[ tag, *attributes ].join(" ")}#{finish == "/>" ? " />" : ">"}"
        return one if one.size <= WIDTH && attributes.none? { it.include?("\n") }

        "<#{tag}\n#{attributes.map { "  #{it}" }.join("\n")}\n#{finish}"
      end

      # A helper as its component, a part as a static member of the component it belongs to: <LcAlert.Actions>. The argument
      # that is the helper's content is the children, ahead of the block's.
      def call(node)
        name = node.receiver ? "#{node.owner}.#{DocsTsx.pascal(node.helper)}" : DocsTsx.pascal(node.helper)
        # With a block, a part's first argument skips the one the block replaces (a link's content: its url comes first).
        if node.receiver && node.children && node.replaced
          values = node.args.map(&:last)
          node = node.with(args: (node.names - [ node.replaced ]).zip(values))
        end
        attributes = props(node)
        children = node.children ? trim(node.children) : []
        if node.builder && !node.receiver && DocsTsx.yields?(node.helper)
          body = [ "{(#{node.builder}) => (", *indent(wrap(lines(children))), ")}" ]
          return element_with(name, attributes, body)
        end
        content = node.args.find { |key, _| key == node.child }&.last
        text = content.is_a?(String) || content.is_a?(Numeric) ? Text.new(content.to_s) : nil
        return element(name, attributes, [ text ]) if text && children.empty?
        return element_with(name, attributes, [ inline(text).strip, *lines(children) ]) if text

        element_with(name, attributes, children.empty? ? nil : lines(children))
      end

      def element_with(name, attributes, body)
        return [ open(name, attributes, "/>") ] if body.nil?

        opening = open(name, attributes, ">")
        [ *opening.lines.map(&:chomp), *indent(body), "</#{name}>" ]
      end

      # Several siblings need a fragment to be one expression.
      def wrap(body) = body.size > 1 || body.empty? ? [ "<>", *indent(body), "</>" ] : body

      def props(node)
        out = node.args.reject { |key, _| key == node.child }.filter_map { |key, value| prop(key, value) unless value.nil? }
        node.props.each { |key, value| out.concat(option(key, value)) }
        out
      end

      def option(key, value) = flatten(key, value).map { |name, item| prop(name, item) }

      # data: { action: "x" } is the attribute data-action.
      def flatten(key, value)
        return [ [ key, value ] ] unless %w[data aria].include?(key) && value.is_a?(Hash)

        value.map { |name, item| [ "#{key}-#{name.tr("_", "-")}", item ] }
      end

      def prop(key, value) = key.start_with?("...") ? "{#{key}}" : DocsTsx.attribute(key.include?("-") ? key : DocsTsx.camel(key), value)

      def indent(lines) = lines.map { it.empty? ? it : "  #{it}" }
  end
end
