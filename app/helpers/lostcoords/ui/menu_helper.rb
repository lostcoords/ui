module Lostcoords::Ui
  module Menu
    TONES = %i[default destructive].freeze
  end

  module MenuHelper
    # A button that opens a menu of actions: the block's lc_menu_option, lc_menu_radio,
    # lc_menu_checkbox and lc_menu_group. trigger: :icon renders a quiet icon button named by label;
    # rendered HTML becomes the content of a custom trigger, also named by label; trigger: false
    # renders the panel alone, for a host that wires its own triggers. The default :button trigger
    # is the label, then a chevron that turns while open. It names an action menu; a trigger that
    # shows a value is lc_select_trigger in a trigger part: `menu.trigger { |attrs| … }`.
    # align: and side: say where the menu opens beside its trigger. lc-menu:before-open fires on the
    # host before the menu opens, with { panel, opener }: a listener can fill the panel then, or
    # cancel the event to keep it shut.
    def lc_menu(id:, label: lc_t("lostcoords.ui.menu.label"), align: :end, side: :bottom, trigger: :button, trigger_variant: :secondary, trigger_size: :md, icon: "ellipsis-vertical", trigger_attributes: {}, wrapper_attributes: {}, **attributes, &block)
      default_trigger = lc_panel_trigger(label, trigger, icon, trigger_variant, trigger_size, chevron: true)
      lc_panel(id: id, label: label, controller: "lc-menu", role: "menu", classes: "lc-menu", side: side, align: align, attributes: lc_attributes({ data: { slot: "menu" } }, attributes),
        default_trigger: default_trigger, trigger_attributes: trigger_attributes, wrapper_attributes: wrapper_attributes, &block)
    end

    # An action in a menu: a link with href:, a button without, or a form's button with method:
    # (params: and form_attributes: go to the form). icon: names a leading icon; leading: takes other
    # rendered content, such as an avatar, hidden from assistive technology so the label stays the
    # name. hint: is a second line. disabled: true keeps the item reachable by the arrow keys and
    # makes it do nothing. current: true marks a link to the page the reader is on
    # (aria-current="page"), in the primary colour. A block replaces the label.
    def lc_menu_option(label = nil, href: nil, tone: :default, current: false, icon: nil, leading: nil, hint: nil, method: nil, params: {}, form_attributes: {}, **attributes, &block)
      raise ArgumentError, "checked: belongs to lc_menu_radio or lc_menu_checkbox" if attributes.key?(:checked)
      raise ArgumentError, "checkbox: was removed in 0.18.0; use lc_menu_checkbox" if attributes.key?(:checkbox)
      raise ArgumentError, "current: must be true or false" unless [ true, false ].include?(current)
      raise ArgumentError, "current: marks a link; give the option an href:" if current && (href.blank? || method)

      state = { aria: { current: ("page" if current) }, data: { action: "click->lc-menu#close" } }
      lc_menu_item("menuitem", label, href, tone, icon, leading, hint, method, params, form_attributes, state, attributes, &block)
    end

    # One choice of a set, with a check while it is chosen. With href: or method: choosing it
    # navigates. As a plain button it takes the check from the other radios of its group (or of the
    # menu), dispatches lc-menu:choose with { value } and closes the menu.
    def lc_menu_radio(label = nil, checked:, value: nil, href: nil, tone: :default, icon: nil, leading: nil, hint: nil, method: nil, params: {}, form_attributes: {}, **attributes, &block)
      action = href || method ? "click->lc-menu#close" : "click->lc-menu#choose"
      state = { value: (value unless href), aria: { checked: lc_menu_checked(checked) }, data: { action: action } }
      lc_menu_item("menuitemradio", label, href, tone, icon, leading, hint, method, params, form_attributes, state, attributes, &block)
    end

    # A setting that flips on click and leaves the menu open; it dispatches lc-menu:check with
    # { checked }.
    def lc_menu_checkbox(label = nil, checked:, tone: :default, icon: nil, leading: nil, hint: nil, **attributes, &block)
      state = { aria: { checked: lc_menu_checked(checked) }, data: { action: "click->lc-menu#check" } }
      lc_menu_item("menuitemcheckbox", label, nil, tone, icon, leading, hint, nil, {}, {}, state, attributes, &block)
    end

    # A labelled run of options inside a menu. Its options stay on the menu's columns.
    def lc_menu_group(label, id:, **attributes, &block)
      lc_label!(label, :label)
      lc_label!(id, :id)
      heading = tag.div(label, id: "#{id}-label", role: "presentation", data: { slot: "menu-group-label" })
      tag.div(safe_join([ heading, capture(&block) ]), **lc_attributes({ data: { slot: "menu-group" } }, attributes, { id: id, role: "group", aria: { labelledby: "#{id}-label" } }))
    end

    private
      def lc_menu_checked(checked)
        raise ArgumentError, "checked: must be true or false" unless [ true, false ].include?(checked)

        checked
      end

      # Items leave the Tab order: the menu is one Tab stop, and the arrow keys move inside it.
      def lc_menu_item(role, label, href, tone, icon, leading, hint, method, params, form_attributes, state, attributes, &block)
        tone = lc_option!(:tone, tone, Menu::TONES)
        raise ArgumentError, "Pass icon: or leading:, not both" if icon && leading
        raise ArgumentError, "method: needs an href:" if method && !href

        attributes = lc_normalize_attributes(attributes)
        disabled = attributes.delete(:disabled)
        raise ArgumentError, "Links cannot be disabled; use a menu button instead" if disabled && href && !method

        leading = lc_icon(icon) if icon
        text = block ? capture(&block) : label
        content = safe_join([
          (tag.span(leading, aria: { hidden: true }, data: { slot: "menu-item-leading" }) if leading),
          tag.span(safe_join([ tag.span(text), (tag.span(hint, data: { slot: "menu-item-hint" }) if hint) ].compact), data: { slot: "menu-item-label" }),
          (lc_icon("check", variant: :mini, data: { slot: "menu-item-check" }) unless role == "menuitem")
        ].compact)
        defaults = { class: lc_class("lc-menu-item", (tone unless tone == :default)), role: role, tabindex: -1, aria: { disabled: (true if disabled) }, data: { slot: "menu-item" } }
        merged = lc_attributes(lc_attributes(defaults, state), attributes)

        if method
          button_to(content, href, **merged, method: method, params: params, form: lc_attributes({ class: "lc-button-form" }, form_attributes))
        elsif href
          tag.a(content, **merged, href: href)
        else
          tag.button(content, **{ type: "button" }.merge(merged))
        end
      end
  end
end
