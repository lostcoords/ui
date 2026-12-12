module Lostcoords::Ui
  module NavList
    extend Component
    component classes: %w[lc-nav-list lc-nav-list--dock lc-nav-list--dock-until-lg lc-nav-list--dock-until-md lc-nav-list--dock-until-sm lc-nav-list--equal lc-nav-list--horizontal lc-nav-list--sm lc-nav-list--underline],
      slots: %w[nav-list nav-list-count nav-list-glass nav-list-group nav-list-group-title nav-list-indicator nav-list-item nav-list-label nav-list-link],
      utilities: %w[lc-nav-dock], variables: %w[--lc-nav-dock-indicator --lc-nav-indicator], attributes: %w[data-lc-current data-lc-nav-initial], controllers: %w[lc-nav]
    element :nav, only: :lc_nav_list
    element :a, only: :link
    option :label, "Names the navigation", required: true
    option :orientation, "vertical is a column of links; horizontal lays them in one row that scrolls sideways and keeps the current link in view", %i[vertical horizontal]
    option :indicator, "How the current link is marked: a fill behind it, or a bar under it over a rule, as tabs", %i[fill underline]
    option :size, "sm is the compact row, for links that must fit a phone: less space either side of each link's text", %i[md sm]
    flag :equal, "Gives each link an equal share of the row's width, as tabs, instead of the width of its text; a row too narrow for them still scrolls. Needs orientation: :horizontal"
    option :dock_until, "Makes the row the phone's dock, wherever it is rendered, until this breakpoint, from which it is an ordinary row; false docks it at every width, as lc_dock's until: false", [ :sm, :md, :lg, false ], default: nil
    option :transition_name, "Names it for a view transition while one runs (see lc_app_header)"
    argument :label, "The link's text; or pass the URL alone and a block", only: :link
    argument :url, "Where it goes", only: :link
    option :icon, "A Heroicon before the label", only: :link
    option :current, "aria-current: page marks the page the reader is on; auto does when the link's URL is the page's, false never", [ :auto, :page, false ], only: :link
    option :count, "A muted number after the label", only: :link
    argument :title, "Names the group, above its links", only: :group
    removed :layout, "use orientation: :horizontal for layout: :row, or leave it out for :column", "0.24.0"
    removed :current, "use current: :page", "0.24.0", value: true
    removed :dock, "use dock_until: with the same breakpoint, or dock_until: false for dock: true, a dock at every width", "0.24.0"
    aria "<nav>", "Named by label:"
    aria "aria-current", "page, on the link to the page shown, and on a link as soon as it is pressed"
  end

  module NavListHelper
    # Links to the pages of a section. It yields a builder: `nav.link "Billing", billing_path`, and
    # `nav.group "Account" do … end` for a titled group in a column. A link to the page the reader is
    # on is marked with aria-current="page", and one mark slides to it from where it was on the page
    # before. A list with an id: that a Turbo render replaces (tabs inside the frame they swap, a
    # layout's nav on a visit) starts its mark where the last list had it and slides it to the new
    # link, while the content swaps at once; without an id the mark is simply there.
    #
    # A docked row is equal cells in a glass pill fixed at the bottom of the screen, each icon above
    # its label (up to five links). It keeps clear of the home indicator and the screen's corners,
    # leaves room for an lc_dock's button while an lc_dock is on the page (hidden or not, so it keeps
    # one width as the button comes and goes), reserves its room at the end of the page
    # (--lc-dock-room) and hides while the on-screen keyboard is open. From the breakpoint up it is
    # an ordinary row.
    def lc_nav_list(**options, &block)
      NavList.parse(options) => [ { label:, orientation:, indicator:, size:, equal:, dock_until:, transition_name: }, attributes ]
      lc_label!(label, :label)
      dock = !dock_until.nil?
      raise ArgumentError, "dock_until: needs orientation: :horizontal" if dock && orientation != :horizontal
      raise ArgumentError, "equal: needs orientation: :horizontal" if equal && orientation != :horizontal
      raise ArgumentError, "lc_nav_list needs a block" unless block

      classes = lc_class("lc-nav-list", (:horizontal if orientation == :horizontal), indicator, (:sm if size == :sm), (:equal if equal), (dock_until ? :"dock-until-#{dock_until}" : :dock if dock))
      # Named, its indicator is named too, so a view transition slides it from the last page's link.
      named = lc_transition_name(transition_name)&.then { |style| { style: "#{style[:style]}; --_lc-nav-indicator-transition-name: #{transition_name}-indicator" } }
      links = Parts::NavList.new(self)
      list = tag.ul(capture(links, &block), role: "list")
      # data-lc-current: a link is the current page, so the indicator shows. lc-nav keeps it as the
      # current link changes; a stylesheet rule that looked inside the list for it was tried on every
      # list in every restyle.
      defaults = lc_attributes({ class: classes, aria: { label: label }, data: { slot: "nav-list", controller: "lc-nav", lc_current: ("" if links.current?) } }, named || {})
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
