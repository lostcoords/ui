module Lostcoords::Ui
  module PopoverHelper
    # A button that opens a small panel of free content beside it: a short form, a few settings.
    # label: names the trigger; title: adds a heading that names the panel. It takes the same trigger
    # and placement options as lc_menu, including trigger: false. The panel closes on Escape, on a
    # press outside and when focus moves elsewhere.
    def lc_popover(id:, label:, title: nil, align: :end, side: :bottom, trigger: :button, trigger_variant: :secondary, trigger_size: :md, icon: "ellipsis-vertical", trigger_attributes: {}, wrapper_attributes: {}, **attributes, &block)
      default_trigger = lc_panel_trigger(label, trigger, icon, trigger_variant, trigger_size)
      lc_panel(id: id, label: label, title: title.presence, controller: "lc-popover", role: "dialog", classes: "lc-popover", side: side, align: align, attributes: lc_attributes({ data: { slot: "popover" } }, attributes),
        default_trigger: default_trigger, trigger_attributes: trigger_attributes, wrapper_attributes: wrapper_attributes, &block)
    end
  end
end
