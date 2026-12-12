module Lostcoords::Ui
  module Alert
    extend Component
    component classes: %w[lc-alert lc-alert--destructive lc-alert--primary lc-alert--success lc-alert--warning],
      slots: %w[alert alert-actions alert-body alert-description alert-icon alert-title]
    element :div
    argument :message, "What it says; a block adds content below it"
    ICONS = {
      default: "information-circle", primary: "information-circle", success: "check-circle",
      warning: "exclamation-triangle", destructive: "exclamation-circle"
    }.freeze
    option :title, "A bold first line above the message"
    option :tone, "Its colour role and icon: default is a note in the text's own colour; destructive, for an error, is role=\"alert\", announced at once, the others role=\"status\"", ICONS.keys
  end

  module AlertHelper
    # A message in place. A block adds content below the message and yields a builder with an
    # actions part.
    def lc_alert(message = nil, **options, &block)
      Alert.parse(options) => [ { title:, tone: }, attributes ]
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
      def lc_alert_icon(tone) = lc_icon(Alert::ICONS.fetch(tone), variant: :mini, data: { slot: "alert-icon" })
  end
end
