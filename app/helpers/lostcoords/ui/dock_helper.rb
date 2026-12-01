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
    # While it shows, the page's end keeps its room (--lc-dock-room), so the last content scrolls
    # clear of it. It keeps clear of the home indicator and the screen's corners, hides while the
    # on-screen keyboard is open, and the page's scroll padding keeps focused controls above it.
    # A nav list with dock: rendered elsewhere, such as a section's tabs, docks beside its button.
    # transition_name: names it for a view transition (see lc_app_header).
    def lc_dock(until: :sm, transition_name: nil, **attributes, &block)
      raise ArgumentError, "lc_dock needs a block" unless block

      # until is a keyword, so the option is read by name.
      breakpoint = binding.local_variable_get(:until)
      raise ArgumentError, "Invalid until: #{breakpoint.inspect}. Expected one of: :sm, :md, :lg, false" unless Dock::UNTIL.include?(breakpoint)

      classes = lc_class("lc-dock", (:"until-#{breakpoint}" if breakpoint))
      defaults = lc_attributes({ class: classes, data: { slot: "dock", controller: "lc-dock", lc_top_layer_floor: "" } }, lc_transition_name(transition_name) || {})
      tag.div(capture(Parts::Dock.new(self), &block), **lc_attributes(defaults, attributes))
    end
  end
end
