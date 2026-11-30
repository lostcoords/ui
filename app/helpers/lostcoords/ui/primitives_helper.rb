module Lostcoords::Ui
  module PrimitivesHelper
    BUTTON_EXPANDED_SWAP = "[&>[data-slot=button-expanded-icon]]:hidden aria-expanded:[&>[data-slot=button-label]]:sr-only aria-expanded:[&>[data-slot=button-expanded-icon]]:block"

    # as: :span renders the look without a control, for a decorative button inside a larger target
    # such as a file drop zone's label. expanded_icon: swaps the content for that icon while
    # aria-expanded is true; the content stays as the accessible name.
    def lc_button(content = nil, variant: :primary, tone: :default, size: :md, block: false, icon: nil, icon_position: :start, as: :button, expanded_icon: nil, **attributes, &content_block)
      as = lc_option!(:as, as, %i[button span])
      content = lc_button_content(content, icon, icon_position, &content_block)
      if expanded_icon
        content = safe_join([
          tag.span(content, class: "inline-flex items-center gap-related", data: { slot: "button-label" }),
          lc_icon(expanded_icon, options: { "aria-hidden": true, "data-slot": "button-expanded-icon" })
        ])
        attributes = lc_legacy_attributes({ class: BUTTON_EXPANDED_SWAP }, attributes)
      end
      attributes = lc_button_attributes(variant, tone, size, block, (as == :button ? { type: "button" } : {}), attributes)
      tag.public_send(as, content, **attributes)
    end

    def lc_button_link_to(content = nil, url = nil, variant: :primary, tone: :default, size: :md, block: false, icon: nil, icon_position: :start, **attributes, &content_block)
      attributes = lc_button_attributes(variant, tone, size, block, {}, attributes)
      raise ArgumentError, "Links cannot be disabled; use lc_button for a disabled control" if attributes[:disabled]

      if content_block
        url ||= content
        content = capture(&content_block)
      end

      link_to(lc_button_content(content, icon, icon_position), url, attributes)
    end

    def lc_button_to(content = nil, url = nil, variant: :primary, tone: :default, size: :md, block: false, icon: nil, icon_position: :start, **attributes, &content_block)
      if content_block
        url ||= content
        content = capture(&content_block)
      end

      button_to(lc_button_content(content, icon, icon_position), url, lc_button_attributes(variant, tone, size, block, {}, lc_button_form(attributes)))
    end

    # A button that shows the current value and opens something to change it. value is the visible
    # content, a string that truncates; a block renders its own, such as a flag and a code. label: says
    # what the value is ("Currency"), so the accessible name reads "Currency: EUR". Inside lc_field,
    # with the field's id, the field's label names it instead: aria-labelledby reads the label, then
    # the value, so pass no label:. popup: names what opens: :menu for a short list that applies at
    # once (it sets aria-expanded, which lc_menu keeps current), :dialog for a long or searchable one
    # in a sheet or dialog. It sets aria-haspopup. icon: adds a leading icon. active: true marks a
    # picked filter (data-active). variant: :filled (default) is the picker pill, :field an outlined
    # form field with lc_input's edge, invalid and disabled states, :ghost a title or nav menu.
    def lc_select_trigger(value = nil, label: nil, popup:, variant: :filled, size: :md, block: false, icon: nil, active: false, **attributes, &content)
      variant = lc_option!(:variant, variant, ButtonHelper::SELECT_TRIGGER_VARIANTS.keys)
      size = lc_option!(:size, size, TailwindHelper::CONTROL_SIZES.keys)
      popup = lc_option!(:popup, popup, ButtonHelper::SELECT_TRIGGER_POPUPS)
      raise ArgumentError, "lc_select_trigger takes a value or a block, not both" if value.present? && content
      raise ArgumentError, "lc_select_trigger needs a value or a block" if value.blank? && !content
      raise ArgumentError, "active: marks a picked filter; a :field trigger holds a form value" if active && variant == :field

      attributes = lc_legacy_normalize(attributes)
      aria = attributes.fetch(:aria, {})
      raise ArgumentError, "a select trigger opens something; it never takes aria-pressed" if aria.key?(:pressed)
      raise ArgumentError, "a select trigger is named by label: and its value; drop aria-label" if aria.key?(:label)
      if aria.key?(:haspopup) && aria[:haspopup].to_s != popup.to_s
        raise ArgumentError, "aria-haspopup #{aria[:haspopup].inspect} disagrees with popup: #{popup.inspect}"
      end

      field = @_lc_field if @_lc_field && attributes[:id].to_s == @_lc_field[:id]
      if field
        raise ArgumentError, "inside lc_field the field's label names the trigger; drop label:" if label
        raise ArgumentError, "the field's label names the trigger; drop aria-labelledby" if aria.key?(:labelledby)
      else
        lc_label!(label, :label)
      end

      value_id = "#{field[:id]}-value" if field
      body = content ? tag.span(capture(&content), id: value_id, class: "contents") : tag.span(value, id: value_id, class: "min-w-0 truncate")
      name = tag.span(lc_t("lostcoords.ui.select_trigger.name", label: label), class: "sr-only", data: { slot: "select-trigger-label" }) unless field
      glyph = lc_icon(icon, options: { "aria-hidden": true, "data-icon": "inline-start" }) if icon
      chevron = lc_icon("chevron-down", variant: :mini, options: { "aria-hidden": true, "data-icon": "inline-end" })
      defaults = { type: "button", class: lc_select_trigger_class(variant: variant, size: size, block: block),
        aria: { haspopup: popup, expanded: (false if popup == :menu), labelledby: ("#{field[:label_id]} #{value_id}" if field) },
        data: { slot: "select-trigger", size: size, variant: variant, active: (true if active) } }
      tag.button(safe_join([ name, glyph, body, chevron ].compact), **lc_legacy_attributes(defaults, attributes))
    end

    # One pill with a primary action and a toggle on its inline end that opens a menu of the block's
    # lc_menu_option items. With href: the action is a link. label may be rendered HTML. action:,
    # toggle: and menu: add attributes to those parts; other attributes go on the wrapper.
    #
    #   <%= lc_split_button "Add expense", id: "add", href: new_expense_path, icon: "plus", menu_label: "More ways to add" do %>
    #     <%= lc_menu_option "Import a CSV", icon: "arrow-down-tray" %>
    #   <% end %>
    def lc_split_button(label, id:, href: nil, menu_label: lc_t("lostcoords.ui.menu.label"), variant: :primary, tone: :default, size: :md,
                        icon: nil, icon_position: :start, block: false, align: :end, action: {}, toggle: {}, menu: {}, **attributes, &items)
      variant = lc_option!(:variant, variant, ButtonHelper::BUTTON_VARIANTS.keys)
      size = lc_option!(:size, size, ButtonHelper::BUTTON_SIZES.keys)
      button = { variant: variant, tone: tone, size: size, icon: icon, icon_position: icon_position }
      action = lc_legacy_attributes({ class: lc_tw(ButtonHelper::SPLIT_BUTTON_PART, ButtonHelper::SPLIT_BUTTON_ACTION) }, action)
      primary = href ? lc_button_link_to(label, href, **button, **action) : lc_button(label, **button, **action)

      toggle_class = lc_button_class(variant: variant, tone: tone, size: size, extra: lc_tw(
        ButtonHelper::SPLIT_BUTTON_PART, ButtonHelper::SPLIT_BUTTON_TOGGLE, ButtonHelper::SPLIT_BUTTON_TOGGLE_WIDTHS.fetch(size),
        (ButtonHelper::SPLIT_BUTTON_DIVIDER unless variant == :outline)
      ))
      halves = lambda do |wiring|
        chevron = lc_icon("chevron-down", variant: :mini, options: { "aria-hidden": true })
        safe_join([ primary, tag.button(chevron, **lc_legacy_attributes({ type: "button", class: toggle_class, aria: { label: menu_label }, data: { slot: "split-button-toggle" } }, wiring)) ])
      end
      wrapper = lc_legacy_attributes({ class: lc_tw(ButtonHelper::SPLIT_BUTTON_BASE, ("flex w-full" if block)), data: { controller: "lc-menu", slot: "split-button" } }, attributes)
      lc_panel(id: id, label: menu_label, controller: "lc-menu", role: "menu", classes: lc_menu_popover_class(align: align), attributes: lc_legacy_attributes({ data: { slot: "menu" } }, menu),
        default_trigger: halves, trigger_attributes: toggle, wrapper_attributes: wrapper, &items)
    end

    # A block replaces the icon with custom content, such as an avatar or two stacked icons.
    def lc_icon_button(label, icon: nil, size: :md, icon_size: size, shape: :circle, variant: :ghost, tone: :default, tooltip: nil, **attributes, &content)
      attributes = lc_icon_button_attributes(label, size, icon_size, shape, variant, tone, { type: "button" }, attributes)
      lc_icon_button_tooltip(label, tooltip, attributes) { |tip| tag.button(lc_icon_button_content(icon, &content), **lc_legacy_attributes(attributes, tip)) }
    end

    def lc_icon_button_link_to(label, url, icon: nil, size: :md, icon_size: size, shape: :circle, variant: :ghost, tone: :default, tooltip: nil, **attributes, &content)
      attributes = lc_icon_button_attributes(label, size, icon_size, shape, variant, tone, {}, attributes)
      raise ArgumentError, "Links cannot be disabled; use lc_icon_button for a disabled control" if attributes[:disabled]

      lc_icon_button_tooltip(label, tooltip, attributes) { |tip| link_to(lc_icon_button_content(icon, &content), url, lc_legacy_attributes(attributes, tip)) }
    end

    def lc_icon_button_to(label, url, icon: nil, size: :md, icon_size: size, shape: :circle, variant: :ghost, tone: :default, tooltip: nil, **attributes, &content)
      attributes = lc_icon_button_attributes(label, size, icon_size, shape, variant, tone, {}, attributes)
      lc_icon_button_tooltip(label, tooltip, attributes) { |tip| button_to(lc_icon_button_content(icon, &content), url, lc_legacy_attributes(lc_button_form(attributes), tip)) }
    end

    def lc_badge(content = nil, tone: :neutral, shape: :rounded, **attributes, &block)
      tone = lc_option!(:tone, tone, BadgeHelper::BADGE_TONES.keys)
      tag.span(content, **lc_legacy_attributes({ class: lc_badge_class(tone: tone, shape: shape), data: { slot: "badge", tone: tone } }, attributes), &block)
    end

    # Pass icon: for a library icon, or content or a block for an emoji or a custom glyph.
    def lc_icon_badge(content = nil, icon: nil, size: :md, shape: :square, tone: :neutral, **attributes, &block)
      raise ArgumentError, "Pass icon:, content or a block, not more than one" if [ icon, content, block ].compact.size > 1

      tag.span(**lc_legacy_attributes({ class: lc_icon_badge_class(size: size, shape: shape, tone: tone), data: { slot: "icon-badge" } }, attributes)) do
        icon ? lc_icon(icon, options: { class: "size-[1em]", "aria-hidden": true }) : block ? capture(&block) : content
      end
    end

    # as: :button makes the avatar itself the control, such as a picker's trigger.
    def lc_avatar(content = nil, src: nil, alt: nil, size: :md, ink: false, linked: false, as: :span, **attributes, &block)
      size = lc_option!(:size, size, BadgeHelper::AVATAR_SIZES.keys)
      as = lc_option!(:as, as, %i[span button])
      defaults = { class: lc_avatar_class(size: size, ink: ink, linked: linked), data: { slot: "avatar" } }
      if src
        tag.img(**lc_legacy_attributes(defaults.merge(src: src, alt: alt.to_s, class: lc_tw(defaults[:class], "object-cover")), attributes))
      elsif as == :button
        defaults.merge!(type: "button", class: lc_tw(defaults[:class], "cursor-pointer border-0 p-0"))
        tag.button(content, **lc_legacy_attributes(defaults, attributes), &block)
      else
        tag.span(content, **lc_legacy_attributes(defaults, attributes), &block)
      end
    end

    # row: takes attributes for the inner row that overlaps the avatars, such as a controller target.
    # size: pins every avatar in the stack to one lc_avatar size; overlap: :sm tightens it for a line of text.
    def lc_avatar_stack(compact: false, size: :md, overlap: :md, row: {}, **attributes, &block)
      tag.span(**lc_legacy_attributes({ class: lc_avatar_stack_class(compact: compact, size: size, overlap: overlap), data: { slot: "avatar-stack" } }, attributes)) do
        tag.span(**lc_legacy_attributes({ class: lc_avatar_stack_row_class }, row), &block)
      end
    end

    CARD_ELEMENTS = %i[div section article aside li form].freeze

    # Yields a card builder with header, title, description, content and footer parts. The card stacks
    # its children with the same inset it pads with; an unpadded card's children meet edge to edge.
    def lc_card(href: nil, interactive: false, padding: :md, as: :div, **attributes, &block)
      defaults = { class: lc_card_class(interactive: interactive || !href.nil?, padding: padding, extra: [ "flex flex-col", ("gap-inset" unless padding.to_s == "none") ]), data: { slot: "card" } }
      content = capture(Parts::Card.new(self), &block) if block
      if href.nil?
        tag.public_send(lc_option!(:as, as, CARD_ELEMENTS), content, **lc_legacy_attributes(defaults, attributes))
      else
        defaults.merge!(href: href, class: lc_tw(defaults[:class], "no-underline text-inherit"))
        tag.a(content, **lc_legacy_attributes(defaults, attributes))
      end
    end

    # title:, text: and icon: lay out the usual empty state: a round icon badge, a heading and a line
    # of muted text, then the block, such as an action. Without them the block is the whole content.
    # level: sets the heading level, and card: true puts the empty state on an lc_card.
    def lc_empty_state(title: nil, text: nil, icon: nil, level: 2, card: false, **attributes, &block)
      extra = capture(&block) if block
      content = if title.present? || text.present? || icon
        heading = [
          (lc_heading(title, level: level, size: :subheading, data: { slot: "empty-state-title" }) if title.present?),
          (lc_text(text, size: :small, tone: :muted, data: { slot: "empty-state-description" }) if text.present?)
        ].compact
        safe_join([
          (lc_icon_badge(icon: icon, shape: :circle, size: :lg, data: { slot: "empty-state-icon" }) if icon),
          (lc_stack(gap: :tight, class: "max-w-md") { safe_join(heading) } if heading.any?),
          extra
        ].compact)
      else
        extra
      end
      state = tag.div(content, **lc_legacy_attributes({ class: lc_empty_state_class, data: { slot: "empty-state" } }, attributes))
      card ? lc_card { state } : state
    end

    def lc_spinner(size: :md, label: lc_t("lostcoords.ui.spinner.label"), **attributes)
      size = lc_option!(:size, size, FeedbackHelper::SPINNER_SIZES.keys)
      defaults = { class: lc_spinner_class(size: size), role: ("status" if label.present?), aria: { hidden: (true if label.blank?) }, data: { slot: "spinner" } }
      tag.span(**lc_legacy_attributes(defaults, attributes)) do
        tag.span(label, class: "sr-only") if label.present?
      end
    end

    def lc_skeleton(**attributes)
      tag.span(**lc_legacy_attributes({ class: lc_tw(lc_skeleton_class, "h-4 w-full"), aria: { hidden: true }, data: { slot: "skeleton" } }, attributes))
    end

    # A block adds content below the message and yields a builder with an actions part.
    def lc_alert(message = nil, title: nil, tone: :destructive, **attributes, &block)
      tone = lc_option!(:tone, tone, FeedbackHelper::ALERT_ICONS.keys)
      raise ArgumentError, "lc_alert needs a message, a title or a block" if message.blank? && title.blank? && block.nil?

      defaults = { class: lc_alert_class, role: (tone == :destructive ? "alert" : "status"), data: { tone: tone, slot: "alert" } }
      extra = capture(Parts::Alert.new(self), &block) if block
      text = "m-0 min-w-0 text-pretty [overflow-wrap:anywhere]"
      tag.div(**lc_legacy_attributes(defaults, attributes)) do
        body = [
          (tag.p(title, class: "#{text} font-semibold", data: { slot: "alert-title" }) if title.present?),
          (tag.p(message, class: lc_tw(text, ("font-normal" if title.present?)), data: { slot: "alert-description" }) if message.present?),
          extra.presence
        ].compact
        safe_join([ lc_alert_icon(tone: tone), tag.div(safe_join(body), class: "flex min-w-0 flex-col gap-tight") ])
      end
    end

    private
      def lc_button_content(content, icon, position, &block)
        position = lc_option!(:icon_position, position, %i[start end])
        content = capture(&block) if block
        return content unless icon

        glyph = lc_icon(icon, options: { "aria-hidden": true, "data-icon": "inline-#{position}" })
        safe_join(position == :start ? [ glyph, content ] : [ content, glyph ])
      end

      def lc_button_attributes(variant, tone, size, block, defaults, attributes)
        tone = lc_option!(:tone, tone, ButtonHelper::BUTTON_TONES.keys)
        data = { slot: "button", variant: lc_option!(:variant, variant, ButtonHelper::BUTTON_VARIANTS.keys), tone: (tone unless tone == :default), size: lc_option!(:size, size, ButtonHelper::BUTTON_SIZES.keys) }
        lc_legacy_attributes(defaults.merge(class: lc_button_class(variant: variant, tone: tone, size: size, block: block), data: data), attributes)
      end

      def lc_icon_button_attributes(label, size, icon_size, shape, variant, tone, defaults, attributes)
        size = lc_option!(:size, size, ButtonHelper::ICON_BUTTON_SIZES.keys)
        shape = lc_option!(:shape, shape, ButtonHelper::ICON_BUTTON_SHAPES.keys)
        data = { slot: "icon-button", size: size, variant: (variant.to_sym unless variant.to_sym == :ghost), tone: (tone.to_sym unless tone.to_sym == :default) }.compact
        defaults = defaults.merge(class: lc_icon_button_class(size: size, icon_size: icon_size, shape: shape, variant: variant, tone: tone), aria: { label: label }, data: data)
        attributes = lc_legacy_attributes(defaults, attributes)
        accessible_label = attributes.fetch(:"aria-label", attributes.dig(:aria, :label))
        raise ArgumentError, "lc_icon_button requires a nonblank accessible label" if label.blank? || accessible_label.blank?

        attributes
      end

      # tooltip: true shows the label on hover and keyboard focus; a string shows that text instead,
      # and describes the button with it.
      def lc_icon_button_tooltip(label, tooltip, attributes)
        return yield({}) if tooltip.nil? || tooltip == false

        text = tooltip == true ? label : tooltip
        id = ("#{attributes[:id] || "lc-icon-button-#{@lc_tooltip_count = (@lc_tooltip_count || 0) + 1}"}-tooltip" unless text == label)
        lc_tooltip(text, id: id) { |tip| yield(tip) }
      end

      # button_to's form is a box of its own; contents lets the button sit in the caller's row or grid.
      def lc_button_form(attributes)
        attributes = attributes.dup
        form = attributes.delete(:form) || attributes.delete("form") || {}
        attributes.merge(form: lc_legacy_attributes({ class: "contents" }, form))
      end

      def lc_icon_button_content(icon, &content)
        raise ArgumentError, "Pass icon: or a block" unless icon || content

        content ? capture(&content) : lc_icon(icon, options: { "aria-hidden": true })
      end
  end
end
