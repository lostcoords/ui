module Lostcoords::Ui
  module Alert
    ICONS = {
      default: "information-circle", primary: "information-circle", success: "check-circle",
      warning: "exclamation-triangle", destructive: "exclamation-circle"
    }.freeze
    TONES = ICONS.keys.freeze
  end

  module AlertHelper
    # A message in place. A destructive alert is role="alert", announced at once; the others are
    # role="status". A block adds content below the message and yields a builder with an actions part.
    def lc_alert(message = nil, title: nil, tone: :destructive, **attributes, &block)
      tone = lc_option!(:tone, tone, Alert::TONES)
      raise ArgumentError, "lc_alert needs a message, a title or a block" if message.blank? && title.blank? && block.nil?

      extra = capture(Parts::Alert.new(self), &block) if block
      body = [
        (tag.p(title, data: { slot: "alert-title" }) if title.present?),
        (tag.p(message, data: { slot: "alert-description" }) if message.present?),
        extra.presence
      ].compact
      defaults = { class: lc_class("lc-alert", tone), role: (tone == :destructive ? "alert" : "status"), data: { slot: "alert" } }
      tag.div(safe_join([ lc_alert_icon(tone), tag.div(safe_join(body), data: { slot: "alert-body" }) ]), **lc_attributes(defaults, attributes))
    end

    private
      def lc_alert_icon(tone)
        lc_icon(Alert::ICONS.fetch(tone), variant: :mini, data: { slot: "alert-icon" })
      end
  end
end
