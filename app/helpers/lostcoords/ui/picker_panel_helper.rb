module Lostcoords::Ui
  module PickerPanel
    # The panel's width from sm up.
    SIZES = %i[md lg].freeze
  end

  module PickerPanelHelper
    # The panel a picker opens: a search field over tabs over a scrolling body of options. It is a
    # modal <dialog> at every width, so focus stays in it: a sheet on phones, and from sm up a
    # panel beside its trigger that a press outside closes. label: names it. It yields a builder
    # whose parts stack in order: panel.search, panel.tabs, panel.body (the part that scrolls) and
    # panel.footer. lc_emoji_picker is built on it; a picker of your own opens it from a controller
    # that extends CatalogPicker (lostcoords/ui/helpers/catalog_picker).
    def lc_picker_panel(id:, label:, size: :md, **attributes, &block)
      lc_label!(id, :id)
      lc_label!(label, :label)
      size = lc_option!(:size, size, PickerPanel::SIZES)
      content = capture(Parts::PickerPanel.new(self), &block) if block
      defaults = { class: [ lc_class("lc-picker-panel", (size unless size == :md)), lc_glass_classes(:picker) ], data: { slot: "picker-panel", side: :bottom, align: :start } }
      lc_sheet(**lc_attributes(defaults, attributes, { id: id, aria: { label: label } })) { content }
    end
  end
end
