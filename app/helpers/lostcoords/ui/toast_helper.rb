require_relative "alert_helper"

module Lostcoords::Ui
  module Toast
    extend Component
    component classes: %w[lc-toast lc-toast--destructive lc-toast--primary lc-toast--success lc-toast--warning],
      slots: %w[toast toast-action toast-close toast-message], controllers: %w[lc-toast],
      attributes: %w[data-lc-toast-announced data-lc-toast-remaining]
    argument :message, "What it says; or pass a block"
    # How long a toast stays, by its length: long enough to read, never long enough to be in the way.
    READING_TIME = { base: 2000, per_character: 70, min: 5000, max: 10_000 }.freeze
    option :tone, "Its colour role and icon", Alert::ICONS.keys, default: :success
    option :timeout, "Milliseconds it stays; by default 5 to 10 seconds by its length, and 0 (until closed) when destructive"
    option :dismissible, "Adds a close button, which a toast that stays always has"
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
    # message, and whatever else the block renders is the message.
    def lc_toast(message = nil, **options, &block)
      Toast.parse(options) => [ { tone:, timeout:, dismissible: }, attributes ]
      raise ArgumentError, "timeout must be a nonnegative integer" unless timeout.nil? || (timeout.is_a?(Integer) && timeout >= 0)

      parts = Parts::Toast.new(self)
      message = capture(parts, &block).presence || message if block
      lc_label!(message, :message)
      time = Toast::READING_TIME
      timeout ||= tone == :destructive ? 0 : (time[:base] + time[:per_character] * strip_tags(message.to_s).length).clamp(time[:min], time[:max])
      dismissible = timeout.zero? if dismissible.nil?
      raise ArgumentError, "a toast that stays needs its close button; drop dismissible: false" if timeout.zero? && !dismissible

      data = { slot: "toast", controller: "lc-toast", action: "click->lc-toast#dismiss", lc_toast_timeout_value: timeout, turbo_temporary: true }
      close = lc_icon_button(lc_t("lostcoords.ui.toast.dismiss"), icon: "x-mark", size: :sm, data: { slot: "toast-close" }) if dismissible
      tag.div(**lc_attributes({ class: [ lc_class("lc-toast", tone), lc_glass_classes(:hud) ], data: data }, attributes)) do
        safe_join([ lc_alert_icon(tone), tag.span(message, data: { slot: "toast-message" }), parts.rendered_action, close ].compact)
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
