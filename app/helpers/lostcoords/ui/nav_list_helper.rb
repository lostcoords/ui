module Lostcoords::Ui
  module NavList
    extend Component
  end

  module NavListHelper
    # Links to the pages of a section. It yields a builder: `nav.link "Billing", billing_path`, and
    # `nav.group "Account" do … end` for a titled group in a column. A link to the page the reader is
    # on is marked with aria-current="page", and one mark slides to it from where it was on the page
    # is at the pressed link at once, in the same frame (slide: true moves it there over a
    # transform, for a list its links don't replace). A link that swaps a frame sets the page's
    # scroll with the new content, before it paints (scroll:).
    #
    # A docked row is equal cells in a glass pill fixed at the bottom of the screen, each icon above
    # its label (up to five links). It keeps clear of the home indicator and the screen's corners,
    # leaves room for an lc_dock's button while an lc_dock is on the page (hidden or not, so it keeps
    # one width as the button comes and goes), reserves its room at the end of the page
    # (--lc-dock-room) and hides while the on-screen keyboard is open. From the breakpoint up it is
    # a row or an ungrouped sidebar according to its orientation.
    def lc_nav_list(**options, &block)
      NavList.parse(options) => [ { label:, orientation:, indicator:, size:, size_until:, slide:, scroll:, equal:, dock_until:, transition_name:, current_path: }, attributes ]
      lc_label!(label, :label)
      dock = !dock_until.nil?
      sidebar_dock = dock && orientation == :vertical
      if sidebar_dock && (!dock_until || indicator != :fill)
        raise ArgumentError, "a vertical dock needs a dock_until: breakpoint and indicator: :fill"
      end
      raise ArgumentError, "size_until: makes the row compact below a breakpoint; size: :sm is compact at every width" if size_until && size == :sm
      raise ArgumentError, "equal: needs orientation: :horizontal" if equal && orientation != :horizontal
      raise ArgumentError, "lc_nav_list needs a block" unless block

      classes = lc_class("lc-nav-list", (:horizontal if orientation == :horizontal), indicator, (:sm if size == :sm), (:"sm-until-#{size_until}" if size_until), (:slide if slide), (:equal if equal), (dock_until ? :"dock-until-#{dock_until}" : :dock if dock))
      # Named, its indicator is named too, so a view transition slides it from the last page's link.
      named = lc_transition_name(transition_name)&.then { |style| { style: "#{style[:style]}; --_lc-nav-indicator-transition-name: #{transition_name}-indicator" } }
      links = Parts::NavList.new(self, current_path, sidebar_dock:)
      list = tag.ul(capture(links, &block), role: "list")
      # data-lc-current: a link is the current page, so the indicator shows. lc-nav keeps it as the
      # current link changes; a stylesheet rule that looked inside the list for it was tried on every
      # list in every restyle.
      defaults = lc_attributes({ class: classes, aria: { label: label }, data: { slot: "nav-list", controller: "lc-nav", lc_current: ("" if links.current?), lc_nav_scroll: (scroll.to_s unless scroll == :keep) } }, named || {})
      tag.nav(**lc_attributes(defaults, attributes)) do
        safe_join([
          (tag.span(class: lc_glass_classes(:panel), aria: { hidden: true }, data: { slot: "nav-list-glass" }) if dock),
          tag.span(aria: { hidden: true }, data: { slot: "nav-list-indicator" }),
          list
        ].compact)
      end
    end
  end
end
