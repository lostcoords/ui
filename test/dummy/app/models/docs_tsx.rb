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
  DIVERGENT = {}.freeze
  # Examples that only Turbo can run say so, with the reason, in the TSX tab: the first pattern that matches the ERB.
  # The kit's frames (lc_lazy_frame, lc_infinite_scroll, lc_modal_frame, polling) have htmx forms, so what is left is
  # Rails' own Turbo helpers, which no component stands for.
  TURBO_ONLY = {
    /turbo_frame_tag|turbo_stream/ => "it is Rails' own Turbo helper; on htmx the same is an element with hx-get and hx-swap"
  }.freeze
  # Turbo's own markup in an example's ERB (<turbo-frame>, data-turbo-*, data: { turbo_frame: }, turbo_stream), outside its
  # comments. TypeScript apps run under htmx, so the TSX tab never copies it through: such an example has a hand-written
  # _name.tsx beside its specimen in the htmx spelling (hx-get and hx-target, hx-confirm, hx-preserve), or says "Turbo only".
  TURBO_MARKUP = /<turbo-|data-turbo|\bturbo_(?:frame|stream|confirm|permanent|action|cache|method|track)|\bturbo:/
  # Hand-written TSX that spells its example differently from the ERB, where the ERB is Turbo's (the htmx spelling),
  # reads an Active Model or Rails'
  # form builder (a model's errors, field names and ids) or puts a part where TSX can't: the render must write each
  # string, since its HTML isn't the ERB's.
  WRITES = {
    "form_builder" => [ "error-summary", "Save project" ],
    "file_field_limits" => [ "type=\"file\"", "1600", "Upload" ],
    "form_validate" => [ "data-lc-validate", "Create project" ],
    "form_unsaved" => [ "data-lc-warn-unsaved", "data-lc-draft", "Save project" ],
    "rails_field" => [ "project[name]", "Works with Rails form builders." ],
    "button_form" => [ "hx-confirm=\"Archive this project?\"", "Archive project" ],
    "button_pending" => [ "hx-target=\"#project-details\"", "Details load here." ],
    "confirm_dialog" => [ "hx-confirm=\"Delete this project?\"", "data-turbo-confirm-phrase=\"atlas\"", "Leave project" ],
    "dialog_frame" => [ "hx-target=\"#project-dialog\"", "id=\"project-dialog\"" ],
    "dialog_modal_frame" => [ "hx-target=\"#modal\"", "data-lc-modal-frame" ],
    "input_focus" => [ "hx-target=\"#note-form\"", "id=\"note-form\"" ],
    "list_group_plain" => [ "Quiet mornings", "#late-nights" ],
    "reorder_plain" => [ "data-slot=\"reorder-handle\"", "German" ],
    "toast_requests" => [ "hx-target=\"#project-details\"", "data-request-demo-answer=\"network\"" ],
    "view_transition_live" => [ "hx-preserve", "data-lc-transition-live" ],
    "reorder_rows" => [ "data-slot=\"reorder-handle\"", "Jitendex", "KANJIDIC" ]
  }.freeze
  VOID = %w[area base br col embed hr img input link meta source track wbr].freeze
  WIDTH = 100
  # helper: the helper called, or the part's name when receiver (the builder variable) is set.
  # builder: the variable of the block it opens, if the block takes one.
  Call = Data.define(:helper, :receiver, :args, :props, :builder, :children, :names, :replaced, :owner, :child)
  Element = Data.define(:tag, :attributes, :children)
  Text = Data.define(:text)
  # A Ruby expression as the TSX writes it: `variant` in variant={variant}, or {day} as a child.
  Expr = Data.define(:js)
  Output = Data.define(:js)
  # <% list.each do |a, b| %>: the collection and the arrow function's parameters, as TSX source.
  Loop = Data.define(:collection, :children)
  # <% name = value %>, the declaration the TSX opens with.
  Assign = Data.define(:name, :js)
  # popover.trigger { |attrs| ... }: the element of yours that is the trigger, a function of the wiring the panel gives it.
  # I18n.with_locale(:ja) do: the TSX takes the locale from the host (connectLocale), so it marks where the block's begins and ends.
  Locale = Data.define(:name, :children)
  Comment = Data.define(:text)
  Trigger = Data.define(:owner, :param, :attributes, :children)

  # The helpers that have a TSX component, from the spec (Lostcoords::Ui::Typescript.component_helpers).
  def self.helpers = @helpers ||= Lostcoords::Ui::Typescript.component_helpers

  # "Rails only: why", for an example of a component only Rails renders (its spec lists no typescript renderer), or nil.
  def self.rails_only(erb)
    Lostcoords::Ui::Component.all.reject { it.renderers.include?("typescript") }.flat_map { |component| component.helpers.map(&:to_s) }.each do |helper|
      return "Rails only: #{helper} is a Rails helper with no TypeScript component, so a TypeScript app writes its markup itself" if erb.match?(/\b#{helper}\b/)
    end
    nil
  end

  # "Turbo only: why", for an example that needs Turbo, or nil.
  def self.turbo_only(erb)
    TURBO_ONLY.each { |pattern, why| return "Turbo only: #{why}" if erb.match?(pattern) }
    nil
  end

  def self.from(erb)
    if erb.gsub(/<%#.*?%>/m, "").match?(TURBO_MARKUP)
      return Result.new(nil, "Turbo only: it is written with Turbo's frames, streams or data attributes, and this page has no TSX spelling of it for htmx")
    end

    nodes = Parser.new(erb).parse
    Result.new(Emitter.new(nodes).source, nil)
  rescue Unsupported => error
    Result.new(nil, error.message)
  end

  # The import line for the components a TSX source uses.
  def self.import(source)
    names = source.scan(/<(Lc\w+)|\b(lc[A-Z]\w*|raw)\(/).flatten.compact.uniq.sort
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
    when Expr then value.js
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

  # The docs classes reload together. Read each component once, preserving spec order
  # for parts shared between builders.
  def self.arguments
    @arguments ||= Lostcoords::Ui::Spec.names.to_h { |name| [ name, Array(Lostcoords::Ui::Spec.read(name)["arguments"]) ] }
  end

  def self.arguments_for(owner) = arguments.fetch(owner.name.demodulize.underscore)

  # Whether the component's children are a function of a builder (its spec's block argument says so); lc_form_with's
  # block gets Rails' form builder, which TSX has no use for.
  def self.yields?(helper)
    owner = Lostcoords::Ui::Component.for(helper) or return false
    arguments_for(owner).any? { it["type"].to_s.include?("=>") && (Array(it["only"]).empty? || Array(it["only"]).include?(helper.to_s)) }
  end

  # The argument of a helper that is its content: the TSX writes it as the children.
  def self.child_argument(helper)
    owner = Lostcoords::Ui::Component.for(helper) or return
    arguments_for(owner).find do
      (Array(it["only"]).empty? || Array(it["only"]).include?(helper.to_s)) && (it["name"] == "content" || it["as"] == "children")
    end&.dig("name")
  end

  # The component a part's block holds the parts of, when it is another's (a dock's nav holds LcNavList's links).
  def self.parts_of(owner_name, part)
    owner = Lostcoords::Ui::Component.all.find { |component| component.helpers.any? { pascal(it) == owner_name } } or return
    argument = arguments_for(owner).find { it["parts"] && Array(it["only"]).include?(part.to_s) }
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
    when Expr then "#{name}={#{value.js}}"
    when String then value.match?(/["\\\n{}]/) ? "#{name}={#{value.to_json}}" : %(#{name}="#{value}")
    else "#{name}={#{expression(value)}}"
    end
  end

  def self.expression(value)
    case value
    when nil then "null"
    when Expr then value.js
    when Symbol then value.to_s.to_json
    when String then value.to_json
    when Numeric, true, false then value.to_s
    when Array then "[#{value.map { expression(it) }.join(", ")}]"
    when Hash then value.empty? ? "{}" : "{ #{value.map { |key, item| "#{key.match?(/\A[a-z_$][\w$]*\z/i) ? key : key.to_json}: #{expression(item)}" }.join(", ")} }"
    end
  end

  # data: { action: "x" } is the attribute data-action.
  def self.flatten(key, value)
    return [ [ key, value ] ] unless %w[data aria].include?(key) && value.is_a?(Hash)

    value.map { |name, item| [ "#{key}-#{name.tr("_", "-")}", item ] }
  end

  # A Ruby value computed at build time as the TSX source holds it, or Unsupported.
  def self.evaluated(value)
    case value
    when nil, String, Symbol, Numeric, true, false then value.is_a?(Symbol) ? value.to_s : value
    when Date then value.iso8601
    when Array then value.map { evaluated(it) }
    when Hash then value.to_h { |key, item| [ key.to_s, evaluated(item) ] }
    else raise Unsupported, "#{value.class}, which is Ruby the TSX can't spell"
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
      @locals = []
      @hashes = []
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
        source.scan(ATTRIBUTE).map do |name, double, single, bare|
          value = double || single || bare || true
          [ name, value.is_a?(String) && value.include?("<%") ? template(value) : value ]
        end
      end

      # A string with ERB in it (class="a <%= fill %>") as a template literal.
      def template(string)
        parts = string.split(ERB_PART).map do |part|
          next escape(part) unless part.start_with?("<%")

          "${#{js(expression_of(part[/\A<%=?(.*?)-?%>\z/m, 1].strip))}}"
        end
        return Expr.new(parts.first[2..-2]) if parts.one? && parts.first.start_with?("${")

        Expr.new("`#{parts.join}`")
      end

      ERB_PART = /(<%=.*?-?%>)/m

      def escape(text) = text.gsub(/[\\`]|\$\{/) { "\\#{$&}" }

      def erb(kind, code)
        return if kind == "#"
        return close if code == "end"
        return open_loop(code) if kind.nil? && code.match?(LOOP)
        return assign(code) if kind.nil? && code.match?(/\A[a-z_]\w*\s*=(?![=~])/)
        return push(Locale.new(code[/with_locale\(:(\w+)\)/, 1], nil)) if kind.nil? && code.match?(/\AI18n\.with_locale\(:\w+\) do\z/)
        if kind.nil? && (brace = code.match(/\A([a-z_]\w*\.[a-z_]\w*(?:\([^)]*\))?)\s*\{\s*(lc_.+?)\s*\}\z/m)) && in_scope?(code[/\A\w+/])
          erb(nil, "#{brace[1]} do")
          erb("=", brace[2])
          return close
        end
        return trigger(code) if kind.nil? && code.match?(/\A[a-z_]\w*\.trigger\b/) && in_scope?(code[/\A\w+/])
        return tag(code, kind) if code.match?(/\Atag\.\w+/)
        return link_to(code) if code.match?(/\Alink_to[ (]/)
        return current << Output.new(js(expression_of(code))) if kind == "=" && !helper?(code)

        # A part called in a statement (<% tabs.panel "A" do %>) writes as it would with =.
        raise Unsupported, "Ruby that is not a helper call: #{code[0, 40]}" if kind.nil? && !code.match?(/\A[a-z_]\w*\.[a-z_]\w*[ (]/)

        block = code.match(BLOCK)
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

      LOOP = /\.(?:each|each_with_index|times)\b.*\bdo(?:\s*\|.*\|)?\z/m
      BLOCK = /\s+do(?:\s*\|([^|]*)\|)?\z/

      def close
        frame = @stack.pop
        raise Unsupported, "an end with no block" unless [ Call, Loop, Element, Trigger, Locale ].any? { frame.first.is_a?(it) }

        @scopes.pop
        @owners.pop
        return current.concat([ Comment.new("locale: #{frame.first.name}"), *frame.last, Comment.new("locale: #{I18n.default_locale}") ]) if frame.first.is_a?(Locale)

        current << (frame.first.is_a?(Element) ? Element.new(frame.first.tag, frame.first.attributes, frame.last) : frame.first.with(children: frame.last))
      end

      def push(node)
        @stack << [ node, [] ]
        @scopes << {}
        @owners << {}
      end

      def expression_of(code)
        parsed = Prism.parse(code)
        raise Unsupported, "Ruby the TSX can't read: #{code[0, 40]}" unless parsed.success? && parsed.value.statements.body.one?

        parsed.value.statements.body.first
      end

      # Whether an expression is a call of a kit helper or of a builder, which the component calls read.
      def helper?(code)
        node = Prism.parse(code.sub(BLOCK, "")).value.statements.body.first
        node.is_a?(Prism::CallNode) && (node.name.to_s.start_with?("lc_") && node.receiver.nil? || (node.receiver.is_a?(Prism::CallNode) && in_scope?(node.receiver.name.to_s)))
      end

      def open_loop(code)
        parsed = Prism.parse("#{code}\nend")
        node = parsed.success? && parsed.value.statements.body.first
        raise Unsupported, "a loop the TSX can't read: #{code[0, 40]}" unless node.is_a?(Prism::CallNode) && node.block && node.receiver

        names = node.block.parameters&.parameters&.requireds.to_a
        params = names.map { loop_parameter(it) }
        collection = js(node.receiver)
        if node.name == :times
          params = [ "_", *params ].first(2)
          push(Loop.new("{Array.from({ length: #{collection} }, (#{params.join(", ")}) => (", nil))
          return
        end
        entries = node.receiver.is_a?(Prism::HashNode) || (node.receiver.is_a?(Prism::CallNode) && @hashes.include?(node.receiver.name.to_s))
        collection = "Object.entries(#{collection})" if entries
        params = [ "[#{params.join(", ")}]" ] if node.name == :each && params.size > 1
        push(Loop.new("{#{collection}.map((#{params.join(", ")}) => (", nil))
      end

      def loop_parameter(node)
        case node
        when Prism::RequiredParameterNode then node.name.to_s.tap { @locals << it }
        when Prism::MultiTargetNode then "[#{(node.lefts + node.rights).map { loop_parameter(it) }.join(", ")}]"
        else raise Unsupported, "a loop parameter the TSX can't read"
        end
      end

      # menu.trigger(class: "x") { |attrs| lc_button ..., **attrs } or the same as a do block.
      def trigger(code)
        block = code.match(BLOCK)
        braces = !block
        node = braces ? expression_of(code) : expression_of(code.delete_suffix(block[0]))
        param = braces ? node.block&.parameters&.parameters&.requireds&.first&.name.to_s : block[1].to_s.strip
        raise Unsupported, "a trigger the TSX can't read: #{code[0, 40]}" if param.empty?

        owner = owner_of(node.receiver.name.to_s) or raise Unsupported, "#{node.receiver.name}.trigger has no component to be a part of"
        keywords = node.arguments&.arguments.to_a.last
        attributes = keywords ? hash(keywords, code).flat_map { |key, value| DocsTsx.flatten(key, value) } : []
        frame = Trigger.new(owner, param, attributes, nil)
        if braces
          @scopes << { param => "trigger" }
          body = call(node.block.body.body.first.slice, nil)
          @scopes.pop
          current << frame.with(children: [ body ])
        else
          push(frame)
          @scopes[-1] = { param => "trigger" }
        end
      end

      def assign(code)
        raise Unsupported, "a declaration inside an element: #{code[0, 40]}" unless @stack.size == 1

        node = expression_of(code)
        raise Unsupported, "Ruby that is not a helper call: #{code[0, 40]}" unless node.is_a?(Prism::LocalVariableWriteNode)

        @hashes << node.name.to_s if node.value.is_a?(Prism::HashNode)
        js = js(node.value)
        @locals << node.name.to_s
        current << Assign.new(node.name.to_s, js)
      end

      # tag.button "Alex", type: "button" is the element it writes.
      def tag(code, kind)
        block = code.match(BLOCK)
        code = code.delete_suffix(block[0]) if block
        node = expression_of(code)
        raise Unsupported, "Ruby that is not a helper call: #{code[0, 40]}" unless node.is_a?(Prism::CallNode) && node.receiver.is_a?(Prism::CallNode) && node.receiver.name == :tag
        raise Unsupported, "tag.#{node.name} in a statement" unless kind == "="

        element = tag_element(node, code)
        if block
          push(element.with(children: nil))
          @stack.last.last.concat(element.children)
        else
          current << element
        end
      end

      def tag_element(node, code)
        args = node.arguments&.arguments.to_a
        keywords = args.last.is_a?(Prism::KeywordHashNode) ? args.pop : nil
        attributes = keywords ? hash(keywords, code).flat_map { |key, value| DocsTsx.flatten(key, value) } : []
        content = args.first && value(args.first, code)
        Element.new(node.name.to_s.tr("_", "-"), attributes, content.nil? ? [] : [ content.is_a?(Expr) ? Output.new(content.js) : Text.new(content.to_s) ])
      end

      def link_to(code)
        node = expression_of(code)
        args = node.arguments.arguments.to_a
        keywords = args.last.is_a?(Prism::KeywordHashNode) ? args.pop : nil
        content, url = args.map { value(it, code) }
        attributes = [ [ "href", url ], *(keywords ? hash(keywords, code).flat_map { |key, value| DocsTsx.flatten(key, value) } : []) ]
        current << Element.new("a", attributes, [ content.is_a?(Expr) ? Output.new(content.js) : Text.new(content.to_s) ])
      end

      OPERATORS = { "==" => "===", "!=" => "!==", "<" => "<", ">" => ">", "<=" => "<=", ">=" => ">=", "+" => "+", "-" => "-", "*" => "*", "/" => "/", "%" => "%" }.freeze
      METHODS = { "downcase" => ".toLowerCase()", "upcase" => ".toUpperCase()", "size" => ".length", "length" => ".length" }.freeze

      # A Ruby expression as JavaScript.
      def js(node)
        case node
        when Prism::StringNode, Prism::SymbolNode then node.unescaped.to_json
        when Prism::InterpolatedStringNode
          parts = node.parts.map { it.is_a?(Prism::StringNode) ? escape(it.unescaped) : "${#{js(it.statements.body.first)}}" }
          "`#{parts.join}`"
        when Prism::IntegerNode, Prism::FloatNode then node.value.to_s
        when Prism::TrueNode then "true"
        when Prism::FalseNode then "false"
        when Prism::NilNode then "undefined"
        when Prism::ParenthesesNode then "(#{js(node.body.body.first)})"
        when Prism::ArrayNode then list("[", node.elements.map { js(it) }, "]")
        when Prism::HashNode
          list("{", node.elements.map { "#{key(it.key.unescaped)}: #{js(it.value)}" }, "}")
        when Prism::LocalVariableReadNode then node.name.to_s
        when Prism::AndNode then "#{js(node.left)} && #{js(node.right)}"
        when Prism::OrNode then "#{js(node.left)} || #{js(node.right)}"
        when Prism::IfNode
          raise Unsupported, "an if the TSX can't read" unless node.subsequent.is_a?(Prism::ElseNode)

          "#{js(node.predicate)} ? #{js(node.statements.body.first)} : #{js(node.subsequent.statements.body.first)}"
        when Prism::CallNode then call_js(node)
        else raise Unsupported, "#{node.slice[0, 30]}, which is Ruby the TSX can't spell"
        end
      end

      def call_js(node)
        name = node.name.to_s
        args = node.arguments&.arguments.to_a
        return name if node.receiver.nil? && args.empty? && @locals.include?(name)
        return "#{js(node.receiver)} #{OPERATORS.fetch(name)} #{js(args.first)}" if node.receiver && args.one? && OPERATORS.key?(name)
        return "#{js(node.receiver)}[#{js(args.first)}]" if node.receiver && args.one? && name == "[]"
        return "#{js(node.receiver)} === 0" if node.receiver && args.empty? && name == "zero?"
        return "#{js(node.receiver)}.toLowerCase().replaceAll(/[^a-z0-9]+/g, \"-\")" if node.receiver && args.empty? && name == "parameterize"
        return "!#{js(node.receiver)}" if name == "!" && node.receiver
        return "#{js(node.receiver)}#{METHODS.fetch(name)}" if node.receiver && args.empty? && METHODS.key?(name)
        return "String(#{js(node.receiver)})" if node.receiver && args.empty? && name == "to_s"
        return static_js(node) if static?(node)

        raise Unsupported, "#{node.slice[0, 30]}, which is Ruby the TSX can't spell"
      end

      def key(name) = name.match?(/\A[a-z_$][\w$]*\z/i) ? name : name.to_json

      def list(open, items, close)
        pad = open == "{" ? " " : ""
        one = "#{open}#{pad}#{items.join(", ")}#{pad}#{close}"
        return one if one.size <= 80 && items.none? { it.include?("\n") }

        "#{open}\n#{items.map { "  #{it.gsub("\n", "\n  ")}" }.join(",\n")}\n#{close}"
      end

      # Whether an expression reads no local, so the build can run it: a path helper, 5.megabytes.
      def static?(node) = @locals.none? { node.slice.match?(/\b#{it}\b/) } && !node.slice.match?(/\bdo\b|\bcapture\b|\blc_|[{]/)

      def static_value(node)
        DocsTsx.evaluated(DocsTsx.view.instance_eval(node.slice))
      rescue NameError, ArgumentError => error
        raise Unsupported, "#{node.slice[0, 30]}, which is Ruby the TSX can't evaluate (#{error.class})"
      end

      def static_js(node) = DocsTsx.expression(static_value(node))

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
        component = Lostcoords::Ui::Component.for(owner)
        own = DocsTsx.arguments_for(component) if component
        [ own, *DocsTsx.arguments.values ].compact.each do |declarations|
          arguments = declarations.select { Array(it["only"]).include?(part) }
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
        else
          if node.is_a?(Prism::CallNode) && node.name == :capture && node.block
            Expr.new(node.block.body.body.map { Emitter.new([ call(it.slice, nil) ]).source.gsub(/\s*\n\s*/, " ") }.join(" "))
          elsif node.is_a?(Prism::CallNode) && node.receiver.is_a?(Prism::CallNode) && node.receiver.name == :tag && node.receiver.receiver.nil?
            Expr.new(Emitter.new([ tag_element(node, code) ]).source.gsub(/\s*\n\s*/, " "))
          elsif node.is_a?(Prism::CallNode) && node.receiver.nil? && DocsTsx.helpers.include?(node.name.to_s)
            Expr.new(Emitter.new([ call(node.slice, nil) ]).source.gsub(/\s*\n\s*/, " "))
          elsif node.is_a?(Prism::CallNode) && static?(node) then static_value(node)
          else Expr.new(js(node))
          end
        end
      end

      def hash(node, code)
        node.elements.each_with_object({}) do |element, hash|
          if element.is_a?(Prism::AssocSplatNode) && element.value.is_a?(Prism::CallNode) && element.value.receiver.nil? && element.value.arguments.nil? && in_scope?(element.value.name.to_s)
            # **field, the builder's own attributes: written as {...field}.
            hash["...#{element.value.name}"] = true
            next
          end
          if element.is_a?(Prism::AssocSplatNode)
            # **{ "aria-hidden": true } and **a_helper(...) write their pairs.
            if element.value.is_a?(Prism::CallNode) && element.value.name.to_s.match?(/\Alc_\w+_trigger_attributes\z/)
              call = element.value
              arguments = call.arguments.arguments.to_a
              keywords = arguments.last.is_a?(Prism::KeywordHashNode) ? arguments.pop : nil
              fields = [ "id: #{js(arguments.first)}", *keywords&.elements.to_a.map { "#{it.key.unescaped}: #{js(it.value)}" } ]
              hash["...#{DocsTsx.camel(call.name.to_s)}({ #{fields.join(", ")} })"] = true
              next
            end
            splat = element.value.is_a?(Prism::HashNode) ? hash(element.value, code) : (static?(element.value) ? static_value(element.value) : nil)
            raise Unsupported, "a splat in #{code[0, 40]}" unless splat

            hash.merge!(splat)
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

    # The declarations (const photos = [...]) come first, then the markup.
    def source
      declarations, markup = @nodes.partition { it.is_a?(Assign) }
      body = markup.empty? ? [] : lines(markup)
      prelude = declarations.map { "const #{it.name} = #{it.js}" }
      [ *prelude, *("" if prelude.any? && body.any?), *body ].join("\n")
    end

    private
      # A list of siblings as lines: mixed text and elements stay on one line, as JSX would trim a break between them.
      def lines(nodes)
        nodes = trim(nodes)
        if nodes.any? { it.is_a?(Text) || it.is_a?(Output) } && nodes.size > 1 && nodes.none? { it.is_a?(Loop) }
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
        when Output then "{#{node.js}}"
        else node_lines(node).map(&:strip).join(" ")
        end
      end

      def node_lines(node)
        case node
        when Text, Output then [ inline(node).strip ]
        when Comment then [ "{/* #{node.text} */}" ]
        when Trigger
          kids = trim(node.children)
          body = [ "{(#{node.param}) => (", *indent(kids.size > 1 ? wrap(lines(kids)) : lines(kids)), ")}" ]
          element_with("#{node.owner}.Trigger", node.attributes.map { |name, value| prop(name, value) }, body)
        when Loop
          kids = trim(node.children)
          body = lines(kids)
          [ *node.collection.split("\n"), *indent(kids.size > 1 ? wrap(body) : body), "))}" ]
        when Element then element(node.tag, node.attributes.map { |name, value| html_attribute(name, value) }, node.children)
        when Call then call(node)
        end
      end

      def html_attribute(name, value)
        return "{#{name}}" if name.start_with?("...")

        value == true ? name : DocsTsx.attribute(name, value)
      end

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
        text = content.is_a?(Expr) ? Output.new(content.js) : (content.is_a?(String) || content.is_a?(Numeric) ? Text.new(content.to_s) : nil)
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

      def flatten(key, value) = DocsTsx.flatten(key, value)

      def prop(key, value) = key.start_with?("...") ? "{#{key}}" : DocsTsx.attribute(key.include?("-") ? key : DocsTsx.camel(key), value)

      def indent(lines) = lines.map { it.empty? ? it : "  #{it}" }
  end
end
