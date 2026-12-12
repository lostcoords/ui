module Lostcoords::Ui
  module NavList
    extend Component
    component classes: %w[lc-nav-list lc-nav-list--dock lc-nav-list--dock-lg lc-nav-list--dock-md lc-nav-list--dock-sm lc-nav-list--row lc-nav-list--underline],
      slots: %w[nav-list nav-count nav-glass nav-group nav-group-title nav-indicator nav-item nav-label nav-link],
      utilities: %w[lc-nav-dock], variables: %w[--lc-nav-dock-indicator --lc-nav-indicator], attributes: %w[data-lc-current data-lc-nav-initial], controllers: %w[lc-nav]
    element :nav, only: :lc_nav_list
    element :a, only: :link
    option :label, "Names the navigation", required: true
    option :layout, "row lays the links in one line that scrolls sideways and keeps the current link in view", %i[column row]
    option :indicator, "How the current link is marked: a fill behind it, or a bar under it over a rule, as tabs", %i[fill underline]
    option :dock, "A row that is the phone's dock below this breakpoint (true: at every width), wherever it is rendered", [ :sm, :md, :lg, true ], default: nil
    option :transition_name, "Names it for a view transition while one runs (see lc_app_header)"
    argument :label, "The link's text; or pass the URL alone and a block", only: :link
    argument :url, "Where it goes", only: :link
    option :icon, "A Heroicon before the label", only: :link
    option :current, "Marks the page the reader is on with aria-current=\"page\"; auto does when the link's URL is the page's", [ :auto, true, false ], only: :link
    option :count, "A muted number after the label", only: :link
    argument :title, "Names the group, above its links", only: :group
    removed :compact, "use size: :sm", "0.18.0"
    removed :indent, "use lc_toc for an indented list", "0.18.0"
    aria "<nav>", "Named by label:"
    aria "aria-current", "page, on the link to the page shown, and on a link as soon as it is pressed"
  end

  module NavListHelper
    # Links to the pages of a section. It yields a builder: `nav.link "Billing", billing_path`, and
    # `nav.group "Account" do … end` for a titled group in a column. A link to the page the reader is
    # on is marked with aria-current="page", and one mark slides to it from where it was on the page
    # before.
    #
    # A docked row is equal cells in a glass pill fixed at the bottom of the screen, each icon above
    # its label (up to five links). It keeps clear of the home indicator and the screen's corners,
    # leaves room for an lc_dock's button while an lc_dock is on the page (hidden or not, so it keeps
    # one width as the button comes and goes), reserves its room at the end of the page
    # (--lc-dock-room) and hides while the on-screen keyboard is open. From the breakpoint up it is
    # an ordinary row.
    def lc_nav_list(**options, &block)
      NavList.parse(options) => [ { label:, layout:, indicator:, dock:, transition_name: }, attributes ]
      lc_label!(label, :label)
      raise ArgumentError, "dock: needs layout: :row" if dock && layout != :row
      raise ArgumentError, "lc_nav_list needs a block" unless block

      classes = lc_class("lc-nav-list", layout, indicator, (dock == true ? :dock : :"dock-#{dock}" if dock))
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
          (tag.span(class: lc_glass_classes(:panel, :thick), aria: { hidden: true }, data: { slot: "nav-glass" }) if dock),
          tag.span(aria: { hidden: true }, data: { slot: "nav-indicator" }),
          list
        ].compact)
      end
    end
  end
end
