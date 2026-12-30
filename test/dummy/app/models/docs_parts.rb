require "prism"

module DocsParts
  # Short block names used in the examples.
  RECEIVERS = {
    lc_nav_list: "nav", lc_description_list: "list", lc_app_header: "header", lc_code_block: "code",
    lc_form_steps: "steps", lc_picker_panel: "panel", lc_reorder: "list", lc_snap_sheet: "sheet"
  }.freeze

  Part = Data.define(:component, :owner, :taker, :receiver, :method, :parent) do
    def name = method.name
    def rails_name = "#{receiver}.#{name}"
    def signature = KitBuilders.signature(rails_name, DocsParts.parameters(method), component, taker)
    def inputs = KitBuilders.inputs(method, component, taker)
    def tsx_name = "#{DocsTsx.pascal(owner)}.#{DocsTsx.pascal(taker)}"
    def tsx_signature = KitBuilders.tsx_signature(tsx_name, method, component, taker, nested)
    def tsx_inputs = KitBuilders.tsx_inputs(inputs, component, taker)
    def arguments = DocsTsx.arguments_for(component, taker)

    def nested = DocsParts.children(owner, taker)

    def tsx_tag
      return "<#{tsx_name} />" if nested.empty?

      "<#{tsx_name}>#{nested.map(&:tsx_tag).join}</#{tsx_name}>"
    end

    # A dock's nav yields the nav list's links, while its menu yields its own actions.
    def parts
      delegated = arguments.find { it["parts"] }
      return DocsParts.children(delegated["parts"]) if delegated

      nested.presence || DocsParts.children(owner)
    end
  end

  def self.for(helper)
    @parts ||= {}
    @parts[helper.to_sym] ||= build(helper.to_sym)
  end

  def self.children(owner, parent = nil) = self.for(owner).select { it.parent == parent }

  # The component spec names the public parts. Other builder methods, such as
  # NavList#current?, are implementation details with no TSX equivalent.
  def self.build(owner)
    # Menu and popover share Parts::Panel and LcPopoverTriggerProps.
    return [ self.for(:lc_popover).find { it.taker == :trigger }.with(owner:, receiver: "menu") ] if owner == :lc_menu

    component = Lostcoords::Ui::Component.for(owner)
    names = Lostcoords::Ui::Typescript.takers(DocsTsx.spec_for(component)) - component.helpers.map(&:to_s)
    return [] if names.empty?

    base = owner.to_s.delete_prefix("lc_")
    builder = Lostcoords::Ui::Parts.const_get(owner == :lc_popover ? "Panel" : base.camelize)
    names.map do |name|
      if owner == :lc_dock && name == "menu_action"
        Part.new(component, owner, :menu_action, "menu", Lostcoords::Ui::Parts::DockMenu.public_instance_method(:action), :menu)
      else
        Part.new(component, owner, name.to_sym, RECEIVERS.fetch(owner, base), builder.public_instance_method(name), nil)
      end
    end.sort_by { it.method.source_location.last }
  end

  # Keep Ruby's literal defaults for both def and define_method, including inherited parts.
  def self.parameters(method)
    path, line = method.source_location
    @parameters ||= {}
    @parameters[path] ||= Prism.parse_file(path).value.breadth_first_search_all { it.is_a?(Prism::DefNode) || it.is_a?(Prism::BlockNode) }
      .to_h { [ it.location.start_line, it.parameters&.slice&.delete_prefix("|")&.delete_suffix("|") ] }
    @parameters[path].fetch(line)
  end
end
