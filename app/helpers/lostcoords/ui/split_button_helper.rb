module Lostcoords::Ui
  module SplitButton
    extend Component
  end

  module SplitButtonHelper
    # One pill with a primary action and a toggle on its inline end that opens a menu of the block's
    # lc_menu_option items. label may be rendered HTML. Other attributes go on the wrapper.
    #
    #   <%= lc_split_button "Add expense", id: "add", href: new_expense_path, icon: "plus", menu_label: "More ways to add" do %>
    #     <%= lc_menu_option "Import a CSV", icon: "arrow-down-tray" %>
    #   <% end %>
    def lc_split_button(label, **options, &items)
      SplitButton.parse(options) => [ { id:, align:, href:, menu_label:, variant:, tone:, size:, icon:, icon_position:, block:, action_attributes:, toggle_attributes:, panel_attributes: }, attributes ]
      button = { variant: variant, tone: tone, size: size }
      action = lc_attributes({ data: { slot: "split-button-action" } }, action_attributes)
      primary = href ? lc_button_link_to(label, href, **button, icon: icon, icon_position: icon_position, **action) : lc_button(label, **button, icon: icon, icon_position: icon_position, **action)
      halves = lambda do |wiring|
        safe_join([ primary, lc_button(lc_icon("chevron-down", variant: :mini), **button, **lc_attributes({ aria: { label: menu_label }, data: { slot: "split-button-toggle" } }, wiring)) ])
      end
      wrapper = lc_attributes({ class: lc_class("lc-split-button", (:block if block), (variant if variant == :outline)), data: { slot: "split-button" } }, attributes)
      lc_panel(id: id, label: menu_label, kind: :menu, side: :bottom, align: align, attributes: wrapper, panel_attributes: lc_attributes({ data: { slot: "menu" } }, panel_attributes),
        default_trigger: halves, trigger_attributes: toggle_attributes, &items)
    end
  end
end
