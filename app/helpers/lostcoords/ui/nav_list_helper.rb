module Lostcoords::Ui
  module NavList
    LAYOUTS = %i[column row].freeze
    # How the current link is marked: a fill behind it, or a bar under it over a rule (a tab bar).
    INDICATORS = %i[fill underline].freeze
    # dock: a breakpoint below which a row is the phone's dock, or true for every width.
    DOCKS = [ true, :sm, :md, :lg ].freeze
  end

  module NavListHelper
    # Links to the pages of a section. It yields a builder: `nav.link "Billing", billing_path`, and
    # `nav.group "Account" do … end` for a titled group in a column. A link to the page the reader is
    # on is marked with aria-current="page", and one mark slides to it from where it was on the page
    # before. layout: :row lays the links in one line that scrolls sideways when it is too long and
    # keeps the current link in view. indicator: :underline is a row of tabs over a rule, each a link
    # to its own URL.
    #
    # dock: :sm makes a row the phone's dock below that breakpoint (true: at every width), wherever
    # it is rendered: equal cells in a glass pill fixed at the bottom of the screen, each icon above
    # its label (up to five links). It keeps clear of the home indicator and the screen's corners,
    # leaves room for an lc_dock's button while an lc_dock is on the page (hidden or not, so it keeps
    # one width as the button comes and goes), reserves its room at the end of
    # the page (--lc-dock-room) and hides while the on-screen keyboard is open. From the breakpoint
    # up it is an ordinary row. transition_name: names it for a view transition (see lc_app_header).
    def lc_nav_list(label:, layout: :column, indicator: :fill, dock: nil, transition_name: nil, **attributes, &block)
      lc_label!(label, :label)
      layout = lc_option!(:layout, layout, NavList::LAYOUTS)
      indicator = lc_option!(:indicator, indicator, NavList::INDICATORS)
      raise ArgumentError, "Invalid dock: #{dock.inspect}. Expected one of: true, :sm, :md, :lg" unless dock.nil? || NavList::DOCKS.include?(dock)
      raise ArgumentError, "dock: needs layout: :row" if dock && layout != :row
      raise ArgumentError, "lc_nav_list needs a block" unless block

      classes = lc_class("lc-nav-list", layout, indicator, (dock == true ? :dock : :"dock-#{dock}" if dock))
      defaults = lc_attributes({ class: classes, aria: { label: label }, data: { slot: "nav-list", controller: "lc-nav" } }, lc_transition_name(transition_name) || {})
      tag.nav(**lc_attributes(defaults, attributes)) do
        safe_join([
          (tag.span(class: lc_glass_classes(:panel, :thick), aria: { hidden: true }, data: { slot: "nav-glass" }) if dock),
          tag.span(aria: { hidden: true }, data: { slot: "nav-indicator", lc_nav_target: "indicator" }),
          tag.ul(capture(Parts::NavList.new(self), &block), role: "list")
        ].compact)
      end
    end
  end
end
