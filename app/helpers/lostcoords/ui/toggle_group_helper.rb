require_relative "toggle_helper"

module Lostcoords::Ui
  module ToggleGroup
    extend Component
    # What its items render, and so which of their arguments apply.
    ITEM_ARGUMENTS = { links: %i[href current], radios: %i[value checked], buttons: %i[value selected] }.freeze
  end

  module ToggleGroupItem
    extend Component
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

      defaults[:data].merge!(controller: "lc-selection", lc_selection_value_value: value) if mode == :buttons && selection == :kit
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
      required = { type: "button", role: "radio", data: { value: value } }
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
