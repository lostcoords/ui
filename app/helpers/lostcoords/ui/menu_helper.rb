require_relative "panel_helper"

module Lostcoords::Ui
  module Menu
    extend Component
    component classes: %w[lc-menu], slots: %w[menu], attributes: %w[data-lc-menu data-lc-menu-ignore data-lc-menu-target]
    event "lc-menu:before-open", "The menu is about to open; cancel it to keep it shut", detail: { panel: "The menu panel", opener: "The element that opened it, or null" }, cancelable: true
    event "lc-menu:check", "A checkbox item toggled", detail: { checked: "Whether it is now checked" }
    event "lc-menu:choose", "A radio item was chosen", detail: { value: "The item's value, or null" }
    event "lc-menu:close", "The menu has closed"
    event "lc-menu:open", "The menu has opened"
    element :div
    option :label, "Names the menu, and is the button trigger's text", default: -> { Support.t("lostcoords.ui.menu.label") }
    Panel.trigger_options(self, kind: :menu)
    pattern "menu-button", "Menu button"
    key %w[Enter Space], "On the trigger, opens the menu on its first item; on an item, chooses it"
    key "ArrowDown", "On the trigger, opens the menu on its first item; in the menu, moves to the next item, from the last to the first"
    key "ArrowUp", "On the trigger, opens the menu on its last item; in the menu, moves to the previous item, from the first to the last"
    key %w[Home End], "Moves to the first or the last item"
    key :letter, "Moves to the next item whose label starts with it; a word typed quickly matches the start of a label"
    key "Escape", "Closes the menu and puts focus back on its trigger"
    key "Tab", "Closes the menu and moves on from its trigger"
    aria "aria-haspopup", "menu, on the trigger, with aria-expanded while the menu is open and aria-controls naming it"
    aria "role=menu", "The panel, named by label:"
    aria "role=menuitem", "Each lc_menu_option; lc_menu_radio is a menuitemradio and lc_menu_checkbox a menuitemcheckbox, with aria-checked"
    aria "aria-disabled", "On an item that can't be chosen: it still takes focus, so it can be found"
    aria "aria-current", "page, on an item that links to the page the reader is on"
    aria "aria-keyshortcuts", "On an option with shortcut:, its key; mod is said as both Control and Meta"
    aria "role=group", "lc_menu_group, named by its label"
  end

  module MenuItem
    extend Component
    component helpers: %i[lc_menu_option lc_menu_radio lc_menu_checkbox], classes: %w[lc-menu-item lc-menu-item--destructive lc-menu-item--switch],
      slots: %w[menu-item menu-item-check menu-item-hint menu-item-label menu-item-leading menu-item-shortcut]
    element :button, :a, via: :button_to, only: %i[lc_menu_option lc_menu_radio]
    element :button, only: :lc_menu_checkbox
    argument :label, "Its text; or pass a block"
    option :checked, "Whether it is chosen", [ true, false ], required: true, only: %i[lc_menu_radio lc_menu_checkbox]
    option :value, "Sent with lc-menu:choose", only: :lc_menu_radio
    option :href, "Makes it a link, or with method: a form's button", only: %i[lc_menu_option lc_menu_radio]
    option :tone, "destructive for an action that deletes or leaves", %i[default destructive]
    option :variant, "switch draws a switch where the check would be, for a setting that turns on and off", %i[check switch], default: :check, only: :lc_menu_checkbox
    flag :current, "Marks a link to the page the reader is on (aria-current=\"page\"), in the primary colour", only: :lc_menu_option
    option :icon, "A leading Heroicon"
    option :leading, "Other leading content, such as an avatar, hidden from assistive technology so the label stays the name"
    option :hint, "A second line"
    option :shortcut, "The key your page binds to the same action, shown at the item's end as lc_kbd shows it, such as \"s\" or \"mod+shift+d\", and said through aria-keyshortcuts; the kit doesn't press it", only: :lc_menu_option
    option :method, "Submits with this HTTP method, as button_to does", only: %i[lc_menu_option lc_menu_radio]
    option :params, "button_to's params", default: {}, only: %i[lc_menu_option lc_menu_radio]
    option :form_attributes, "Attributes for button_to's form", default: {}, only: %i[lc_menu_option lc_menu_radio]
    removed :look, "use variant:", "0.24.0"
    # shortcut:'s modifiers and named keys, which lc_kbd draws, as aria-keyshortcuts spells them.
    MODIFIERS = { "ctrl" => "Control", "alt" => "Alt", "option" => "Alt", "meta" => "Meta", "shift" => "Shift" }.freeze
    KEYS = { "esc" => "Escape", "escape" => "Escape", "enter" => "Enter", "return" => "Enter", "tab" => "Tab", "space" => "Space", "backspace" => "Backspace",
      "delete" => "Delete", "home" => "Home", "end" => "End", "pageup" => "PageUp", "pagedown" => "PageDown", "up" => "ArrowUp", "down" => "ArrowDown",
      "left" => "ArrowLeft", "right" => "ArrowRight" }.freeze
  end

  module MenuGroup
    extend Component
    component slots: %w[menu-group menu-group-label]
    element :div
    argument :label, "The heading over its options"
    option :id, "The group's id, which its label's id starts from", required: true
  end

  module MenuHelper
    # A button that opens a menu of actions: the block's lc_menu_option, lc_menu_radio,
    # lc_menu_checkbox and lc_menu_group. The default trigger is the label, then a chevron that
    # turns while open. It names an action menu; a trigger that shows a value is lc_select_trigger
    # in a trigger part: `menu.trigger { |attrs| … }`.
    # lc-menu:before-open fires on the host before the menu opens, with { panel, opener }: a
    # listener can fill the panel then, or cancel the event to keep it shut. Its host is marked
    # data-lc-menu, which helpers/panels runs from the document with no controller each; reach it
    # from your code with panelFor(element). class: places the host, which holds the trigger and the
    # menu (the menu itself with trigger: false); panel_attributes: reach the menu.
    def lc_menu(**options, &block)
      Menu.parse(options) => [ { id:, label:, align:, side:, trigger:, trigger_variant:, trigger_size:, icon:, trigger_attributes:, panel_attributes: }, attributes ]
      default_trigger = lc_panel_trigger(label, trigger, icon, trigger_variant, trigger_size, chevron: true)
      lc_panel(id: id, label: label, kind: :menu, side: side, align: align, attributes: attributes, panel_attributes: lc_attributes({ data: { slot: "menu" } }, panel_attributes),
        default_trigger: default_trigger, trigger_attributes: trigger_attributes, &block)
    end

    # An action in a menu: a link with href:, a button without, or a form's button with method:.
    # disabled: true keeps the item reachable by the arrow keys and makes it do nothing. A block
    # replaces the label.
    def lc_menu_option(label = nil, **options, &block)
      MenuItem.parse(options, :lc_menu_option) => [ { href:, tone:, current:, icon:, leading:, hint:, shortcut:, method:, params:, form_attributes: }, attributes ]
      raise ArgumentError, "current: marks a link; give the option an href:" if current && (href.blank? || method)

      state = { aria: { current: ("page" if current), keyshortcuts: (lc_menu_keyshortcuts(shortcut) if shortcut.present?) }, data: { action: "click->lc-menu#close" } }
      trailing = lc_kbd(shortcut, aria: { hidden: true }, data: { slot: "menu-item-shortcut" }) if shortcut.present?
      lc_menu_item("menuitem", label, href, tone, icon, leading, hint, method, params, form_attributes, state, attributes, trailing: trailing, &block)
    end

    # One choice of a set, with a check while it is chosen. With href: or method: choosing it
    # navigates. As a plain button it takes the check from the other radios of its group (or of the
    # menu), dispatches lc-menu:choose with { value } and closes the menu.
    def lc_menu_radio(label = nil, **options, &block)
      MenuItem.parse(options, :lc_menu_radio) => [ { checked:, value:, href:, tone:, icon:, leading:, hint:, method:, params:, form_attributes: }, attributes ]
      action = href || method ? "click->lc-menu#close" : "click->lc-menu#choose"
      state = { value: (value unless href), aria: { checked: checked }, data: { action: action } }
      lc_menu_item("menuitemradio", label, href, tone, icon, leading, hint, method, params, form_attributes, state, attributes, &block)
    end

    # A setting that flips on click and leaves the menu open; it dispatches lc-menu:check with
    # { checked }. variant: :switch draws it as a settings row, a switch in place of the check.
    def lc_menu_checkbox(label = nil, **options, &block)
      MenuItem.parse(options, :lc_menu_checkbox) => [ { checked:, tone:, icon:, leading:, hint:, variant: }, attributes ]
      state = { class: ("lc-menu-item--switch" if variant == :switch), aria: { checked: checked }, data: { action: "click->lc-menu#check" } }
      lc_menu_item("menuitemcheckbox", label, nil, tone, icon, leading, hint, nil, {}, {}, state, attributes, &block)
    end

    # A labelled run of options inside a menu. Its options stay on the menu's columns.
    def lc_menu_group(label, **options, &block)
      MenuGroup.parse(options) => [ { id: }, attributes ]
      lc_label!(label, :label)
      lc_label!(id, :id)
      heading = tag.div(label, id: "#{id}-label", role: "presentation", data: { slot: "menu-group-label" })
      tag.div(safe_join([ heading, capture(&block) ]), **lc_attributes({ data: { slot: "menu-group" } }, attributes, { id: id, role: "group", aria: { labelledby: "#{id}-label" } }))
    end

    private
      # "mod+shift+d" as aria-keyshortcuts spells it, "Control+Shift+D Meta+Shift+D": mod is ⌘ on
      # Apple platforms and Ctrl elsewhere, and the server doesn't know which, so it says both.
      def lc_menu_keyshortcuts(shortcut)
        *held, key = shortcut.to_s.split(/\+(?!\z)/).map(&:strip)
        held = held.map(&:downcase)
        unknown = held - MenuItem::MODIFIERS.keys - %w[mod]
        raise ArgumentError, "shortcut: #{shortcut.inspect} has no key, or a modifier the kit doesn't know (#{unknown.join(', ')})" if key.blank? || unknown.any?

        key = MenuItem::KEYS.fetch(key.downcase) { key.length == 1 ? key.upcase : key }
        variants = held.include?("mod") ? %w[Control Meta] : [ nil ]
        variants.map do |mod|
          names = (held - %w[mod]).map { |name| MenuItem::MODIFIERS.fetch(name) } + [ mod ].compact
          [ *%w[Control Alt Meta Shift].select { |name| names.include?(name) }, key ].join("+")
        end.join(" ")
      end

      # Items leave the Tab order: the menu is one Tab stop, and the arrow keys move inside it.
      def lc_menu_item(role, label, href, tone, icon, leading, hint, method, params, form_attributes, state, attributes, trailing: nil, &block)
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
          (lc_icon("check", variant: :mini, data: { slot: "menu-item-check" }) unless role == "menuitem"),
          trailing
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
