module Lostcoords::Ui
  # The kit's Turbo Stream actions, which the engine adds to turbo_stream when turbo-rails is loaded.
  # importing lostcoords/ui registers their client side in Turbo.StreamActions.
  module TurboStreams
    POLITENESS = %i[polite assertive].freeze

    # Has screen readers read message out, as a stream updates the page:
    #
    #   turbo_stream.lc_announce "Expense added"
    #   turbo_stream.lc_announce "Couldn't save", politeness: :assertive
    #
    # It writes to the kit's persistent live region (lc_toast_region's, added on the first
    # announcement where there is none), and the same message twice is read twice. Assertive
    # interrupts what is being read; keep it for what can't wait.
    def lc_announce(message, politeness: :polite)
      raise ArgumentError, "lc_announce needs a message" if message.blank?
      raise ArgumentError, "Invalid politeness: #{politeness.inspect}. Expected one of: #{POLITENESS.map(&:inspect).join(', ')}" unless POLITENESS.include?(politeness.to_s.to_sym)

      turbo_stream_action_tag :lc_announce, politeness: politeness.to_s, template: ERB::Util.html_escape(message.to_s)
    end
  end
end
