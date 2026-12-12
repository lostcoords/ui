require_relative "button_helper"

module Lostcoords::Ui
  module Panel
    extend Component
    component helpers: [], classes: %w[lc-panel lc-panel-host], events: %w[lc:before-open]
    # lc_dialog's trigger_variant: too, which lc_panel_trigger draws the same way.
    TRIGGER_VARIANT_DOC = "The trigger's lc_button variant. Without one the button trigger is secondary and the icon trigger " \
      "is quiet, a ghost whose icon grows when it is hovered, focused or open; with one the icon trigger takes that variant's fill"

    # The trigger and placement options lc_menu, lc_popover and lc_split_button share.
    def self.trigger_options(component, trigger: true)
      component.option :id, "The panel's id", required: true
      component.option :align, "How the panel lines up along its trigger's edge; start and end follow the writing direction", %i[end start center]
      return unless trigger

      component.option :side, "The edge of its trigger it opens from; a panel that doesn't fit flips", %i[bottom top]
      component.option :trigger, "button (the label), icon (an icon button named by the label), rendered HTML for its content, or false for the panel alone, in a host that wires its own triggers",
        [ :button, :icon, false, ActiveSupport::SafeBuffer ]
      component.option :trigger_variant, TRIGGER_VARIANT_DOC, Button.values(:variant), default: nil
      component.option :trigger_size, "The trigger's size", Button.values(:size), default: :md
      component.option :icon, "The icon trigger's Heroicon", default: "ellipsis-vertical"
      component.option :trigger_attributes, "Attributes for the default trigger", default: {}
      component.option :wrapper_attributes, "Attributes for the wrapper that hosts the panel; with config.lostcoords_ui.delegated_panels on, data: { controller: \"lc-menu\" } (or \"lc-popover\") gives it the Stimulus controller", default: {}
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
  # layer (popover="manual"), in a wrapper that hosts it: data-controller="lc-menu" (or "lc-popover"),
  # or data-lc-menu (data-lc-popover) with config.lostcoords_ui.delegated_panels on.
  module PanelHelper
    # The attributes that make an element of yours a trigger of a menu rendered with trigger: false,
    # the same wiring the menu's own trigger gets, without an id, so any number of triggers can share
    # one menu: `tag.button "Actions", **lc_menu_trigger_attributes("card-actions")`. The host around
    # them carries data-controller="lc-menu" or data-lc-menu, which runs it with no controller; the menu
    # opens beside the one pressed (or reached with the arrow keys), and lc-menu:before-open names
    # it as opener, to fill the menu for it.
    def lc_menu_trigger_attributes(id, **attributes)
      PanelTrigger.parse(attributes, :lc_menu_trigger_attributes) => [ _, attributes ]
      lc_panel_trigger_wiring(id, "lc-menu", "menu", attributes)
    end

    # The same for a popover rendered with trigger: false, such as one host with data-lc-popover
    # around a list of result cards whose buttons share one panel that lc-popover:before-open fills.
    def lc_popover_trigger_attributes(id, **attributes)
      PanelTrigger.parse(attributes, :lc_popover_trigger_attributes) => [ _, attributes ]
      lc_panel_trigger_wiring(id, "lc-popover", "dialog", attributes)
    end

    private
      # config.lostcoords_ui.delegated_panels. A view can answer for itself, as the docs' page of
      # panels as an app renders them by default does.
      def lc_delegated_panels? = Engine.config.lostcoords_ui.delegated_panels == true

      # The host's mark: data-lc-menu or data-lc-popover, which helpers/panels runs from the document
      # with no controller each, or by default data-controller="lc-menu" or "lc-popover".
      def lc_panel_host_data(controller)
        lc_delegated_panels? ? { controller.tr("-", "_").to_sym => "" } : { controller: controller }
      end

      def lc_panel_trigger_wiring(id, controller, role, attributes)
        lc_label!(id, :id)
        lc_attributes({}, attributes, { aria: { haspopup: role, expanded: false, controls: id }, data: { "#{controller}_target" => "trigger", action: "#{controller}#toggle" } })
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
      # a default trigger only the panel renders, for a caller that hosts it on an ancestor
      # (data-controller="lc-menu", or data-lc-menu) and wires its own triggers.
      def lc_panel(id:, label:, controller:, role:, classes:, side:, align:, attributes:, default_trigger:, title: nil, trigger_attributes: {}, wrapper_attributes: {}, &block)
        lc_label!(id, :id)
        lc_label!(label, :label)
        standalone = default_trigger.nil?
        raise ArgumentError, "trigger: false renders no trigger or wrapper" if standalone && (trigger_attributes.present? || wrapper_attributes.present?)

        wiring = { id: "#{id}-trigger", aria: { haspopup: role, expanded: false, controls: id }, data: { "#{controller}_target" => "trigger", action: "#{controller}#toggle" } }
        parts = Parts::Panel.new(self, wiring)
        content = capture(parts, &block) if block
        trigger = parts.rendered_trigger || default_trigger.call(lc_attributes(trigger_attributes, {}, wiring)) unless standalone
        name = if title then { labelledby: "#{id}-title" } elsif standalone then { label: label } else { labelledby: "#{id}-trigger" } end
        required = { id: id, role: role, popover: "manual", tabindex: (-1 if role == "dialog"), aria: name, data: { "#{controller}_target" => "popover" } }
        defaults = { class: "lc-panel #{classes} #{lc_glass_classes(:menu)}", data: { side: side, align: align } }
        heading = tag.h2(title, id: "#{id}-title", class: "lc-heading lc-heading--subheading") if title
        panel = tag.div(safe_join([ heading, content ].compact), **lc_attributes(defaults, attributes, required))
        return panel if standalone

        tag.div(safe_join([ trigger, panel ]), **lc_attributes({ class: "lc-panel-host" }, wrapper_attributes, { data: lc_panel_host_data(controller) }))
      end
  end
end
