module Lostcoords::Ui
  module InView
    extend Component
    component helpers: %i[lc_reveal], classes: %w[lc-reveal], variables: %w[--lc-reveal-distance --lc-reveal-duration],
      attributes: %w[data-lc-in-view data-lc-in-view-margin data-lc-in-view-motion data-lc-in-view-once data-lc-in-view-threshold data-lc-in-view-watch]
    event "lc-in-view:enter", "The element came into view"
    event "lc-in-view:leave", "The element left the view"
    element :div, option: :as
    argument :block, "Its content"
    option :as, "The element", default: :div
    option :once, "Stays shown once it has been seen; false hides it again as it leaves", [ true, false ]
    option :threshold, "How much of it must be on screen, from 0 to 1", [ Numeric ], default: 0.2
    option :margin, "Grows or shrinks the screen it enters, as a CSS margin such as \"0px 0px -10% 0px\""
  end

  module InViewHelper
    # Content that rises and fades in as it scrolls into view, and is simply there under reduced
    # motion or without JavaScript. It is the in-view marker with a look: `import "lostcoords/ui"`
    # sets data-lc-in-view on every element with data-lc-in-view-watch while it is on screen, from
    # one IntersectionObserver per threshold and margin. Mark your own elements with the same
    # attributes for a reveal of your own or for media that plays only where it can be seen.
    def lc_reveal(**options, &block)
      InView.parse(options) => [ { as:, once:, threshold:, margin: }, attributes ]
      raise ArgumentError, "threshold: must be from 0 to 1" unless threshold.between?(0, 1)

      watch = { lc_in_view_watch: "", lc_in_view_once: ("" if once), lc_in_view_threshold: threshold, lc_in_view_margin: margin.presence }
      tag.public_send(as, **lc_attributes({ class: "lc-reveal", data: watch }, attributes), &block)
    end
  end
end
