require "prism"

# Reads the kit's helper files, so the docs list every public helper with its signature and inputs.
module KitBuilders
  HELPERS = Lostcoords::Ui::Engine.root.join("app/helpers/lostcoords/ui").to_s
  VALUE_NAMES = { Numeric => "a spacing step", Integer => "an integer", ActiveSupport::SafeBuffer => "rendered HTML" }.freeze

  Input = Data.define(:name, :default, :values, :doc)

  Builder = Data.define(:helper, :name, :parameters, :path, :line) do
    def signature = KitBuilders.signature(name, parameters, component, name)
    def inputs = KitBuilders.inputs(Lostcoords::Ui::Helpers.instance_method(name), component, name)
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
    Dir["#{HELPERS}/*_helper.rb"].sort.flat_map { |path| public_instance_methods_in(path) }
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
