require_relative "alert_helper"

module Lostcoords::Ui
  module Toast
    extend Component
    component classes: %w[lc-toast lc-toast--destructive lc-toast--primary lc-toast--success lc-toast--warning],
      slots: %w[toast toast-action toast-close toast-message toast-undo], controllers: %w[lc-toast],
      attributes: %w[data-lc-toast-announced data-lc-toast-hint data-lc-toast-hold data-lc-toast-remaining]
    event "lc-request:failed", "A request failed; cancel it to show no toast", detail: { kind: "server, network, timeout, session, too_large, throttled, unavailable or page", status: "The HTTP status, or null", url: "The request's address", retry: "A function that sends it again, or null", retryAfter: "Seconds to wait, or null", attempts: "How many were sent, or null", form: "The form that sent it, or null" }, cancelable: true
    event "lc-toast-region:toggle", "A toast region opened or emptied", detail: { open: "Whether a toast is showing or held" }, bubbles: false
    element :div
    argument :message, "What it says; or pass a block"
    # How long a toast stays, by its length: long enough to read, never long enough to be in the way.
    READING_TIME = { base: 2000, per_character: 70, min: 5000, max: 10_000 }.freeze
    option :tone, "Its colour role and icon, as on lc_alert; success for an action that went through", Alert::ICONS.keys
    option :timeout, "Milliseconds it stays; by default 5 to 10 seconds by its length, and 0 (until closed) when destructive"
    option :dismissible, "Adds a close button, which a toast that stays always has"
    option :undo, "A path that reverses the action: an Undo button after the message submits to it through Turbo. The toast stays 10 seconds and closes only by its buttons"
    flag :after_refresh, "Holds the toast in a template until the page refresh the same response asks for renders (or 2 seconds, if none comes), so it lands with the change it names; it keeps its place through that refresh's morph. Give it an id: to choose the one it is kept by"
    option :undo_method, "The HTTP method of the undo request", %i[post patch put delete]
    option :undo_params, "Parameters the undo request sends, as button_to's params: (a list becomes name[] fields, such as ids: [3, 4])"
    aria "aria-live", "Its text is read out through the region's live regions as it appears: politely, or assertively for a destructive toast. Its clock stops while it has focus"
  end

  module ToastRegion
    extend Component
    component classes: %w[lc-toast-region], slots: %w[toast-region], controllers: %w[lc-toast-region],
      variables: %w[--lc-toast-action-fill --lc-toast-close-ink --lc-toast-destructive --lc-toast-fill --lc-toast-ink --lc-toast-offset
        --lc-toast-offset-bottom --lc-toast-edge --lc-toast-offset-top --lc-toast-primary --lc-toast-radius --lc-toast-rim --lc-toast-shadow --lc-toast-solid
        --lc-toast-success --lc-toast-warning],
      attributes: %w[data-lc-request-action data-lc-request-draft data-lc-request-ready data-lc-request-retriable data-lc-request-retry data-lc-request-toast data-lc-request-toasts data-lc-toast-count data-lc-toast-open]
    element :div
    PLACEMENTS = %i[bottom_end bottom_center top_end top_center].freeze
    option :placement, "The edge toasts stack at", PLACEMENTS
    option :mobile_placement, "The edge below the sm breakpoint; placement: by default", PLACEMENTS, default: nil
    option :variant, "The look of every toast it shows, the kit's request toasts too: glass is the frosted pill; inverted is smoked glass, dark on a light page and a raised light step on a dark one, the polarity of a tooltip", %i[glass inverted]
    flag :stack, "With more than one toast, the older ones collapse behind the newest and fan out to the column on hover, on focus within and on a tap, and their clocks wait meanwhile; toasts then no longer replace each other"
    flag :requests, "Reports a Turbo request that fails (a toast with Retry, the screen kept as it was), one that outlasts its timeout, an expired session, an answer too large to send, a 429 or a 503 with Retry-After (the toast says how long to wait), an error page that isn't the app's own, and the browser going offline; a frame answered without the frame visits the page it got"
    # The toasts it shows for a request, by kind: tone and whether it has Retry.
    REQUEST_TOASTS = { server: [ :destructive, true ], network: [ :warning, true ], timeout: [ :warning, true ], session: [ :warning, true ], unavailable: [ :warning, true ],
      throttled_wait: [ :warning, true ], throttled: [ :warning, false ], too_large: [ :warning, false ], offline: [ :warning, false ], reverted: [ :warning, false ] }.freeze
    aria "popover", "The region shows in the top layer while it holds toasts, so no dialog or sticky header covers them; while a modal dialog is open it moves inside it"
    aria "aria-live", "Two live regions, polite and assertive, kept on the page so every toast is heard"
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

      # A press anywhere closes a toast, but not one with an undo, which a stray press would lose;
      # it closes by its close button, or as its undo submits.
      dismiss = undo ? "turbo:submit-start->lc-toast#dismiss" : "click->lc-toast#dismiss"
      # The region reads the hint out after the message, so a person who hears it knows to undo.
      data = { slot: "toast", controller: "lc-toast", action: dismiss, lc_toast_timeout_value: timeout, turbo_temporary: true,
        lc_toast_hint: (lc_t("lostcoords.ui.toast.undo_available") if undo) }
      close = lc_icon_button(lc_t("lostcoords.ui.toast.dismiss"), icon: "x-mark", size: :sm, data: { slot: "toast-close", action: ("lc-toast#dismiss" if undo) }) if dismissible
      undo_button = lc_button_to(lc_t("lostcoords.ui.toast.undo"), undo, method: undo_method, params: undo_params, variant: :secondary, size: :sm, form_attributes: { data: { slot: "toast-undo" } }) if undo
      action = undo_button ? tag.span(undo_button, data: { slot: "toast-action" }) : parts.rendered_action
      # A held toast is permanent under an id, which is how a morph that does not render it leaves it showing.
      defaults = { class: [ lc_class("lc-toast", tone), lc_glass_classes(nil) ], data: data }
      defaults = { **defaults, id: "lc-toast-#{SecureRandom.alphanumeric(8)}", data: { **data, turbo_permanent: true } } if after_refresh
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
        safe_join([ (lc_request_toasts if requests), (capture(&block) if block) ].compact)
      end
    end

    private
      # On every page, so it holds one toast for each tone, with Retry and a close button, whose
      # message is a line for each kind of that tone: its message and timeout, and whether it has
      # Retry. helpers/requests builds a kind's toast from its tone's, without the parts it lacks.
      def lc_request_toasts
        toasts = ToastRegion::REQUEST_TOASTS.group_by { |_, (tone, _)| tone }.map do |tone, kinds|
          lc_toast(tone: tone, timeout: 0) do |toast|
            toast.action { lc_button(lc_t("lostcoords.ui.request.retry"), variant: :secondary, size: :sm, data: { lc_request_retry: "" }) }
            safe_join(kinds.map do |kind, (_, retriable)|
              message = lc_t("lostcoords.ui.request.#{kind}")
              # One with Retry, or about being offline, stays; the rest are read and go.
              timeout = retriable || kind == :offline ? 0 : lc_reading_time(message)
              extra = kind == :session ? { lc_request_draft: lc_t("lostcoords.ui.request.session_draft"), lc_request_action: lc_t("lostcoords.ui.request.reload") } : {}
              tag.span(message, data: { lc_request_toast: kind, lc_toast_timeout_value: timeout, lc_request_retriable: ("" if retriable), **extra })
            end)
          end
        end
        tag.template(safe_join(toasts), data: { lc_request_toasts: "", lc_request_ready: lc_t("lostcoords.ui.request.ready") })
      end

      # Long enough to read text, never long enough to be in the way.
      def lc_reading_time(text)
        Toast::READING_TIME => { base:, per_character:, min:, max: }
        (base + per_character * text.length).clamp(min, max)
      end
  end
end
