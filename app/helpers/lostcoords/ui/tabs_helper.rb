module Lostcoords::Ui
  module Tabs
    extend Component
    component classes: %w[lc-tabs], slots: %w[tabs tabs-list tabs-panel tabs-trigger], controllers: %w[lc-tabs]
    event "lc-tabs:change", "A tab is selected", detail: { value: "The tab's data-value" }
    element :div, only: %i[lc_tabs panel]
    option :id, "The id each tab's and panel's id starts from", required: true
    option :label, "Names the tab list", required: true
    option :value, "The value (or label) of the tab shown first; the first by default", only: :lc_tabs
    option :tab_param, "A query parameter that keeps the open tab in the page's address, rewritten as a tab is chosen (Back doesn't walk through tabs), so a form in a panel that redirects back, or a reload, lands on the same tab; the tab shown first is the one the address names, unless value: says otherwise", only: :lc_tabs
    option :list_attributes, "Attributes for the tab list", default: {}
    argument :label, "The tab's text", only: :panel
    option :value, "What lc_tabs' value: and lc-tabs:change call it; its label by default", only: :panel
    removed :selected, "use value:", "0.24.0"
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
    # jump to the ends. tab_param: keeps the open tab in the address. For pages with their own URLs, use lc_nav_list.
    def lc_tabs(**options, &block)
      Tabs.parse(options) => [ { id:, label:, value:, tab_param:, list_attributes: }, attributes ]
      lc_label!(id, :id)
      lc_label!(label, :label)
      tabs = Parts::Tabs.new(self)
      capture(tabs, &block) if block
      raise ArgumentError, "lc_tabs needs at least one panel" if tabs.panels.empty?

      lc_label!(tab_param, :tab_param) unless tab_param.nil?
      if value.nil? && tab_param
        named = request&.query_parameters&.dig(tab_param)
        value = named if tabs.panels.any? { |panel| panel.value == named }
      end
      selected = (value || tabs.panels.first.value).to_s
      raise ArgumentError, "value: #{selected.inspect} names no panel" unless tabs.panels.any? { |panel| panel.value == selected }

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
      tag.div(safe_join([ list, *panels ]), **lc_attributes({ id: id, class: "lc-tabs", data: { slot: "tabs", controller: "lc-tabs", lc_tabs_param_value: tab_param } }, attributes))
    end
  end
end
