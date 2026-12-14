require "prism"

# Reads the kit's helper files, so the docs list every public helper with its signature and inputs.
module KitBuilders
  HELPERS = Lostcoords::Ui::Engine.root.join("app/helpers/lostcoords/ui").to_s
  VALUE_NAMES = { Numeric => "a spacing step", Integer => "an integer", ActiveSupport::SafeBuffer => "rendered HTML" }.freeze

  Input = Data.define(:name, :default, :values, :doc)

  Builder = Data.define(:helper, :name, :parameters, :path, :line) do
    def signature = KitBuilders.signature(name, parameters, component, name)
    def inputs = KitBuilders.inputs(Lostcoords::Ui::Helpers.instance_method(name), component, name)
    def tsx_name = DocsTsx.pascal(name)
    def tsx? = DocsTsx.helpers.include?(name.to_s)
    def tsx_signature = KitBuilders.tsx_signature(tsx_name, Lostcoords::Ui::Helpers.instance_method(name), component, name, DocsParts.for(name).map { "#{tsx_name}.#{DocsTsx.pascal(it.name)}" })
    def tsx_inputs = KitBuilders.tsx_inputs(inputs, component, name)
    def component = Lostcoords::Ui::Component.for(name)

    # Every public helper renders a component, except the class merger for a host's own elements
    # and the layout's module preloads, which the Performance guide documents.
    def component? = !%i[lc_tw lc_module_preload_tags lc_controller_preload_tags].include?(name)
  end

  # The helpers for a host's own elements.
  def self.all
    definitions.select { |builder| builder.name == :lc_tw }
  end

  def self.definitions
    @definitions ||= Dir["#{HELPERS}/*_helper.rb"].flat_map { |path| public_instance_methods_in(path) }
  end

  # A helper's or a part's own positional arguments, then the options its component declares for
  # it, then what the rest of its keywords go to.
  def self.signature(name, parameters, component, taker)
    declared = component.options_for(taker).map { |option| option.required ? "#{option.name}:" : "#{option.name}: #{source(option.default)}" }
    "#{name}(#{parameters.to_s.sub(/\*\*(options|attributes)\b/) { [ *declared, "**attributes" ].join(', ') }})".delete_suffix("()")
  end

  # The rows of an inputs table, in the signature's order. Every line of docs is the component's:
  # an option's, an argument's, or for the rest and the block what they are unless it says.
  def self.inputs(method, component, taker)
    docs = component.arguments_for(taker).to_h { |argument| [ argument.name, argument.doc ] }
    method.parameters.flat_map do |kind, name|
      case kind
      when :req then Input.new(name, "Required", nil, docs.fetch(name))
      when :opt, :rest then Input.new(name, "Optional", nil, docs.fetch(name))
      when :block then Input.new(name, "Captured block", nil, docs[name] || docs[:block] || "Its content")
      when :keyrest
        options = component.options_for(taker).map { |option| Input.new(option.name, (option.required ? "Required" : source(option.default)), values(option), option.doc) }
        [ *options, Input.new(:attributes, "{}", nil, docs[:attributes] || "HTML attributes for its root element; class:, data: and aria: add to its own") ]
      end
    end
  end

  # The same as the TSX component is written: its opening tag with the options as camelCase props at their defaults
  # (a required one bare, one with no default as `name?`), then the content as children and the parts it takes, each a
  # static member of the component.
  #
  #   <LcDialog id title description? open={false} {...attributes}>
  #     {children}
  #     <LcDialog.Close />
  #   </LcDialog>
  def self.tsx_signature(name, method, component, taker, parts = [])
    content = false
    props = method.parameters.flat_map do |kind, parameter|
      case kind
      when :req, :opt then children?(component, taker, parameter) ? (content = true; []) : [ DocsTsx.camel(parameter) ]
      when :block then (content = true; [])
      when :keyrest
        component.options_for(taker).map { |option| tsx_prop(option) } + [ "{...attributes}" ]
      else []
      end
    end.uniq
    open = props.empty? ? "<#{name}" : "<#{name} #{props.join(" ")}"
    body = [ *("{children}" if content), *parts.map { "<#{it} />" } ]
    return "#{open} />" if body.empty?

    one = "#{open}>#{body.join}</#{name}>"
    return one if one.size <= 90 && parts.empty?

    opening = open.size <= 90 ? "#{open}>" : "<#{name}\n#{props.map { "  #{it}" }.join("\n")}\n>"
    "#{opening}\n#{body.map { "  #{it}" }.join("\n")}\n</#{name}>"
  end

  # One option as a prop of the opening tag.
  def self.tsx_prop(option)
    return DocsTsx.camel(option.name) if option.required

    default = default_of(option)
    default = default.to_s if default.is_a?(Symbol)
    default.nil? ? "#{DocsTsx.camel(option.name)}?" : DocsTsx.attribute(DocsTsx.camel(option.name), default)
  end

  # Whether an argument is the content, which the TSX takes as children.
  def self.children?(component, taker, name)
    name.to_s == "content" || Array(Lostcoords::Ui::Spec.read(component.name)["arguments"]).any? { it["name"] == name.to_s && it["as"] == "children" }
  end

  # The rows of the inputs table as the TSX component takes them.
  def self.tsx_inputs(inputs, component, taker)
    options = component.options_for(taker).index_by { it.name.to_s }
    inputs.map do |input|
      option = options[input.name.to_s]
      name = input.name == :block || children?(component, taker, input.name) ? "children" : DocsTsx.camel(input.name)
      default = option && !option.required ? DocsTsx.literal(default_of(option)) : input.default
      values = option&.values&.map { |value| VALUE_NAMES.fetch(value) { DocsTsx.literal(value) } }&.join(" · ")
      Input.new(name, default, values, DocsTsx.prose(input.doc))
    end
  end

  def self.default_of(option) = option.default.respond_to?(:call) ? I18n.with_locale(:en) { option.default.call } : option.default

  def self.values(option) = option.values&.map { |value| VALUE_NAMES.fetch(value) { value.inspect } }&.join(" · ")

  # A default as the docs print it: a translated one in English.
  def self.source(value)
    (value.respond_to?(:call) ? I18n.with_locale(:en) { value.call } : value).inspect
  end

  def self.markdown
    all.map { |builder| "- `#{builder.signature}` (#{builder.helper})" }.join("\n")
  end

  def self.public_instance_methods_in(path)
    namespace = Prism.parse_file(path).value.statements.body.grep(Prism::ModuleNode).first
    # A helper file holds its option lists in a plain module, then the helper module itself.
    helper = namespace.body.body.grep(Prism::ModuleNode).find { |node| node.constant_path.slice.end_with?("Helper") }
    visible = true
    helper.body.body.filter_map do |node|
      visible = false if node.is_a?(Prism::CallNode) && node.name == :private && node.arguments.nil?
      next unless visible && node.is_a?(Prism::DefNode) && node.receiver.nil?

      Builder.new(helper.constant_path.slice, node.name, node.parameters&.slice, path, node.location.start_line)
    end
  end
end
