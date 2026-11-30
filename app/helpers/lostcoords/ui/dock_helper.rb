module Lostcoords::Ui
  module Dock
    # The breakpoint from which the dock hides, or false for a dock at every width.
    UNTIL = [ :sm, :md, :lg, false ].freeze
  end

  module DockHelper
    # A bar that floats at the bottom of a phone's screen. It yields a builder, and any one part is
    # a dock: dock.nav for up to five destinations (four beside a button), dock.menu for a round
    # button whose actions fan out above it, dock.action for a round button that does one thing.
    # until: is the breakpoint from which it hides (:sm by default; false keeps it at every width).
    # Render it last in the page: it reserves its own height there, so the last content scrolls
    # clear of it. It keeps clear of the home indicator and the screen's corners, hides while the
    # on-screen keyboard is open, and the page's scroll padding keeps focused controls above it.
    def lc_dock(until: :sm, **attributes, &block)
      raise ArgumentError, "lc_dock needs a block" unless block

      # until is a keyword, so the option is read by name.
      breakpoint = binding.local_variable_get(:until)
      raise ArgumentError, "Invalid until: #{breakpoint.inspect}. Expected one of: :sm, :md, :lg, false" unless Dock::UNTIL.include?(breakpoint)

      classes = lc_class("lc-dock", (:"until-#{breakpoint}" if breakpoint))
      dock = tag.div(capture(Parts::Dock.new(self), &block), **lc_attributes({ class: classes, data: { slot: "dock", controller: "lc-dock", lc_top_layer_floor: "" } }, attributes))
      safe_join([ dock, tag.div(aria: { hidden: true }, data: { slot: "dock-space" }) ])
    end
  end
end
