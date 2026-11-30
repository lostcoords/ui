module Lostcoords::Ui
  module Panel
    # Where the panel opens: from which edge of its trigger, and how it lines up along that edge
    # (start and end follow the writing direction). A panel that doesn't fit flips to the other side.
    SIDES = %i[bottom top].freeze
    ALIGNS = %i[start center end].freeze
    TRIGGERS = %i[button icon].freeze
  end

  # What lc_menu, lc_popover and lc_split_button share: a trigger and the panel it opens in the top
  # layer (popover="manual"), in a wrapper that hosts the controller.
  module PanelHelper
    private
      # The default trigger as a callable that takes the panel's wiring, or nil for trigger: false.
      def lc_panel_trigger(label, trigger, icon, variant, size, chevron: false, button_icon: nil)
        return if trigger == false

        custom = trigger.is_a?(String) && trigger.html_safe?
        kind = custom ? :custom : lc_option!(:trigger, trigger, Panel::TRIGGERS)
        lambda do |wiring|
          next lc_button(label, variant: variant, size: size, icon: "chevron-down", icon_position: :end, **wiring) if kind == :button && chevron
          next lc_button(label, variant: variant, size: size, icon: button_icon, **wiring) if kind == :button

          classes = lc_icon_button_classes(size: size, quiet: true)
          tag.button(custom ? trigger : lc_icon(icon), **lc_attributes({ type: "button", class: classes, aria: { label: label }, data: { slot: "icon-button" } }, wiring))
        end
      end

      # The block runs before the default trigger renders, so a trigger part can replace it. Without
      # a default trigger only the panel renders, for a caller that hosts the controller on an
      # ancestor and wires its own triggers.
      def lc_panel(id:, label:, controller:, role:, classes:, side:, align:, attributes:, default_trigger:, title: nil, trigger_attributes: {}, wrapper_attributes: {}, &block)
        lc_label!(id, :id)
        lc_label!(label, :label)
        side = lc_option!(:side, side, Panel::SIDES)
        align = lc_option!(:align, align, Panel::ALIGNS)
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
