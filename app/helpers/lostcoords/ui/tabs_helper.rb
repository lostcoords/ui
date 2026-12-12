module Lostcoords::Ui
  module Tabs
    extend Component
    component classes: %w[lc-tabs], slots: %w[tabs tabs-list tabs-panel tabs-trigger], controllers: %w[lc-tabs], events: %w[lc-tabs:change]
    element :div, only: %i[lc_tabs panel]
    option :id, "The id each tab's and panel's id starts from", required: true
    option :label, "Names the tab list", required: true
    option :selected, "The value (or label) of the tab shown first; the first by default"
    option :list_attributes, "Attributes for the tab list", default: {}
    argument :label, "The tab's text", only: :panel
    option :value, "What selected: and lc-tabs:change call it; its label by default", only: :panel
    removed :orientation, "tabs are horizontal", "0.18.0"
    removed :activation, "tabs activate on focus", "0.18.0"
    pattern "tabs"
    key %w[ArrowLeft ArrowRight], "Selects the previous or next tab and shows its panel; past either end it wraps round, and in right-to-left text the arrows swap"
    key %w[Home End], "Selects the first or the last tab"
    aria "role=tablist", "The row of tabs, named by label:"
    aria "role=tab", "Each tab, with aria-controls naming its panel; only the selected tab is in the Tab order"
    aria "aria-selected", "true on the tab whose panel shows"
    aria "role=tabpanel", "Each panel, named by its tab; the others are hidden"
  end

  module TabsHelper
    # Panels of one view behind a row of tabs. It yields a builder; each `tabs.panel "Label" do … end`
    # adds a tab and its panel. Arrow keys move between tabs and select as they go; Home and End
    # jump to the ends. For pages with their own URLs, use lc_nav_list.
    def lc_tabs(**options, &block)
      Tabs.parse(options) => [ { id:, label:, selected:, list_attributes: }, attributes ]
      lc_label!(id, :id)
      lc_label!(label, :label)
      tabs = Parts::Tabs.new(self)
      capture(tabs, &block) if block
      raise ArgumentError, "lc_tabs needs at least one panel" if tabs.panels.empty?

      selected = (selected || tabs.panels.first.value).to_s
      raise ArgumentError, "selected tab #{selected.inspect} has no panel" unless tabs.panels.any? { |panel| panel.value == selected }

      # Ids come from each panel's place, so any label works (Japanese, emoji, punctuation); the value
      # stays in data-value. One tab is always selected, so the list draws its sliding fill
      # (data-lc-selected, as on lc_toggle_group).
      list = tag.div(**lc_attributes({ class: "lc-toggle-group lc-toggle-group--segmented", data: { slot: "tabs-list", lc_selected: "" } }, list_attributes, { role: "tablist", aria: { label: label } })) do
        safe_join(tabs.panels.each_with_index.map do |panel, index|
          active = panel.value == selected
          tag.button(panel.label, type: "button", role: "tab", id: "#{id}-#{index}-tab", tabindex: (active ? 0 : -1),
            aria: { selected: active, controls: "#{id}-#{index}-panel" },
            data: { slot: "tabs-trigger", value: panel.value, lc_tabs_target: "tab", action: "click->lc-tabs#select keydown->lc-tabs#navigate" })
        end)
      end
      panels = tabs.panels.each_with_index.map do |panel, index|
        defaults = { role: "tabpanel", id: "#{id}-#{index}-panel", tabindex: 0, hidden: (panel.value != selected),
          aria: { labelledby: "#{id}-#{index}-tab" }, data: { slot: "tabs-panel", lc_tabs_target: "panel" } }
        tag.div(panel.content, **lc_attributes(defaults, panel.attributes))
      end
      tag.div(safe_join([ list, *panels ]), **lc_attributes({ id: id, class: "lc-tabs", data: { slot: "tabs", controller: "lc-tabs" } }, attributes))
    end
  end
end
