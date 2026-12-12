module Lostcoords::Ui
  module Dock
    extend Component
    component classes: %w[lc-dock lc-dock--until-lg lc-dock--until-md lc-dock--until-sm], controllers: %w[lc-dock],
      slots: %w[dock dock-action dock-action-icon dock-action-label dock-actions dock-button dock-menu dock-scrim],
      variables: %w[--lc-dock-bottom --lc-dock-edge --lc-dock-room --lc-dock-size], attributes: %w[data-lc-dock]
    element :div, only: %i[lc_dock menu]
    element :button, :a, only: %i[action menu_action]
    option :until, "The breakpoint from which it hides, or false for a dock at every width", [ :sm, :md, :lg, false ]
    option :transition_name, "Names it for a view transition while one runs (see lc_app_header)"
    argument :attributes, "lc_nav_list's options; label: names the navigation", only: :nav
    option :label, "Names the button and its menu", required: true, only: :menu
    option :icon, "The button's Heroicon", default: "plus", only: :menu
    option :id, "The menu's id; made from the label by default", only: :menu
    argument :label, "Names the button, or the action", only: %i[action menu_action]
    option :icon, "Its Heroicon", required: true, only: %i[action menu_action]
    option :href, "Makes it a link", only: %i[action menu_action]
    flag :primary, "Fills the main action", only: :menu_action
    aria "aria-current", "page, on the link to the page shown in dock.nav"
    aria "aria-haspopup", "menu, on dock.menu's button, which opens an lc_menu"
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
