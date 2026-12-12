module Lostcoords::Ui
  module Tabs
    extend Component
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
            data: { slot: "tabs-trigger", value: panel.value })
        end)
      end
      panels = tabs.panels.each_with_index.map do |panel, index|
        defaults = { role: "tabpanel", id: "#{id}-#{index}-panel", tabindex: 0, hidden: (panel.value != selected),
          aria: { labelledby: "#{id}-#{index}-tab" }, data: { slot: "tabs-panel" } }
        tag.div(panel.content, **lc_attributes(defaults, panel.attributes))
      end
      tag.div(safe_join([ list, *panels ]), **lc_attributes({ id: id, class: "lc-tabs", data: { slot: "tabs", controller: "lc-tabs", lc_tabs_param: tab_param } }, attributes))
    end
  end
end
