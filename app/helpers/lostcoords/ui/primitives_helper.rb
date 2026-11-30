module Lostcoords::Ui
  module PrimitivesHelper
    # One pill with a primary action and a toggle on its inline end that opens a menu of the block's
    # lc_menu_option items. With href: the action is a link. label may be rendered HTML. action:,
    # toggle: and menu: add attributes to those parts; other attributes go on the wrapper.
    #
    #   <%= lc_split_button "Add expense", id: "add", href: new_expense_path, icon: "plus", menu_label: "More ways to add" do %>
    #     <%= lc_menu_option "Import a CSV", icon: "arrow-down-tray" %>
    #   <% end %>
    def lc_split_button(label, id:, href: nil, menu_label: lc_t("lostcoords.ui.menu.label"), variant: :primary, tone: :default, size: :md,
                        icon: nil, icon_position: :start, block: false, align: :end, action: {}, toggle: {}, menu: {}, **attributes, &items)
      variant = lc_option!(:variant, variant, Button::VARIANTS)
      size = lc_option!(:size, size, Button::SIZES)
      button = { variant: variant, tone: tone, size: size, icon: icon, icon_position: icon_position }
      action = lc_legacy_attributes({ class: lc_tw(LegacyHelper::SPLIT_BUTTON_PART, LegacyHelper::SPLIT_BUTTON_ACTION) }, action)
      primary = href ? lc_button_link_to(label, href, **button, **action) : lc_button(label, **button, **action)

      toggle_class = lc_button_class(variant: variant, tone: tone, size: size, extra: lc_tw(
        LegacyHelper::SPLIT_BUTTON_PART, LegacyHelper::SPLIT_BUTTON_TOGGLE, LegacyHelper::SPLIT_BUTTON_TOGGLE_WIDTHS.fetch(size),
        (LegacyHelper::SPLIT_BUTTON_DIVIDER unless variant == :outline)
      ))
      halves = lambda do |wiring|
        chevron = lc_icon("chevron-down", variant: :mini, **{ "aria-hidden": true })
        safe_join([ primary, tag.button(chevron, **lc_legacy_attributes({ type: "button", class: toggle_class, aria: { label: menu_label }, data: { slot: "split-button-toggle" } }, wiring)) ])
      end
      wrapper = lc_legacy_attributes({ class: lc_tw(LegacyHelper::SPLIT_BUTTON_BASE, ("flex w-full" if block)), data: { controller: "lc-menu", slot: "split-button" } }, attributes)
      lc_panel(id: id, label: menu_label, controller: "lc-menu", role: "menu", classes: lc_menu_popover_class(align: align), attributes: lc_legacy_attributes({ data: { slot: "menu" } }, menu),
        default_trigger: halves, trigger_attributes: toggle, wrapper_attributes: wrapper, &items)
    end

    def lc_badge(content = nil, tone: :neutral, shape: :rounded, **attributes, &block)
      tone = lc_option!(:tone, tone, BadgeHelper::BADGE_TONES.keys)
      tag.span(content, **lc_legacy_attributes({ class: lc_badge_class(tone: tone, shape: shape), data: { slot: "badge", tone: tone } }, attributes), &block)
    end

    # Pass icon: for a library icon, or content or a block for an emoji or a custom glyph.
    def lc_icon_badge(content = nil, icon: nil, size: :md, shape: :square, tone: :neutral, **attributes, &block)
      raise ArgumentError, "Pass icon:, content or a block, not more than one" if [ icon, content, block ].compact.size > 1

      tag.span(**lc_legacy_attributes({ class: lc_icon_badge_class(size: size, shape: shape, tone: tone), data: { slot: "icon-badge" } }, attributes)) do
        icon ? lc_icon(icon, **{ class: "size-[1em]", "aria-hidden": true }) : block ? capture(&block) : content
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
  end
end
