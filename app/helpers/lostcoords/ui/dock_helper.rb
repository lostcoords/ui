module Lostcoords::Ui
  module Dock
    extend Component
  end

  module DockHelper
    # A bar that floats at the bottom of a phone's screen. It yields a builder, and any one part is
    # a dock: dock.nav for up to five destinations (four beside a button), dock.menu for a round
    # button whose actions fan out above it, dock.action for a round button that does one thing.
    # While it shows, the page's end keeps its room (--lc-dock-room), so the last content scrolls
    # clear of it. It keeps clear of the home indicator and the screen's corners, hides while the
    # on-screen keyboard is open, and the page's scroll padding keeps focused controls above it.
    # A nav list with dock_until: rendered elsewhere, such as a section's tabs, docks beside its button.
    def lc_dock(**options, &block)
      Dock.parse(options) => [ { until: breakpoint, transition_name: }, attributes ]
      raise ArgumentError, "lc_dock needs a block" unless block

      classes = lc_class("lc-dock", (:"until-#{breakpoint}" if breakpoint))
      defaults = lc_attributes({ class: classes, data: { slot: "dock", controller: "lc-dock", lc_top_layer_floor: "" } }, lc_transition_name(transition_name) || {})
      tag.div(capture(Parts::Dock.new(self), &block), **lc_attributes(defaults, attributes))
    end
  end
end
