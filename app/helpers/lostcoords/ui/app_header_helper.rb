module Lostcoords::Ui
  module AppHeader
    extend Component
  end

  module AppHeaderHelper
    # The page's sticky header: a bar whose glass shows once the page scrolls. It yields a builder:
    # header.start holds the logo or a back button, header.nav the main links and header.actions the
    # controls at the end; anything else the block renders sits in the bar in order. The header
    # keeps clear of the notch and the screen's rounded corners, and while it is on the page
    # --lc-sticky-offset and the page's scroll padding clear it, so anchors and focused controls
    # never land under it.
    def lc_app_header(**options, &block)
      AppHeader.parse(options) => [ { variant:, bar_attributes:, transition_name: }, attributes ]
      raise ArgumentError, "lc_app_header needs a block" unless block

      content = capture(Parts::AppHeader.new(self), &block)
      data = { slot: "app-header" }
      defaults = lc_attributes({ class: lc_class("lc-app-header", (:bar if variant == :bar)), data: data }, lc_transition_name(transition_name) || {})
      tag.header(**lc_attributes(defaults, attributes)) do
        tag.div(**lc_attributes({ data: { slot: "app-header-bar" } }, bar_attributes)) do
          safe_join([ tag.span(class: lc_class("lc-glass", (:bar if variant == :bar)), aria: { hidden: true }, data: { slot: "app-header-glass" }), content ])
        end
      end
    end
  end
end
