module Lostcoords::Ui
  module PrimitivesHelper
    # One pill with a primary action and a toggle on its inline end that opens a menu of the block's
    # lc_menu_option items. With href: the action is a link. label may be rendered HTML. action:,
    # toggle: and menu: add attributes to those parts; other attributes go on the wrapper.
    #
    #   <%= lc_split_button "Add expense", id: "add", href: new_expense_path, icon: "plus", menu_label: "More ways to add" do %>
    #     <%= lc_menu_option "Import a CSV", icon: "arrow-down-tray" %>
    #   <% end %>
    def lc_split_button(label, id:, href: nil, menu_label: lc_t("lostcoords.ui.menu.label"), variant: :primary, tone: :default, size: :md,
                        icon: nil, icon_position: :start, block: false, align: :end, action: {}, toggle: {}, menu: {}, **attributes, &items)
      variant = lc_option!(:variant, variant, Button::VARIANTS)
      size = lc_option!(:size, size, Button::SIZES)
      button = { variant: variant, tone: tone, size: size, icon: icon, icon_position: icon_position }
      action = lc_legacy_attributes({ class: lc_tw(LegacyHelper::SPLIT_BUTTON_PART, LegacyHelper::SPLIT_BUTTON_ACTION) }, action)
      primary = href ? lc_button_link_to(label, href, **button, **action) : lc_button(label, **button, **action)

      toggle_class = lc_button_class(variant: variant, tone: tone, size: size, extra: lc_tw(
        LegacyHelper::SPLIT_BUTTON_PART, LegacyHelper::SPLIT_BUTTON_TOGGLE, LegacyHelper::SPLIT_BUTTON_TOGGLE_WIDTHS.fetch(size),
        (LegacyHelper::SPLIT_BUTTON_DIVIDER unless variant == :outline)
      ))
      halves = lambda do |wiring|
        chevron = lc_icon("chevron-down", variant: :mini, **{ "aria-hidden": true })
        safe_join([ primary, tag.button(chevron, **lc_legacy_attributes({ type: "button", class: toggle_class, aria: { label: menu_label }, data: { slot: "split-button-toggle" } }, wiring)) ])
      end
      wrapper = lc_legacy_attributes({ class: lc_tw(LegacyHelper::SPLIT_BUTTON_BASE, ("flex w-full" if block)), data: { controller: "lc-menu", slot: "split-button" } }, attributes)
      lc_panel(id: id, label: menu_label, controller: "lc-menu", role: "menu", classes: lc_menu_popover_class(align: align), attributes: lc_legacy_attributes({ data: { slot: "menu" } }, menu),
        default_trigger: halves, trigger_attributes: toggle, wrapper_attributes: wrapper, &items)
    end
  end
end
