require_relative "toggle_helper"

module Lostcoords::Ui
  module ToggleGroup
    extend Component
    component classes: %w[lc-toggle-group--adaptive lc-toggle-group--grid lc-toggle-group--pills lc-toggle-group--scroll lc-toggle-group--scroll-narrow lc-toggle-group--segmented lc-toggle-group--stacked],
      slots: %w[toggle-group], variables: %w[--lc-toggle-group-inset], attributes: %w[data-lc-selected]
    element :div, option: :as
    option :label, "Names the group", required: true
    option :name, "Makes its items native radios inside labels, which bring their own arrows, form value and reset"
    option :selection, "kit has the group keep its own choice (arrows, a click, Space on the checked one); app leaves it to your controller: the items are buttons carrying aria-checked as rendered, which your controller moves, with no lc-selection on the group", %i[kit app]
    option :value, "The selected item's value; a button group without one starts with nothing selected"
    option :as, ":nav makes its items links, the current one marked with aria-current", %i[div nav]
    option :variant, "segmented is one track with a sliding selection; pills lays the items out as chips", %i[segmented pills]
    option :size, "Sizes pills", %i[md sm lg]
    option :layout, "Shapes a segmented track: stacked puts each icon over its label, adaptive fills the width and stacks only while the group is narrow, grid fills the width in rows of columns: items whose labels may wrap", %i[inline stacked adaptive grid]
    option :columns, "With layout: :grid, the items in a row, 2 to 6", [ 2, 3, 4, 5, 6 ], default: nil
    option :scroll, "true keeps one row that scrolls sideways, its edges fading; pills also take :narrow, which scrolls only while the nearest container is narrow (a container query, so an ancestor must be a container, such as @container)", [ false, true, :narrow ]
    # What its items render, and so which of their arguments apply.
    ITEM_ARGUMENTS = { links: %i[href current], radios: %i[value checked], buttons: %i[value selected] }.freeze
    pattern "radio", "Radio group"
    key %w[ArrowLeft ArrowRight ArrowUp ArrowDown], "Chooses the previous or next item; past either end it wraps round"
    aria "role=radiogroup", "The group, named by label:; with as: :nav, a <nav> of links instead"
    aria "role=radio", "Each item, aria-checked on the one chosen, which alone is in the Tab order; with name:, native radios"
  end

  module ToggleGroupItem
    extend Component
    component slots: %w[toggle-group-item]
    element :a, :label, :button
    argument :label, "Its text; or pass a block"
    option :value, "In a named or button group: its value; the label by default"
    option :selected, "In a button group: starts selected; by default it is selected when its value is the group's", [ true, false ], default: nil
    option :checked, "In a named group: starts checked; by default it is checked when its value is the group's", [ true, false ], default: nil
    option :href, "In a nav group: where it links"
    option :current, "In a nav group: as on lc_toggle", Toggle.values(:current), default: nil
    option :icon, "As on lc_toggle"
    flag :icon_only, "As on lc_toggle"
    option :input_attributes, "In a named group: attributes for the radio", default: {}
  end

  module ToggleGroupHelper
    # One choice from a few options. The group decides what its items render: native radios with
    # name:, links with as: :nav, otherwise radio buttons whose selection lives in the lc-selection
    # controller.
    def lc_toggle_group(**options, &block)
      ToggleGroup.parse(options) => [ { label:, name:, value:, selection:, as:, variant:, size:, layout:, columns:, scroll: }, attributes ]
      lc_label!(label, :label)
      raise ArgumentError, "size: sizes pills; a segmented toggle group has one size" if variant == :segmented && size != :md
      raise ArgumentError, "layout: shapes a segmented track; pills wrap" if variant == :pills && layout != :inline
      raise ArgumentError, "Invalid scroll: :narrow. Expected one of: false, true" if scroll == :narrow && variant != :pills
      raise ArgumentError, "a nav toggle group marks its current link; it takes no name: or value:" if as == :nav && (name || value)
      raise ArgumentError, "layout: :grid needs columns:, and only a grid takes them" if (layout == :grid) != !columns.nil?
      raise ArgumentError, "a grid wraps its items into rows; it doesn't scroll" if layout == :grid && scroll

      raise ArgumentError, "selection: :app leaves the choice to your controller; a nav or named group has its own (links, native radios)" if selection == :app && (as == :nav || name)

      mode = as == :nav ? :links : (name ? :radios : :buttons)
      group = { mode: mode, name: name, value: value&.to_s, variant: variant, size: size, selection: selection, selected: false }
      content = lc_toggle_group_within(group) { capture(&block) if block }
      classes = lc_class("lc-toggle-group", variant, (layout unless layout == :inline), (scroll == :narrow ? :scroll_narrow : (:scroll if scroll)))
      # data-lc-selected: an item is chosen, so a segmented track draws its sliding fill. lc-selection
      # keeps it as the choice changes; a stylesheet rule that looked inside every group for a chosen
      # item was the costliest on a page of them.
      defaults = { class: classes, style: ("--_lc-toggle-columns: #{columns}" if columns), data: { slot: "toggle-group", lc_selected: ("" if group[:selected] && selection == :kit) } }
      return tag.nav(content, **lc_attributes(defaults, attributes, { aria: { label: label } })) if mode == :links

      defaults[:data].merge!(controller: "lc-selection", action: "click->lc-selection#select keydown->lc-selection#navigate", lc_selection_value_value: value) if mode == :buttons && selection == :kit
      tag.div(content, **lc_attributes(defaults, attributes, { role: "radiogroup", aria: { label: label } }))
    end

    # An item's arguments follow its group's kind; one from another kind of group raises.
    def lc_toggle_group_item(label = nil, **options, &block)
      ToggleGroupItem.parse(options) => [ { value:, selected:, checked:, href:, current:, icon:, icon_only:, input_attributes: }, attributes ]
      group = @_lc_toggle_group || { mode: :buttons, variant: :segmented }
      stray = { value: value, selected: selected, checked: checked, href: href, current: current }.compact.keys - ToggleGroup::ITEM_ARGUMENTS.fetch(group[:mode])
      raise ArgumentError, "#{stray.join(', ')} can't be used on an item of a #{group[:mode]} toggle group" if stray.any?
      raise ArgumentError, "an item of a nav toggle group needs href:" if group[:mode] == :links && !href

      content = lc_toggle_content(label, icon, icon_only, &block)
      look = lc_class("lc-toggle", :filled, group[:size], (:icon_only if icon_only)) if group[:variant] == :pills
      defaults = { class: look, data: { slot: "toggle-group-item", icon_only: (true if icon_only && !look) } }
      if group[:mode] == :links
        group[:selected] ||= current.present?
        return lc_toggle_link(content, href, current, defaults, attributes)
      end

      value ||= label
      raise ArgumentError, "a toggle group item needs a value: or a label" if value.nil?
      if group[:mode] == :radios
        checked = group[:value] == value.to_s if checked.nil?
        group[:selected] ||= checked
        input_attributes = input_attributes.merge(disabled: attributes.delete(:disabled)) if attributes.key?(:disabled)
        return tag.label(safe_join([ radio_button_tag(group[:name], value, checked, **lc_attributes({ class: "lc-sr-only" }, input_attributes)), content ]), **lc_attributes(defaults, attributes))
      end

      selected = group[:value] == value.to_s if selected.nil?
      group[:selected] ||= selected
      required = { type: "button", role: "radio", data: ({ lc_selection_target: "option" } if group[:selection] == :kit).to_h.merge(value: value) }
      tag.button(content, **lc_attributes(defaults.merge(aria: { checked: selected || false }), attributes, required))
    end

    private
      # Items read the enclosing group's mode, so a nested group restores the outer one.
      def lc_toggle_group_within(group)
        previous, @_lc_toggle_group = @_lc_toggle_group, group
        yield
      ensure
        @_lc_toggle_group = previous
      end
  end
end
