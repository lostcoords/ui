require_relative "panel_helper"

module Lostcoords::Ui
  module Popover
    extend Component
    component classes: %w[lc-popover], slots: %w[popover], attributes: %w[data-lc-popover], controllers: %w[lc-popover], events: %w[lc-popover:before-open lc-popover:close lc-popover:open]
    element :div
    argument :block, "Renders your own trigger with the attributes it yields", only: :trigger
    option :label, "Names the trigger, and the panel unless title: does", required: true
    option :title, "A heading that names the panel"
    Panel.trigger_options(self)
    key "Escape", "Closes it and puts focus back on its trigger"
    aria "aria-haspopup", "dialog, on the trigger, with aria-expanded while it is open and aria-controls naming it"
    aria "role=dialog", "The panel, named by label:; it isn't modal, and focus leaving it closes it"
  end

  module PopoverHelper
    # A button that opens a small panel of free content beside it: a short form, a few settings.
    # It takes the same trigger and placement options as lc_menu. A block yields a builder: popover.trigger { |attrs| … }
    # renders your own element as the trigger. With trigger: false only the panel renders, inside a
    # host of yours that carries data-controller="lc-popover" or data-lc-popover, such as a list row: any button in the
    # host whose aria-controls names the panel's id opens it beside that button, so a row can have
    # several. The panel closes on Escape, on a press outside and when focus moves elsewhere.
    # lc-popover:before-open fires on the host first, with { panel, opener }; cancel it to keep the
    # panel shut, or fill the panel there. Its host carries the lc-popover controller, or with
    # config.lostcoords_ui.delegated_panels on, data-lc-popover, which helpers/panels runs from the
    # document with no controller each.
    def lc_popover(**options, &block)
      Popover.parse(options) => [ { id:, label:, title:, align:, side:, trigger:, trigger_variant:, trigger_size:, icon:, trigger_attributes:, wrapper_attributes: }, attributes ]
      default_trigger = lc_panel_trigger(label, trigger, icon, trigger_variant, trigger_size)
      lc_panel(id: id, label: label, title: title.presence, controller: "lc-popover", role: "dialog", classes: "lc-popover", side: side, align: align, attributes: lc_attributes({ data: { slot: "popover" } }, attributes),
        default_trigger: default_trigger, trigger_attributes: trigger_attributes, wrapper_attributes: wrapper_attributes, &block)
    end
  end
end
