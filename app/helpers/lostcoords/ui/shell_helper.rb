module Lostcoords::Ui
  # Page chrome: the sticky application header and the phone dock.
  module ShellHelper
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
