require_relative "alert_helper"

module Lostcoords::Ui
  module Toast
    extend Component
    component classes: %w[lc-toast lc-toast--destructive lc-toast--primary lc-toast--success lc-toast--warning],
      slots: %w[toast toast-action toast-close toast-message toast-undo], controllers: %w[lc-toast],
      attributes: %w[data-lc-toast-announced data-lc-toast-remaining]
    argument :message, "What it says; or pass a block"
    # How long a toast stays, by its length: long enough to read, never long enough to be in the way.
    READING_TIME = { base: 2000, per_character: 70, min: 5000, max: 10_000 }.freeze
    option :tone, "Its colour role and icon", Alert::ICONS.keys, default: :success
    option :timeout, "Milliseconds it stays; by default 5 to 10 seconds by its length, and 0 (until closed) when destructive"
    option :dismissible, "Adds a close button, which a toast that stays always has"
    option :undo, "A path that reverses the action: an Undo button after the message submits to it through Turbo. The toast stays 10 seconds and closes only by its buttons"
    option :undo_method, "The HTTP method of the undo request", %i[post patch put delete]
  end

  module ToastRegion
    extend Component
    component classes: %w[lc-toast-region], slots: %w[toast-region], controllers: %w[lc-toast-region],
      variables: %w[--lc-toast-offset --lc-toast-offset-bottom --lc-toast-offset-top]
    PLACEMENTS = %i[bottom_end bottom_center top_end top_center].freeze
    option :placement, "The edge toasts stack at", PLACEMENTS
    option :mobile_placement, "The edge below the sm breakpoint; placement: by default", PLACEMENTS, default: nil
  end

  module ToastHelper
    # A short message that floats over the page and leaves by itself. Render it inside
    # lc_toast_region, from flash or a Turbo Stream; the region announces it. A click on any toast
    # closes it. A block yields a builder: `toast.action { … }` puts a button or link after the
    # message, and whatever else the block renders is the message. `undo: path` puts an Undo
    # button there instead, which posts to path through Turbo (undo_method: picks another verb).
    def lc_toast(message = nil, **options, &block)
      Toast.parse(options) => [ { tone:, timeout:, dismissible:, undo:, undo_method: }, attributes ]
      raise ArgumentError, "timeout must be a nonnegative integer" unless timeout.nil? || (timeout.is_a?(Integer) && timeout >= 0)

      parts = Parts::Toast.new(self)
      message = capture(parts, &block).presence || message if block
      lc_label!(message, :message)
      time = Toast::READING_TIME
      raise ArgumentError, "a toast has one action; drop undo: or toast.action" if undo && parts.rendered_action
      timeout ||= if tone == :destructive
        0
      elsif undo
        time[:max]
      else
        (time[:base] + time[:per_character] * strip_tags(message.to_s).length).clamp(time[:min], time[:max])
      end
      dismissible = timeout.zero? || undo.present? if dismissible.nil?
      raise ArgumentError, "a toast that stays needs its close button; drop dismissible: false" if timeout.zero? && !dismissible

      # A press anywhere closes a toast, but not one with an undo, which a stray press would lose;
      # it closes by its close button, or as its undo submits.
      dismiss = undo ? "turbo:submit-start->lc-toast#dismiss" : "click->lc-toast#dismiss"
      data = { slot: "toast", controller: "lc-toast", action: dismiss, lc_toast_timeout_value: timeout, turbo_temporary: true }
      close = lc_icon_button(lc_t("lostcoords.ui.toast.dismiss"), icon: "x-mark", size: :sm, data: { slot: "toast-close", action: ("lc-toast#dismiss" if undo) }) if dismissible
      undo_button = lc_button_to(lc_t("lostcoords.ui.toast.undo"), undo, method: undo_method, variant: :secondary, size: :sm, form_attributes: { data: { slot: "toast-undo" } }) if undo
      action = undo_button ? tag.span(undo_button, data: { slot: "toast-action" }) : parts.rendered_action
      tag.div(**lc_attributes({ class: [ lc_class("lc-toast", tone), lc_glass_classes(:hud) ], data: data }, attributes)) do
        safe_join([ lc_alert_icon(tone), tag.span(message, data: { slot: "toast-message" }), action, close ].compact)
      end
    end

    # The fixed edge that holds toasts. Render it once in the layout and append toasts to it; it
    # shows in the top layer, above dialogs and sticky chrome, and announces each toast to screen
    # readers. --lc-toast-offset sets the distance from the edges, and --lc-toast-offset-top or
    # --lc-toast-offset-bottom one edge, such as below a sticky header.
    def lc_toast_region(**options, &block)
      ToastRegion.parse(options) => [ { placement:, mobile_placement: }, attributes ]
      data = { slot: "toast-region", controller: "lc-toast-region", placement: placement.to_s.dasherize, mobile_placement: mobile_placement&.to_s&.dasherize }
      tag.div(**lc_attributes({ class: "lc-toast-region", data: data }, attributes, { popover: "manual" })) { capture(&block) if block }
    end
  end
end
