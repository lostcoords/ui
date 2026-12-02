require "prism"

# Reads the kit's helper files, so the docs list every public helper with its signature.
module KitBuilders
  HELPERS = Lostcoords::Ui::Engine.root.join("app/helpers/lostcoords/ui").to_s

  Builder = Data.define(:helper, :name, :parameters, :path, :line) do
    # The helper's own positional arguments, then the options its component declares, then what
    # the rest of its keywords go to.
    def signature
      return parameters ? "#{name}(#{parameters})" : name.to_s unless component

      declared = component.options_for(name).map { |option| option.required ? "#{option.name}:" : "#{option.name}: #{KitBuilders.source(option.default)}" }
      rest = name == :lc_form_with ? "**form_with" : "**attributes"
      "#{name}(#{parameters.sub(/\*\*options\b/, [ *declared, rest ].join(', '))})"
    end

    def component = Lostcoords::Ui::Component.for(name)

    # Every public helper renders a component, except the class merger for a host's own elements.
    def component? = name != :lc_tw
  end

  def self.all
    definitions.reject(&:component?)
  end

  def self.definitions
    Dir["#{HELPERS}/*_helper.rb"].sort.flat_map { |path| public_instance_methods_in(path) }
  end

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
