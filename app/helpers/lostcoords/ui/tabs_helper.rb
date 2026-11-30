module Lostcoords::Ui
  module TabsHelper
    # Panels of one view behind a row of tabs. It yields a builder; each `tabs.panel "Label" do … end`
    # adds a tab and its panel. Arrow keys move between tabs and select as they go; Home and End
    # jump to the ends. selected: is the value (or label) of the tab shown first.
    # list_attributes: go to the tab list. For pages with their own URLs, use lc_nav_list.
    def lc_tabs(id:, label:, selected: nil, list_attributes: {}, **attributes, &block)
      lc_label!(id, :id)
      lc_label!(label, :label)
      tabs = Parts::Tabs.new(self)
      capture(tabs, &block) if block
      raise ArgumentError, "lc_tabs needs at least one panel" if tabs.panels.empty?

      selected = (selected || tabs.panels.first.value).to_s
      raise ArgumentError, "selected tab #{selected.inspect} has no panel" unless tabs.panels.any? { |panel| panel.value == selected }

      # Ids come from each panel's place, so any label works (Japanese, emoji, punctuation); the value
      # stays in data-value.
      list = tag.div(**lc_attributes({ class: "lc-toggle-group lc-toggle-group--segmented", data: { slot: "tabs-list" } }, list_attributes, { role: "tablist", aria: { label: label } })) do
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
