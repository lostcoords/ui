require "prism"

# Reads the kit's helper files, so the docs list every public helper with its signature.
module KitBuilders
  HELPERS = Lostcoords::Ui::Engine.root.join("app/helpers/lostcoords/ui").to_s

  Builder = Data.define(:helper, :name, :parameters, :path, :line) do
    def signature = parameters ? "#{name}(#{parameters})" : name.to_s

    def component?
      !name.to_s.end_with?("_class") &&
        !%i[lc_tw lc_alert_icon].include?(name) &&
        (helper != "EmojiPickerHelper" || name == :lc_emoji_picker)
    end
  end

  def self.all
    definitions.reject(&:component?)
  end

  def self.definitions
    Dir["#{HELPERS}/*_helper.rb"].sort.flat_map { |path| public_instance_methods_in(path) }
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
