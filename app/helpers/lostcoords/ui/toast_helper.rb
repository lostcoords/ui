require_relative "alert_helper"

module Lostcoords::Ui
  module Toast
    extend Component
    # How long a toast stays, by its length: long enough to read, never long enough to be in the way.
    READING_TIME = { base: 2000, per_character: 70, min: 5000, max: 10_000 }.freeze
  end

  module ToastRegion
    extend Component
    PLACEMENTS = %i[bottom_end bottom_center top_end top_center].freeze
    # The toasts it shows for a request, by kind: tone and whether it has Retry.
    REQUEST_TOASTS = { server: [ :destructive, true ], network: [ :warning, true ], timeout: [ :warning, true ], session: [ :warning, true ], unavailable: [ :warning, true ],
      throttled_wait: [ :warning, true ], throttled: [ :warning, false ], too_large: [ :warning, false ], offline: [ :warning, false ], reverted: [ :warning, false ] }.freeze
  end

  module ToastHelper
    # A short message that floats over the page and leaves by itself. Render it inside
    # lc_toast_region, from flash or a Turbo Stream; the region announces it. A click on any toast
    # closes it. A block yields a builder: `toast.action { … }` puts a button or link after the
    # message, and whatever else the block renders is the message. `undo: path` puts an Undo
    # button there instead, which posts to path through Turbo (undo_method: picks another verb,
    # undo_params: what it sends, such as the ids of a bulk action).
    #
    # after_refresh: true is for a response that shows the toast and then refreshes the page (a modal's
    # save: close the modal, toast, refresh): the toast waits in a <template> and shows as the
    # refresh renders, so it lands with the change it names. A stream helper would only wrap this
    # same toast, and the toast's own options (tone, undo) belong to lc_toast, so it is an option.
    def lc_toast(message = nil, **options, &block)
      Toast.parse(options) => [ { tone:, timeout:, dismissible:, undo:, undo_method:, undo_params:, after_refresh: }, attributes ]
      raise ArgumentError, "timeout must be a nonnegative integer" unless timeout.nil? || (timeout.is_a?(Integer) && timeout >= 0)

      parts = Parts::Toast.new(self)
      message = capture(parts, &block).presence || message if block
      lc_label!(message, :message)
      raise ArgumentError, "a toast has one action; drop undo: or toast.action" if undo && parts.rendered_action
      raise ArgumentError, "undo_params: needs undo:" if undo_params && !undo
      timeout ||= if tone == :destructive
        0
      elsif undo
        Toast::READING_TIME[:max]
      else
        lc_reading_time(strip_tags(message.to_s))
      end
      dismissible = timeout.zero? || undo.present? if dismissible.nil?
      raise ArgumentError, "a toast that stays needs its close button; drop dismissible: false" if timeout.zero? && !dismissible

      # The region reads the hint out after the message, so a person who hears it knows to undo.
      data = { slot: "toast", controller: "lc-toast", lc_toast_timeout: timeout, turbo_temporary: true,
        lc_toast_hint: (lc_t("lostcoords.ui.toast.undo_available") if undo) }
      close = lc_icon_button(lc_t("lostcoords.ui.toast.dismiss"), icon: "x-mark", size: :sm, data: { slot: "toast-close" }) if dismissible
      undo_button = lc_button_to(lc_t("lostcoords.ui.toast.undo"), undo, method: undo_method, params: undo_params, variant: :secondary, size: :sm, form_attributes: { data: { slot: "toast-undo" } }) if undo
      action = undo_button ? tag.span(undo_button, data: { slot: "toast-action" }) : parts.rendered_action
      # A held toast is permanent under an id, which is how a morph that does not render it leaves it showing.
      defaults = { class: [ lc_class("lc-toast", tone), lc_glass_classes(nil) ], data: data }
      defaults = { **defaults, id: "lc-toast-#{SecureRandom.alphanumeric(8)}", "hx-preserve": true, data: { **data, turbo_permanent: true } } if after_refresh
      toast = tag.div(**lc_attributes(defaults, attributes)) do
        safe_join([ lc_alert_icon(tone), tag.span(message, data: { slot: "toast-message" }), action, close ].compact)
      end
      after_refresh ? tag.template(toast, data: { lc_toast_hold: "" }) : toast
    end

    # The fixed edge that holds toasts. Render it once in the layout and append toasts to it; it
    # shows in the top layer, above dialogs and sticky chrome, and announces each toast to screen
    # readers. --lc-toast-offset sets the distance from the edges, and --lc-toast-offset-top or
    # --lc-toast-offset-bottom one edge, such as below a sticky header. requests: true adds the
    # toasts `import "lostcoords/ui"` shows for a failed Turbo request and while the browser is
    # offline, in a <template> inside the region, which a stream's update of the region keeps.
    def lc_toast_region(**options, &block)
      ToastRegion.parse(options) => [ { placement:, mobile_placement:, variant:, stack:, requests: }, attributes ]
      data = { slot: "toast-region", controller: "lc-toast-region", placement: placement.to_s.dasherize, mobile_placement: mobile_placement&.to_s&.dasherize,
        variant: (variant if variant == :inverted), stack: ("" if stack) }
      tag.div(**lc_attributes({ class: "lc-toast-region", data: data }, attributes, { popover: "manual" })) do
        safe_join([ lc_toast_bases(requests), (capture(&block) if block) ].compact)
      end
    end

    private
      # On every page, so it holds a toast for each tone, with a close button, which a toast the
      # `lc:toast` event shows (helpers/toast) is cloned from. With requests: true each tone's
      # toast also has Retry and a line for each kind of request failure of that tone: its message
      # and timeout, and whether it has Retry. helpers/requests builds a kind's toast from its
      # tone's, without the parts it lacks.
      def lc_toast_bases(requests)
        lines = requests ? ToastRegion::REQUEST_TOASTS.group_by { |_, (tone, _)| tone } : {}
        toasts = Alert::ICONS.keys.map do |tone|
          kinds = lines.fetch(tone, [])
          lc_toast("…", tone: tone, timeout: 0, data: { lc_toast_base: tone }) do |toast|
            next "…" if kinds.empty?

            toast.action { lc_button(lc_t("lostcoords.ui.request.retry"), variant: :secondary, size: :sm, data: { lc_request_retry: "" }) }
            safe_join(kinds.map do |kind, (_, retriable)|
              message = lc_t("lostcoords.ui.request.#{kind}")
              # One with Retry, or about being offline, stays; the rest are read and go.
              timeout = retriable || kind == :offline ? 0 : lc_reading_time(message)
              extra = kind == :session ? { lc_request_draft: lc_t("lostcoords.ui.request.session_draft"), lc_request_action: lc_t("lostcoords.ui.request.reload") } : {}
              tag.span(message, data: { lc_request_toast: kind, lc_toast_timeout: timeout, lc_request_retriable: ("" if retriable), **extra })
            end)
          end
        end
        reading = Toast::READING_TIME.values_at(:base, :per_character, :min, :max).join(" ")
        tag.template(safe_join(toasts), data: { lc_toast_bases: "", lc_request_toasts: ("" if requests), lc_toast_reading: reading, lc_request_ready: (lc_t("lostcoords.ui.request.ready") if requests) })
      end

      # Long enough to read text, never long enough to be in the way.
      def lc_reading_time(text)
        Toast::READING_TIME => { base:, per_character:, min:, max: }
        (base + per_character * text.length).clamp(min, max)
      end
  end
end
