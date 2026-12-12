require_relative "panel_helper"

module Lostcoords::Ui
  module Popover
    extend Component
    component classes: %w[lc-popover], slots: %w[popover], attributes: %w[data-lc-popover data-lc-popover-hover data-lc-popover-target]
    event "lc-popover:before-open", "The popover is about to open; cancel it to keep it shut", detail: { panel: "The popover panel", opener: "The element that opened it, or null" }, cancelable: true
    event "lc-popover:close", "The popover has closed, however it closed"
    event "lc-popover:open", "The popover has opened"
    element :div
    argument :block, "Renders your own trigger with the attributes it yields", only: :trigger
    option :label, "Names the trigger, and the panel unless title: does", required: true
    option :title, "A heading that names the panel"
    Panel.trigger_options(self, kind: :popover)
    flag :hover, "A hint: it also opens while a mouse rests on the trigger and closes when the pointer leaves the trigger and the panel. A tap, a click or a key toggles it as for any popover, and a click while it is open from a hover keeps it open"
    key "Escape", "Closes it and puts focus back on its trigger"
    aria "aria-haspopup", "dialog, on the trigger, with aria-expanded while it is open and aria-controls naming it"
    aria "role=dialog", "The panel, named by label:; it isn't modal, and focus leaving it closes it"
  end

  module PopoverHelper
    # A button that opens a small panel of free content beside it: a short form, a few settings.
    # It takes the same trigger and placement options as lc_menu. A block yields a builder: popover.trigger { |attrs| … }
    # renders your own element as the trigger. With trigger: false only the panel renders, inside an
    # element of yours marked data-lc-popover, such as a list row: any button in it whose
    # aria-controls names the panel's id opens it beside that button, so a row can have several.
    # The panel closes on Escape, on a press outside and when focus moves elsewhere.
    # lc-popover:before-open fires on the host first, with { panel, opener }; cancel it to keep the
    # panel shut, or fill the panel there. Its host is marked data-lc-popover, which helpers/panels
    # runs from the document with no controller each; reach it from your code with
    # panelFor(element). class: places the host, which holds the trigger and the panel (the panel
    # itself with trigger: false); panel_attributes: reach the panel, such as its width.
    def lc_popover(**options, &block)
      Popover.parse(options) => [ { id:, label:, title:, align:, side:, trigger:, trigger_variant:, trigger_size:, icon:, trigger_attributes:, panel_attributes:, hover: }, attributes ]
      default_trigger = lc_panel_trigger(label, trigger, icon, trigger_variant, trigger_size)
      lc_panel(id: id, label: label, title: title.presence, kind: :popover, side: side, align: align, attributes: attributes, panel_attributes: lc_attributes({ data: { slot: "popover" } }, panel_attributes),
        default_trigger: default_trigger, trigger_attributes: trigger_attributes, host_data: ({ lc_popover_hover: "" } if hover), &block)
    end
  end
end
