module Lostcoords::Ui
  # Page chrome: the sticky application header and the phone dock.
  module ShellHelper
    # A sticky header whose glass fades in once the page scrolls. Yields a builder: header.brand,
    # header.nav and header.actions render in that order along the bar. bar: adds attributes to the
    # bar, such as a max width. While it renders, --lc-sticky-offset clears it for anchors and sidebars.
    def lc_app_header(bar: {}, **attributes, &block)
      raise ArgumentError, "lc_app_header needs a block" unless block

      content = capture(Parts::AppHeader.new(self), &block)
      tag.header(**lc_legacy_attributes({ class: "lc-app-header sticky top-0 z-sticky px-3 pt-3 pb-4 sm:px-6",
        data: { slot: "app-header", controller: "lc-app-header", action: "scroll@window->lc-app-header#scroll" } }, attributes)) do
        tag.div(**lc_legacy_attributes({ class: "relative isolate mx-auto flex min-h-16 w-full max-w-page items-center gap-related px-3 py-2 sm:gap-content sm:px-5", data: { slot: "app-header-bar" } }, bar)) do
          safe_join([ tag.span(class: lc_glass_class(thick: true, extra: "lc-app-header__glass pointer-events-none absolute inset-0 -z-raised"), aria: { hidden: true }), content ])
        end
      end
    end

    # A floating bar at the bottom of a phone screen: dock.nav for primary destinations and dock.menu
    # for a button whose actions fan out above it. It reserves its height at the end of the page, so
    # render it last, and it hides while the on-screen keyboard is open.
    def lc_dock(**attributes, &block)
      raise ArgumentError, "lc_dock needs a block" unless block

      content = capture(Parts::Dock.new(self), &block)
      tag.div(**lc_legacy_attributes({ class: "lc-dock", data: { slot: "dock", controller: "lc-dock",
        action: "resize@window->lc-dock#keyboard focusin@document->lc-dock#keyboard focusout@document->lc-dock#keyboard" } }, attributes)) do
        safe_join([ content, tag.div(class: "lc-dock__space", aria: { hidden: true }) ])
      end
    end
  end
end
