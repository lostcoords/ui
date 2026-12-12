module Lostcoords::Ui
  module AppHeader
    extend Component
    component classes: %w[lc-app-header], slots: %w[app-header app-header-actions app-header-bar app-header-glass app-header-start],
      variables: %w[--lc-app-header-bar-inset-end --lc-app-header-bar-inset-start --lc-app-header-bar-width --lc-app-header-padding-block-end --lc-app-header-padding-block-start --lc-app-header-scrolled --lc-sticky-offset]
    element :header
    option :variant, "The scrolled bar's look: glass for a bar as wide as the page, bar for one narrower, which reads as a floating pill", %i[thick bar]
    option :bar_attributes, "Attributes for the bar, such as a max width", default: {}
    option :transition_name, "Names it for a view transition while one runs, so it stays put as the page changes; a named element is a backdrop root, so the name applies only then"
    argument :attributes, "lc_nav_list's options; the label is \"Main\" unless given", only: :nav
    removed :glass, "use variant:", "0.24.0"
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
      defaults = lc_attributes({ class: "lc-app-header", data: data }, lc_transition_name(transition_name) || {})
      tag.header(**lc_attributes(defaults, attributes)) do
        tag.div(**lc_attributes({ data: { slot: "app-header-bar" } }, bar_attributes)) do
          safe_join([ tag.span(class: lc_class("lc-glass", (:bar if variant == :bar)), aria: { hidden: true }, data: { slot: "app-header-glass" }), content ])
        end
      end
    end
  end
end
