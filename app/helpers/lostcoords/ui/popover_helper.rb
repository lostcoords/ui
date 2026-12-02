module Lostcoords::Ui
  module PopoverHelper
    # A button that opens a small panel of free content beside it: a short form, a few settings.
    # label: names the trigger; title: adds a heading that names the panel. It takes the same trigger
    # and placement options as lc_menu. A block yields a builder: popover.trigger { |attrs| … }
    # renders your own element as the trigger. With trigger: false only the panel renders, inside a
    # host of yours that carries data-controller="lc-popover", such as a list row: any button in the
    # host whose aria-controls names the panel's id opens it beside that button, so a row can have
    # several. The panel closes on Escape, on a press outside and when focus moves elsewhere.
    # lc-popover:before-open fires on the host first, with { panel, opener }; cancel it to keep the
    # panel shut, or fill the panel there.
    def lc_popover(id:, label:, title: nil, align: :end, side: :bottom, trigger: :button, trigger_variant: :secondary, trigger_size: :md, icon: "ellipsis-vertical", trigger_attributes: {}, wrapper_attributes: {}, **attributes, &block)
      default_trigger = lc_panel_trigger(label, trigger, icon, trigger_variant, trigger_size)
      lc_panel(id: id, label: label, title: title.presence, controller: "lc-popover", role: "dialog", classes: "lc-popover", side: side, align: align, attributes: lc_attributes({ data: { slot: "popover" } }, attributes),
        default_trigger: default_trigger, trigger_attributes: trigger_attributes, wrapper_attributes: wrapper_attributes, &block)
    end
  end
end
