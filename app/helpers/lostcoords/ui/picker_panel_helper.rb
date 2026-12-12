module Lostcoords::Ui
  module PickerPanel
    extend Component
    component classes: %w[lc-picker-panel lc-picker-panel--lg lc-picker-option],
      slots: %w[picker-panel picker-panel-body picker-panel-empty picker-panel-error picker-panel-footer picker-panel-loading picker-panel-search picker-panel-search-input picker-panel-status picker-panel-tabs picker-panel-trigger], variables: %w[--lc-picker-panel-width]
    element :dialog
    option :id, "The dialog's id, which data-lc-dialog-open=\"<id>\" on an element opens it by", required: true
    option :label, "Names the dialog", required: true
    option :size, "Its width from sm up", %i[md lg]
  end

  module PickerPanelHelper
    # The panel a picker opens: a search field over tabs over a scrolling body of options. It is a
    # modal <dialog> at every width, so focus stays in it: a sheet on phones, and from sm up a
    # panel beside its trigger that a press outside closes. It yields a builder
    # whose parts stack in order: panel.search, panel.tabs, panel.body (the part that scrolls) and
    # panel.footer. Any element with data-lc-dialog-open="<id>" opens it. lc_emoji_picker is built
    # on it; a picker of your own that fills it as it opens and places it beside its trigger extends
    # CatalogPicker (lostcoords/ui/helpers/catalog_picker).
    def lc_picker_panel(**options, &block)
      PickerPanel.parse(options) => [ { id:, label:, size: }, attributes ]
      lc_label!(id, :id)
      lc_label!(label, :label)
      content = capture(Parts::PickerPanel.new(self), &block) if block
      defaults = { class: [ lc_class("lc-picker-panel", (size unless size == :md)), lc_glass_classes(:picker) ], data: { slot: "picker-panel", side: :bottom, align: :start } }
      lc_sheet(**lc_attributes(defaults, attributes, { id: id, aria: { label: label } })) { content }
    end
  end
end
