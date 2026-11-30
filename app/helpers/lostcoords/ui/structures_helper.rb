module Lostcoords::Ui
  module StructuresHelper
    INPUT_TYPES = %i[text search email password tel url number date time datetime-local month week].freeze

    # plain: true drops the fill, border, padding and height, for a control in an lc_list_field row.
    INPUT_ICON = "pointer-events-none absolute start-3.5 size-4.5 text-muted-foreground"

    # icon: draws a leading icon inside the field, such as a magnifying glass on a search field; the field
    # comes wrapped in a span then, and class: and the other attributes still reach the <input>.
    # variant: :filled is the filled search pill: `lc_input type: :search, variant: :filled, icon: "magnifying-glass"`.
    def lc_input(name: nil, value: nil, type: :text, size: :md, plain: false, icon: nil, variant: :outline, **attributes)
      type = lc_option!(:type, type, INPUT_TYPES)
      raise ArgumentError, "icon: needs a field; plain: true has no room for one" if icon && plain

      data = { slot: "input", plain: (true if plain), variant: (variant unless variant.to_sym == :outline) }.compact
      input = tag.input(**lc_attributes({ type: type, name: name, value: value, class: lc_input_class(size: size, plain: plain, variant: variant, extra: ("ps-10" if icon)), data: data }, attributes))
      return input unless icon

      tag.span(class: "relative flex min-w-0 items-center", data: { slot: "input-group" }) do
        safe_join([ lc_icon(icon, options: { class: INPUT_ICON, "aria-hidden": true }), input ])
      end
    end

    def lc_textarea(content = nil, name: nil, **attributes, &block)
      tag.textarea(block ? capture(&block) : content, **lc_attributes({ name: name, class: lc_textarea_class, data: { slot: "textarea" } }, attributes))
    end

    CHAR_COUNTER = "inline-flex items-center gap-related text-small tabular-nums text-primary data-[state=near]:text-warning data-[state=over]:text-destructive"
    CHAR_COUNTER_RADIUS = 9

    # A ring that fills as a field nears max: characters, as on X. It hides while the field is empty,
    # turns to the warning tone and shows the characters left once warn: or fewer remain, and to the
    # destructive tone with a negative number past the limit. for: is the field's id; without it the
    # nearest field around the counter is counted. To count another way, such as weighted characters,
    # set data-lc-char-counter-count-value or send an event with detail.count to lc-char-counter#update.
    # count: renders that count before JavaScript runs.
    def lc_char_counter(max:, for: nil, warn: 20, count: nil, **attributes)
      field = binding.local_variable_get(:for)
      raise ArgumentError, "max: must be a positive integer" unless max.is_a?(Integer) && max.positive?
      raise ArgumentError, "warn: must be a non-negative integer" unless warn.is_a?(Integer) && !warn.negative?
      raise ArgumentError, "count: must be an integer" unless count.nil? || count.is_a?(Integer)

      shown = count || 0
      left = max - shown
      circumference = 2 * Math::PI * CHAR_COUNTER_RADIUS
      data = { slot: "char-counter", state: (left.negative? ? "over" : (left <= warn ? "near" : "ok")), controller: "lc-char-counter",
        lc_char_counter_max_value: max, lc_char_counter_warn_value: warn, lc_char_counter_for_value: field.presence,
        lc_char_counter_label_value: lc_t("lostcoords.ui.char_counter.label"), lc_char_counter_count_value: count }.compact
      defaults = { class: CHAR_COUNTER, role: "img", hidden: shown.zero?, aria: { label: lc_t("lostcoords.ui.char_counter.label", count: shown, max: max) }, data: data }
      circle = { cx: 10, cy: 10, r: CHAR_COUNTER_RADIUS, fill: "none", stroke: "currentColor", "stroke-width": 2 }
      tag.span(**lc_attributes(defaults, attributes)) do
        safe_join([
          tag.span((left if left <= warn), data: { slot: "char-counter-remaining", lc_char_counter_target: "remaining" }),
          tag.svg(viewBox: "0 0 20 20", class: "size-6 shrink-0 -rotate-90", aria: { hidden: true }) do
            safe_join([
              tag.circle(**circle, class: "opacity-20"),
              tag.circle(**circle, "stroke-linecap": "round", "stroke-dasharray": "#{([ shown.fdiv(max), 1 ].min * circumference).round(2)} #{circumference.round(2)}",
                data: { lc_char_counter_target: "progress" })
            ])
          end
        ])
      end
    end

    def lc_select(options = nil, name: nil, selected: nil, size: :md, **attributes, &block)
      size = lc_option!(:size, size, TailwindHelper::CONTROL_SIZES.keys)
      content = block ? capture(&block) : options_for_select(options || [], selected)
      tag.select(content, **lc_attributes({ name: name, class: lc_select_class(size: size), data: { slot: "select" } }, attributes))
    end

    # Yields the control's attributes; splat them into the control with `**field`. error: takes a
    # message or a list of messages, such as `record.errors.full_messages_for(:name)`.
    # size: :sm is the compact field for dense forms, with a caption label closer to its control.
    def lc_field(label:, id:, hint: nil, error: nil, size: :md, **attributes, &block)
      lc_label!(label, :label)
      lc_label!(id, :id)
      errors = Array(error).compact_blank
      descriptions = [ ("#{id}-hint" if hint.present?), ("#{id}-error" if errors.any?) ].compact
      control = { id: id, aria: { describedby: descriptions.presence&.join(" "), invalid: (true if errors.any?) } }
      tag.div(**lc_attributes({ class: lc_field_class(size: size), data: { slot: "field", invalid: (true if errors.any?) } }, attributes)) do
        safe_join([
          tag.label(label, id: "#{id}-label", for: id, class: lc_field_label_class(size: size), data: { slot: "field-label" }),
          (lc_within_field(id: id.to_s, label_id: "#{id}-label") { capture(Parts::Field.new(self, id, control), &block) } if block),
          *lc_field_messages(id, hint, errors)
        ].compact)
      end
    end

    # Names a group of controls that no single label can: toggles, a picker, several inputs. With an id,
    # the fieldset's aria-describedby points at the hint and error, as lc_field does for its control.
    # size: :sm matches lc_field's compact size. The legend's slot follows the fieldset's.
    def lc_fieldset(legend:, id: nil, hint: nil, error: nil, size: :md, **attributes, &block)
      lc_label!(legend, :legend)
      errors = Array(error).compact_blank
      described = [ ("#{id}-hint" if id && hint.present?), ("#{id}-error" if id && errors.any?) ].compact.presence&.join(" ")
      defaults = { id: id, class: lc_field_class(size: size, extra: "m-0 min-w-0 border-0 p-0"), aria: { invalid: (true if errors.any?), describedby: described }, data: { slot: "fieldset", invalid: (true if errors.any?) } }
      fieldset = lc_attributes(defaults, attributes)
      tag.fieldset(**fieldset) do
        safe_join([
          tag.legend(legend, class: lc_field_label_class(size: size, extra: [ "p-0", ("mb-tight" if size.to_s == "sm") ]), data: { slot: "#{fieldset.dig(:data, :slot)}-legend" }),
          (capture(&block) if block),
          *lc_field_messages(id, hint, errors)
        ].compact)
      end
    end

    # One choice from a few options, as a segmented control. The group decides what its items render:
    # name: makes native radios inside labels, which bring their own arrows, form value and reset;
    # as: :nav makes links, the current one marked with aria-current; otherwise radio buttons whose
    # selection lives in the lc-selection controller.
    # variant: :pills lays the items out as wrapping toggle pills, sized by size:, instead of a segmented track.
    # layout: and scroll: shape the segmented track; see lc_toggle_group_class. Pills take scroll: true
    # to stay one sideways-scrolling row, or scroll: :narrow to do so only inside a container under @md.
    def lc_toggle_group(label:, name: nil, value: nil, as: :div, variant: :segmented, size: :md, layout: :inline, scroll: false, **attributes, &block)
      lc_label!(label, :label)
      as = lc_option!(:as, as, %i[div nav])
      variant = lc_option!(:variant, variant, %i[segmented pills])
      size = lc_option!(:size, size, ButtonHelper::BUTTON_SIZES.keys)
      layout = lc_option!(:layout, layout, FormHelper::TOGGLE_GROUP_LAYOUTS.keys)
      raise ArgumentError, "size: sizes pills; a segmented toggle group has one size" if variant == :segmented && size != :md
      raise ArgumentError, "layout: shapes a segmented track; pills wrap" if variant == :pills && layout != :inline
      scroll = scroll.to_sym if scroll.is_a?(String)
      allowed_scroll = variant == :pills ? [ false, *FormHelper::PILLS_SCROLL.keys ] : [ false, true ]
      raise ArgumentError, "Invalid scroll: #{scroll.inspect}. Expected one of: #{allowed_scroll.map(&:inspect).join(', ')}" unless allowed_scroll.include?(scroll)
      raise ArgumentError, "a nav toggle group marks its current link; it takes no name: or value:" if as == :nav && (name || value)

      mode = as == :nav ? :links : (name ? :radios : :buttons)
      content = lc_within_toggle_group({ mode: mode, name: name, value: value&.to_s, variant: variant, size: size, layout: layout }) { capture(&block) if block }

      defaults = { class: (variant == :pills ? lc_inline_class(extra: FormHelper::PILLS_SCROLL[scroll]) : lc_toggle_group_class(layout: layout, scroll: scroll)), data: { slot: "toggle-group" } }
      case mode
      when :links
        tag.nav(content, **lc_attributes(defaults, attributes, { aria: { label: label } }))
      when :radios
        tag.div(content, **lc_attributes(defaults, attributes, { role: "radiogroup", aria: { label: label } }))
      else
        defaults[:data].merge!(controller: "lc-selection", action: "click->lc-selection#select keydown->lc-selection#navigate", lc_selection_value_value: value)
        tag.div(content, **lc_attributes(defaults, attributes, { role: "radiogroup", aria: { label: label } }))
      end
    end

    # Takes href: and current: in a nav group, value: and checked: in a named group, and value: and
    # selected: in a button group; arguments from another kind of group raise. icon: and icon_only:
    # work as on lc_toggle.
    def lc_toggle_group_item(label = nil, value: nil, selected: nil, checked: nil, href: nil, current: nil, input: {}, icon: nil, icon_only: false, **attributes, &block)
      group = @_lc_toggle_group || { mode: :buttons, variant: :segmented, layout: :inline }
      given = { value: value, selected: selected, checked: checked, href: href, current: current }.compact.keys
      allowed = { links: %i[href current], radios: %i[value checked], buttons: %i[value selected] }.fetch(group[:mode])
      stray = given - allowed
      raise ArgumentError, "#{stray.join(', ')} can't be used on an item of a #{group[:mode]} toggle group" if stray.any?
      raise ArgumentError, "an item of a nav toggle group needs href:" if group[:mode] == :links && !href

      content = lc_toggle_content(label, icon, icon_only, &block)
      item_class = group[:variant] == :pills ? lc_toggle_class(size: group[:size]) : lc_toggle_group_item_class(layout: group[:layout] || :inline)
      defaults = { class: lc_tw(item_class, (TOGGLE_ICON_ONLY if icon_only)), data: { slot: "toggle-group-item", icon_only: (true if icon_only) }.compact }
      return lc_toggle_link(content, href, current, defaults, attributes) if group[:mode] == :links

      value ||= label
      raise ArgumentError, "a toggle group item needs a value: or a label" if value.nil?
      if group[:mode] == :radios
        checked = group[:value] == value.to_s if checked.nil?
        return lc_toggle_radio(content, group[:name], value, checked, input, defaults, attributes)
      end

      selected = group[:value] == value.to_s if selected.nil?
      required = { type: "button", role: "radio", data: { lc_selection_target: "option", value: value } }
      tag.button(content, **lc_attributes(defaults.merge(aria: { checked: selected || false }), attributes, required))
    end

    TOGGLE_ICON_ONLY = "aspect-square px-0"

    # A button that flips its own aria-pressed. href: renders a link marked current when active, and
    # name: a label around a radio checked when active. A caller that sets aria-pressed owns the
    # state, so the toggle drops its own controller. A toggle never opens anything: a control that
    # shows a value and opens a chooser is lc_select_trigger, an action that opens one is lc_button.
    # icon: adds a leading icon; with icon_only: true the toggle is a square of just the icon and
    # the label stays as its accessible name. tooltip: true shows the label on hover and focus, and
    # tooltip: "text" describes the toggle with other text, as on lc_icon_button.
    def lc_toggle(label = nil, active: false, ghost: false, size: :md, href: nil, name: nil, value: nil, input: {}, icon: nil, icon_only: false, tooltip: nil, **attributes, &block)
      content = lc_toggle_content(label, icon, icon_only, &block)
      defaults = { class: lc_toggle_class(ghost: ghost, size: size, extra: (TOGGLE_ICON_ONLY if icon_only)), data: { slot: "toggle", icon_only: (true if icon_only) }.compact }
      lc_icon_button_tooltip(label, tooltip, attributes) do |tip|
        attributes = lc_attributes(attributes, tip)
        aria = lc_normalize_attributes(attributes).fetch(:aria, {})
        if aria.key?(:haspopup) || aria.key?(:expanded)
          raise ArgumentError, "a toggle never opens anything; use lc_select_trigger for a value or lc_button for an action"
        end
        next lc_toggle_link(content, href, active, defaults, attributes) if href

        if name
          value ||= label
          lc_label!(value, :value)
          next lc_toggle_radio(content, name, value, active, input, defaults, attributes)
        end

        if aria.key?(:pressed)
          raise ArgumentError, "pass active: or aria: { pressed: }, not both" if active
        else
          defaults[:aria] = { pressed: active }
          defaults[:data].merge!(controller: "lc-toggle", action: "click->lc-toggle#toggle")
        end
        tag.button(content, **lc_attributes(defaults, attributes).merge(type: "button"))
      end
    end

    private
      def lc_toggle_content(label, icon, icon_only, &block)
        raise ArgumentError, "icon_only: true needs icon: and a label, not a block" if icon_only && (icon.nil? || label.blank? || block)

        content = block ? capture(&block) : label
        return content unless icon

        glyph = lc_icon(icon, options: { "aria-hidden": true, "data-icon": ("inline-start" unless icon_only) }.compact)
        safe_join([ glyph, (icon_only ? tag.span(label, class: "sr-only") : content) ])
      end

      # A control inside lc_field with the field's id reads it here: lc_select_trigger names itself from
      # the field's label and its own value. A nested field restores the outer one.
      def lc_within_field(field)
        previous, @_lc_field = @_lc_field, field
        yield
      ensure
        @_lc_field = previous
      end

      # Items read the enclosing group's mode, so a nested group restores the outer one.
      def lc_within_toggle_group(group)
        previous, @_lc_toggle_group = @_lc_toggle_group, group
        yield
      ensure
        @_lc_toggle_group = previous
      end

      def lc_toggle_link(content, href, current, defaults, attributes)
        raise ArgumentError, "a link can't be disabled; render it as a button instead" if attributes.key?(:disabled) || attributes.key?("disabled")
        link_to(content, href, **lc_attributes(defaults.merge(aria: { current: ("true" if current) }), attributes))
      end

      def lc_toggle_radio(content, name, value, checked, input, defaults, attributes)
        attributes = attributes.dup
        input = input.merge(disabled: attributes.delete(:disabled)) if attributes.key?(:disabled)
        tag.label(**lc_attributes(defaults, attributes)) do
          safe_join([ radio_button_tag(name, value, checked, **lc_attributes({ class: "sr-only" }, input)), content ])
        end
      end
  end
end
