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
      component.option :wrapper_attributes, "Attributes for the wrapper that hosts the controller", default: {}
    end
  end

  # What lc_menu, lc_popover and lc_split_button share: a trigger and the panel it opens in the top
  # layer (popover="manual"), in a wrapper that hosts the controller.
  module PanelHelper
    private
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
      # a default trigger only the panel renders, for a caller that hosts the controller on an
      # ancestor and wires its own triggers.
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

        tag.div(safe_join([ trigger, panel ]), **lc_attributes({ class: "lc-panel-host" }, wrapper_attributes, { data: { controller: controller } }))
      end
  end
end
