module Lostcoords::Ui
  module Button
    extend Component
  end

  module ButtonHelper
    def lc_button(content = nil, **options, &content_block)
      Button.parse(options) => [ { icon:, icon_position:, busy:, available_at:, waiting_label: } => look, attributes ]
      root = lc_button_root(**look).merge(type: "button", disabled: (true if busy), aria: { busy: (true if busy) })
      content = lc_button_content(content, icon, icon_position, &content_block)
      root, content = lc_button_wait(root, content, available_at, waiting_label) if available_at
      tag.button(content, **lc_attributes(root, attributes))
    end

    def lc_button_link_to(content = nil, url = nil, **options, &content_block)
      Button.parse(options, :lc_button_link_to) => [ { icon:, icon_position: } => look, attributes ]
      url ||= content if content_block
      attributes = lc_attributes(lc_button_root(**look), attributes)
      raise ArgumentError, "Links cannot be disabled; use lc_button for a disabled control" if attributes[:disabled]

      link_to(lc_button_content((content unless content_block), icon, icon_position, &content_block), url, attributes)
    end

    def lc_button_to(content = nil, url = nil, **options, &content_block)
      Button.parse(options, :lc_button_to) => [ { icon:, icon_position:, form_attributes:, available_at:, waiting_label: } => look, attributes ]
      url ||= content if content_block
      root = lc_button_root(**look)
      content = lc_button_content((content unless content_block), icon, icon_position, &content_block)
      root, content = lc_button_wait(root, content, available_at, waiting_label) if available_at
      button_to(content, url, lc_attributes(root, attributes).merge(form: lc_button_form(form_attributes)))
    end

    private
      def lc_button_root(variant:, tone:, size:, block:, layout: :inline, elevated: false, **)
        raise ArgumentError, "elevated: lifts a button off what is behind it; a glass one already floats" if elevated && variant == :glass

        classes = lc_class("lc-button", variant, (tone unless tone == :default), size, (:block if block), (layout unless layout == :inline), (:elevated if elevated))
        { class: [ classes, (lc_glass_classes(:bar) if variant == :glass) ].compact.join(" "), data: { slot: "button" } }
      end

      def lc_button_content(content, icon, icon_position, &content_block)
        glyph = lc_icon(icon, data: { icon: "inline-#{icon_position}" }) if icon
        content = capture(&content_block) if content_block
        safe_join((icon_position == :end ? [ content, glyph ] : [ glyph, content ]).compact)
      end

      # A button that can't be pressed until available_at. While it waits it is aria-disabled, so it
      # stays focusable and its click does nothing, and it shows the waiting label in place of its
      # content, which waits in a <template> (helpers/cooldown.js counts down and puts it back). The
      # server renders the moment and the state at that moment, so a reload keeps the wait; without
      # JavaScript the button still submits, and the server's rate limit is what holds it back.
      def lc_button_wait(root, content, available_at, waiting_label)
        at = available_at.to_time if available_at.is_a?(Time) || available_at.is_a?(DateTime)
        raise ArgumentError, "available_at: must be a Time" unless at

        label = strip_tags(content.to_s).squish
        raise ArgumentError, "A button with available_at: needs a text content or waiting_label:" if label.empty? && waiting_label.blank?

        seconds = (at - Time.current).ceil
        waiting_label ||= if seconds >= 60
          lc_t("lostcoords.ui.button.waiting_time", label: label, time: "%{time}")
        else
          lc_t("lostcoords.ui.button.waiting", label: label, seconds: "%{seconds}")
        end
        available = lc_t("lostcoords.ui.button.available", label: label.presence || waiting_label.gsub(/%\{(?:seconds|time)\}/, "").squish)
        root = lc_attributes(root, { data: { lc_available_at: (at.to_r * 1000).round, lc_waiting_label: waiting_label, lc_available_label: available } })
        return [ root, content ] unless seconds.positive?

        waiting = tag.span(lc_waiting_text(waiting_label, seconds), data: { slot: "button-wait" })
        [ lc_attributes(root, { aria: { disabled: true } }), waiting + tag.template(content, data: { slot: "button-ready" }) ]
      end

      # As helpers/cooldown.js writes it: %{seconds} as a number, %{time} as m:ss, or h:mm:ss from an hour.
      def lc_waiting_text(label, seconds)
        hours, rest = seconds.divmod(3600)
        minutes, secs = rest.divmod(60)
        time = hours.positive? ? format("%d:%02d:%02d", hours, minutes, secs) : format("%d:%02d", minutes, secs)
        label.gsub("%{seconds}", seconds.to_s).gsub("%{time}", time)
      end

      def lc_button_form(form_attributes)
        lc_attributes({ class: "lc-button-form" }, form_attributes)
      end
  end
end
