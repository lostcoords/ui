module Lostcoords::Ui
  module ToggleGroup
    VARIANTS = %i[segmented pills].freeze
    # :stacked puts each item's icon over its label; :adaptive makes the group full width and stacks
    # its items only while the group itself is narrow.
    LAYOUTS = %i[inline stacked adaptive].freeze
    # What its items render, and so which of their arguments apply.
    ITEM_ARGUMENTS = { links: %i[href current], radios: %i[value checked], buttons: %i[value selected] }.freeze
  end

  module ToggleGroupHelper
    # One choice from a few options. The group decides what its items render: name: makes native
    # radios inside labels, which bring their own arrows, form value and reset; as: :nav makes links,
    # the current one marked with aria-current; otherwise radio buttons whose selection lives in the
    # lc-selection controller. A button group with no value: starts with nothing selected.
    # variant: :segmented is one track with a sliding selection; :pills lays the items out as chips,
    # sized by size:. layout: shapes a segmented track. scroll: true keeps the group to one row that
    # scrolls sideways, its edges fading; pills also take scroll: :narrow, which scrolls only while the
    # nearest container is narrow and wraps above that.
    def lc_toggle_group(label:, name: nil, value: nil, as: :div, variant: :segmented, size: :md, layout: :inline, scroll: false, **attributes, &block)
      lc_label!(label, :label)
      as = lc_option!(:as, as, %i[div nav])
      variant = lc_option!(:variant, variant, ToggleGroup::VARIANTS)
      size = lc_option!(:size, size, Button::SIZES)
      layout = lc_option!(:layout, layout, ToggleGroup::LAYOUTS)
      raise ArgumentError, "size: sizes pills; a segmented toggle group has one size" if variant == :segmented && size != :md
      raise ArgumentError, "layout: shapes a segmented track; pills wrap" if variant == :pills && layout != :inline
      scroll = scroll.to_sym if scroll.is_a?(String)
      allowed_scroll = variant == :pills ? [ false, true, :narrow ] : [ false, true ]
      raise ArgumentError, "Invalid scroll: #{scroll.inspect}. Expected one of: #{allowed_scroll.map(&:inspect).join(', ')}" unless allowed_scroll.include?(scroll)
      raise ArgumentError, "a nav toggle group marks its current link; it takes no name: or value:" if as == :nav && (name || value)

      mode = as == :nav ? :links : (name ? :radios : :buttons)
      content = lc_toggle_group_within({ mode: mode, name: name, value: value&.to_s, variant: variant, size: size }) { capture(&block) if block }
      classes = lc_class("lc-toggle-group", variant, (layout unless layout == :inline), (scroll == :narrow ? :scroll_narrow : (:scroll if scroll)))
      defaults = { class: classes, data: { slot: "toggle-group" } }
      return tag.nav(content, **lc_attributes(defaults, attributes, { aria: { label: label } })) if mode == :links

      defaults[:data].merge!(controller: "lc-selection", action: "click->lc-selection#select keydown->lc-selection#navigate", lc_selection_value_value: value) if mode == :buttons
      tag.div(content, **lc_attributes(defaults, attributes, { role: "radiogroup", aria: { label: label } }))
    end

    # Takes href: and current: in a nav group, value: and checked: in a named group, and value: and
    # selected: in a button group; arguments from another kind of group raise. icon: and icon_only:
    # work as on lc_toggle. In a named group, input_attributes: go to the radio.
    def lc_toggle_group_item(label = nil, value: nil, selected: nil, checked: nil, href: nil, current: nil, icon: nil, icon_only: false, input_attributes: {}, **attributes, &block)
      group = @_lc_toggle_group || { mode: :buttons, variant: :segmented }
      stray = { value: value, selected: selected, checked: checked, href: href, current: current }.compact.keys - ToggleGroup::ITEM_ARGUMENTS.fetch(group[:mode])
      raise ArgumentError, "#{stray.join(', ')} can't be used on an item of a #{group[:mode]} toggle group" if stray.any?
      raise ArgumentError, "an item of a nav toggle group needs href:" if group[:mode] == :links && !href

      content = lc_toggle_content(label, icon, icon_only, &block)
      look = lc_class("lc-toggle", :filled, group[:size], (:icon_only if icon_only)) if group[:variant] == :pills
      defaults = { class: look, data: { slot: "toggle-group-item", icon_only: (true if icon_only && !look) } }
      return lc_toggle_link(content, href, current, defaults, attributes) if group[:mode] == :links

      value ||= label
      raise ArgumentError, "a toggle group item needs a value: or a label" if value.nil?
      if group[:mode] == :radios
        checked = group[:value] == value.to_s if checked.nil?
        input_attributes = input_attributes.merge(disabled: attributes.delete(:disabled)) if attributes.key?(:disabled)
        return tag.label(safe_join([ radio_button_tag(group[:name], value, checked, **lc_attributes({ class: "lc-sr-only" }, input_attributes)), content ]), **lc_attributes(defaults, attributes))
      end

      selected = group[:value] == value.to_s if selected.nil?
      required = { type: "button", role: "radio", data: { lc_selection_target: "option", value: value } }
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
