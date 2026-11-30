module Lostcoords::Ui
  module SplitButtonHelper
    # One pill with a primary action and a toggle on its inline end that opens a menu of the block's
    # lc_menu_option items. With href: the action is a link. label may be rendered HTML.
    # action_attributes:, toggle_attributes: and menu_attributes: go to those parts; other
    # attributes go on the wrapper.
    #
    #   <%= lc_split_button "Add expense", id: "add", href: new_expense_path, icon: "plus", menu_label: "More ways to add" do %>
    #     <%= lc_menu_option "Import a CSV", icon: "arrow-down-tray" %>
    #   <% end %>
    def lc_split_button(label, id:, href: nil, menu_label: lc_t("lostcoords.ui.menu.label"), variant: :primary, tone: :default, size: :md,
                        icon: nil, icon_position: :start, block: false, align: :end, action_attributes: {}, toggle_attributes: {}, menu_attributes: {}, **attributes, &items)
      button = { variant: variant, tone: tone, size: size }
      action = lc_attributes({ data: { slot: "split-button-action" } }, action_attributes)
      primary = href ? lc_button_link_to(label, href, **button, icon: icon, icon_position: icon_position, **action) : lc_button(label, **button, icon: icon, icon_position: icon_position, **action)
      halves = lambda do |wiring|
        safe_join([ primary, lc_button(lc_icon("chevron-down", variant: :mini), **button, **lc_attributes({ aria: { label: menu_label }, data: { slot: "split-button-toggle" } }, wiring)) ])
      end
      wrapper = lc_attributes({ class: lc_class("lc-split-button", (:block if block), (variant if variant.to_sym == :outline)), data: { slot: "split-button" } }, attributes)
      lc_panel(id: id, label: menu_label, controller: "lc-menu", role: "menu", classes: "lc-menu", side: :bottom, align: align, attributes: lc_attributes({ data: { slot: "menu" } }, menu_attributes),
        default_trigger: halves, trigger_attributes: toggle_attributes, wrapper_attributes: wrapper, &items)
    end
  end
end
