require_relative "button_helper"

module Lostcoords::Ui
  module Panel
    extend Component
    component helpers: [], classes: %w[lc-panel lc-panel-host],
      variables: %w[--lc-panel-distance --lc-panel-duration --lc-panel-ease --lc-panel-exit-duration --lc-panel-scale]
    event "lc:before-open", "Some panel is about to open, so others can close", detail: { source: "The panel opening" }, bubbles: false
    # lc_dialog's trigger_variant: too, which lc_panel_trigger draws the same way.
    TRIGGER_VARIANT_DOC = "The trigger's lc_button variant. Without one the button trigger is secondary and the icon trigger " \
      "is quiet, a ghost whose icon grows when it is hovered, focused or open; with one the icon trigger takes that variant's fill"

    # How each kind of panel is wired. The host carries the mark (data-lc-menu or data-lc-popover)
    # that helpers/panels runs from the document; the trigger and the panel are its targets, and the
    # trigger's action toggles it, in the shape of a Stimulus controller's markup.
    WIRING = {
      menu: { role: "menu", class: "lc-menu", host: { lc_menu: "" }, trigger: { lc_menu_target: "trigger", action: "lc-menu#toggle" }, panel: { lc_menu_target: "popover" } },
      popover: { role: "dialog", class: "lc-popover", host: { lc_popover: "" }, trigger: { lc_popover_target: "trigger", action: "lc-popover#toggle" }, panel: { lc_popover_target: "popover" } }
    }.freeze

    # The trigger and placement options lc_menu (kind: :menu), lc_popover (kind: :popover) and
    # lc_split_button (no kind: it has its own trigger) share.
    def self.trigger_options(component, kind: nil)
      component.option :id, "The panel's id", required: true
      component.option :align, "How the panel lines up along its trigger's edge; start and end follow the writing direction", %i[end start center]
      component.option :panel_attributes, "Attributes for the panel, such as its width. class: and the rest land on the outer element: the host around the trigger and the panel, or the panel itself with trigger: false", default: {}
      return unless kind

      component.option :side, "The edge of its trigger it opens from; a panel that doesn't fit flips", %i[bottom top]
      component.option :trigger, "button (the label), icon (an icon button named by the label), rendered HTML for the icon button's content, or false for the " \
        "panel alone, inside an element of yours marked data-lc-#{kind} that also holds its triggers (lc_#{kind}_trigger_attributes); the kit runs the panel from that mark",
        [ :button, :icon, false, ActiveSupport::SafeBuffer ]
      component.option :trigger_variant, TRIGGER_VARIANT_DOC, Button.values(:variant), default: nil
      component.option :trigger_size, "The trigger's size", Button.values(:size), default: :md
      component.option :icon, "The icon trigger's Heroicon", default: "ellipsis-vertical"
      component.option :trigger_attributes, "Attributes for the default trigger", default: {}
      component.removed :wrapper_attributes, "class: and the host's other attributes go on lc_#{kind} itself; panel_attributes: takes the panel's", "0.24.0"
    end
  end

  # The wiring of a trigger of your own for a panel rendered with trigger: false.
  module PanelTrigger
    extend Component
    component helpers: %i[lc_menu_trigger_attributes lc_popover_trigger_attributes]
    element :button
    argument :id, "The id of the panel it opens, an lc_menu or lc_popover rendered with trigger: false"
    argument :attributes, "Your element's own attributes, merged with the wiring as a component merges them: class:, data: actions and aria-describedby add up"
    aria "aria-haspopup", "menu or dialog, with aria-expanded and aria-controls naming the panel"
  end

  # What lc_menu, lc_popover and lc_split_button share: a trigger and the panel it opens in the top
  # layer (popover="manual"), in a wrapper marked data-lc-menu or data-lc-popover, which
  # helpers/panels runs from the document.
  module PanelHelper
    # The attributes that make an element of yours a trigger of a menu rendered with trigger: false,
    # the same wiring the menu's own trigger gets, without an id, so any number of triggers can share
    # one menu: `tag.button "Actions", **lc_menu_trigger_attributes("card-actions")`. An element of
    # yours marked data-lc-menu holds them and the menu, and the kit runs it from there: the menu
    # opens beside the one pressed (or reached with the arrow keys), and lc-menu:before-open names
    # it as opener, to fill the menu for it.
    def lc_menu_trigger_attributes(id, **attributes)
      PanelTrigger.parse(attributes, :lc_menu_trigger_attributes) => [ _, attributes ]
      lc_panel_trigger_wiring(id, :menu, attributes)
    end

    # The same for a popover rendered with trigger: false, such as an element marked data-lc-popover
    # around a list of result cards whose buttons share one panel that lc-popover:before-open fills.
    def lc_popover_trigger_attributes(id, **attributes)
      PanelTrigger.parse(attributes, :lc_popover_trigger_attributes) => [ _, attributes ]
      lc_panel_trigger_wiring(id, :popover, attributes)
    end

    private
      def lc_panel_trigger_wiring(id, kind, attributes)
        lc_label!(id, :id)
        wiring = Panel::WIRING.fetch(kind)
        lc_attributes({}, attributes, { aria: { haspopup: wiring[:role], expanded: false, controls: id }, data: wiring[:trigger] })
      end

      # The default trigger as a callable that takes the panel's wiring, or nil for trigger: false.
      # variant: nil, when the caller asked for none, is a secondary button or a quiet ghost icon.
      def lc_panel_trigger(label, trigger, icon, variant, size, chevron: false, button_icon: nil)
        return if trigger == false

        custom = trigger.is_a?(ActiveSupport::SafeBuffer)
        kind = custom ? :custom : trigger
        lambda do |wiring|
          next lc_button(label, variant: variant || :secondary, size: size, icon: "chevron-down", icon_position: :end, **wiring) if kind == :button && chevron
          next lc_button(label, variant: variant || :secondary, size: size, icon: button_icon, **wiring) if kind == :button

          classes = lc_icon_button_classes(size: size, variant: variant, quiet: variant.nil?)
          tag.button(custom ? trigger : lc_icon(icon), **lc_attributes({ type: "button", class: classes, aria: { label: label }, data: { slot: "icon-button" } }, wiring))
        end
      end

      # The block runs before the default trigger renders, so a trigger part can replace it. Without
      # a default trigger only the panel renders, for a caller that marks an element around it
      # data-lc-menu (or data-lc-popover) and wires its own triggers. attributes land on the outer
      # element: the host, or the panel when it renders alone; panel_attributes always on the panel.
      def lc_panel(id:, label:, kind:, side:, align:, attributes:, panel_attributes:, default_trigger:, title: nil, trigger_attributes: {}, host_data: nil, &block)
        lc_label!(id, :id)
        lc_label!(label, :label)
        standalone = default_trigger.nil?
        raise ArgumentError, "trigger: false renders no trigger" if standalone && trigger_attributes.present?

        marks = Panel::WIRING.fetch(kind)
        role = marks[:role]
        wiring = { id: "#{id}-trigger", aria: { haspopup: role, expanded: false, controls: id }, data: marks[:trigger] }
        parts = Parts::Panel.new(self, wiring)
        content = capture(parts, &block) if block
        trigger = parts.rendered_trigger || default_trigger.call(lc_attributes(trigger_attributes, {}, wiring)) unless standalone
        name = if title then { labelledby: "#{id}-title" } elsif standalone then { label: label } else { labelledby: "#{id}-trigger" } end
        required = { id: id, role: role, popover: "manual", tabindex: (-1 if role == "dialog"), aria: name, data: marks[:panel] }
        defaults = { class: "lc-panel #{marks[:class]} #{lc_glass_classes(:menu)}", data: { side: side, align: align } }
        heading = tag.h2(title, id: "#{id}-title", class: "lc-heading lc-heading--subheading") if title
        own = standalone ? lc_attributes(panel_attributes, attributes) : panel_attributes
        panel = tag.div(safe_join([ heading, content ].compact), **lc_attributes(defaults, own, required))
        return panel if standalone

        tag.div(safe_join([ trigger, panel ]), **lc_attributes({ class: "lc-panel-host" }, attributes, { data: marks[:host].merge(host_data || {}) }))
      end
  end
end
