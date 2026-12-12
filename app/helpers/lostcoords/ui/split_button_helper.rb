require_relative "panel_helper"
require_relative "button_helper"

module Lostcoords::Ui
  module SplitButton
    extend Component
    component classes: %w[lc-split-button lc-split-button--block lc-split-button--outline], slots: %w[split-button split-button-action split-button-toggle]
    element :div
    argument :label, "The action's text, or rendered HTML"
    argument :items, "The menu's lc_menu_option items"
    Panel.trigger_options(self, trigger: false)
    option :href, "Makes the action a link"
    option :menu_label, "Names the toggle and its menu", default: -> { Support.t("lostcoords.ui.menu.label") }
    Button.options.each { |button| option button.name, "As on lc_button", button.values, default: button.default unless button.only.any? }
    option :action_attributes, "Attributes for the action", default: {}
    option :toggle_attributes, "Attributes for the toggle", default: {}
    option :menu_attributes, "Attributes for the menu", default: {}
  end

  module SplitButtonHelper
    # One pill with a primary action and a toggle on its inline end that opens a menu of the block's
    # lc_menu_option items. label may be rendered HTML. Other attributes go on the wrapper.
    #
    #   <%= lc_split_button "Add expense", id: "add", href: new_expense_path, icon: "plus", menu_label: "More ways to add" do %>
    #     <%= lc_menu_option "Import a CSV", icon: "arrow-down-tray" %>
    #   <% end %>
    def lc_split_button(label, **options, &items)
      SplitButton.parse(options) => [ { id:, align:, href:, menu_label:, variant:, tone:, size:, icon:, icon_position:, block:, action_attributes:, toggle_attributes:, menu_attributes: }, attributes ]
      button = { variant: variant, tone: tone, size: size }
      action = lc_attributes({ data: { slot: "split-button-action" } }, action_attributes)
      primary = href ? lc_button_link_to(label, href, **button, icon: icon, icon_position: icon_position, **action) : lc_button(label, **button, icon: icon, icon_position: icon_position, **action)
      halves = lambda do |wiring|
        safe_join([ primary, lc_button(lc_icon("chevron-down", variant: :mini), **button, **lc_attributes({ aria: { label: menu_label }, data: { slot: "split-button-toggle" } }, wiring)) ])
      end
      wrapper = lc_attributes({ class: lc_class("lc-split-button", (:block if block), (variant if variant == :outline)), data: { slot: "split-button" } }, attributes)
      lc_panel(id: id, label: menu_label, controller: "lc-menu", role: "menu", classes: "lc-menu", side: :bottom, align: align, attributes: lc_attributes({ data: { slot: "menu" } }, menu_attributes),
        default_trigger: halves, trigger_attributes: toggle_attributes, wrapper_attributes: wrapper, &items)
    end
  end
end
