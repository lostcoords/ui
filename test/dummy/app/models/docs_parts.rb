require "prism"

# Reads the builders that compound helpers yield from lib/lostcoords/ui/parts.rb, so the API reference
# lists card.header, dialog.footer and the rest next to the helper that yields them.
module DocsParts
  PATH = File.expand_path("../../../../lib/lostcoords/ui/parts.rb", __dir__)
  # Builder class => [ helper that yields it, block variable the examples use ]
  OWNERS = {
    "Dialog" => [ :lc_dialog, "dialog" ], "Alert" => [ :lc_alert, "alert" ],
    "Tabs" => [ :lc_tabs, "tabs" ], "NavList" => [ :lc_nav_list, "nav" ], "DescriptionList" => [ :lc_description_list, "list" ],
    "Toc" => [ :lc_toc, "toc" ], "AppHeader" => [ :lc_app_header, "header" ], "Dock" => [ :lc_dock, "dock" ], "DockMenu" => [ :lc_dock, "menu" ],
    "Panel" => [ :lc_popover, "popover" ], "Table" => [ :lc_table, "table" ]
  }.freeze

  Part = Data.define(:owner, :builder, :receiver, :name, :parameters) do
    def signature = KitBuilders.signature("#{receiver}.#{name}", parameters, component, taker)
    def inputs = KitBuilders.inputs(method, component, taker)
    def tsx_signature = KitBuilders.tsx_signature("#{DocsTsx.pascal(owner)}.#{DocsTsx.pascal(name)}", method, component, taker)
    def tsx_inputs = KitBuilders.tsx_inputs(inputs, component, taker)
    def method = Lostcoords::Ui::Parts.const_get(builder).instance_method(name)
    def component = Lostcoords::Ui::Component.for(owner)
    # The name its component declares its options under: the method's, or menu_action for the
    # dock menu's action beside the dock's own.
    def taker = builder == "DockMenu" ? :"menu_#{name}" : name
  end

  def self.for(component) = all.fetch(component, [])

  def self.all
    @all ||= Prism.parse_file(PATH).value.statements.body.first.body.body.first.body.body.grep(Prism::ClassNode).each_with_object({}) do |node, parts|
      owner, receiver = OWNERS[node.constant_path.slice]
      next unless owner

      (parts[owner] ||= []).concat public_methods_in(node).map { |method| Part.new(owner, node.constant_path.slice, receiver, method.name, method.parameters&.slice) }
    end
  end

  def self.public_methods_in(node)
    visible = true
    node.body.body.filter_map do |child|
      visible = false if child.is_a?(Prism::CallNode) && %i[private protected].include?(child.name) && child.arguments.nil?
      child if visible && child.is_a?(Prism::DefNode) && child.receiver.nil? && child.name != :initialize
    end
  end
end
