module Lostcoords::Ui
  module AppHeader
    # The glass behind the scrolled bar: :thick for a bar as wide as the page, :bar for a bar
    # narrower than the page, which then reads as a floating pill.
    GLASSES = %i[thick bar].freeze
  end

  module AppHeaderHelper
    # The page's sticky header: a bar whose glass shows once the page scrolls. It yields a builder:
    # header.start holds the logo or a back button, header.nav the main links and header.actions the
    # controls at the end; anything else the block renders sits in the bar in order.
    # bar_attributes: go to the bar, such as a max width. The header keeps clear of the notch and
    # the screen's rounded corners, and while it is on the page --lc-sticky-offset and the page's
    # scroll padding clear it, so anchors and focused controls never land under it.
    # transition_name: names it for a view transition, so it stays put while the page changes under
    # it. The name applies only while a transition runs: a named element is a backdrop root, and the
    # glass would otherwise stop blurring the page. glass: picks the scrolled bar's glass.
    def lc_app_header(glass: :thick, bar_attributes: {}, transition_name: nil, **attributes, &block)
      raise ArgumentError, "lc_app_header needs a block" unless block

      glass = lc_option!(:glass, glass, AppHeader::GLASSES)
      content = capture(Parts::AppHeader.new(self), &block)
      data = { slot: "app-header", controller: "lc-app-header", action: "scroll@window->lc-app-header#scroll:passive" }
      defaults = lc_attributes({ class: "lc-app-header", data: data }, lc_transition_name(transition_name) || {})
      tag.header(**lc_attributes(defaults, attributes)) do
        tag.div(**lc_attributes({ data: { slot: "app-header-bar" } }, bar_attributes)) do
          safe_join([ tag.span(class: lc_class("lc-glass", glass), aria: { hidden: true }, data: { slot: "app-header-glass" }), content ])
        end
      end
    end
  end
end
