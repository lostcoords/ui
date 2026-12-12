module Lostcoords::Ui
  module ViewTransition
    extend Component
    component helpers: %i[lc_view_transition_meta_tag], attributes: %w[data-lc-transition-live data-lc-transition-name data-lc-transition-pressed-only data-lc-view-transition]
    element :meta
    flag :crossfade, "Runs a transition on every visit, a crossfade of the whole page where nothing is named; by default a visit from a page with nothing named on screen swaps it plainly"
  end

  module ViewTransitionHelper
    # In the layout's <head>: Turbo 8 runs a visit inside a view transition when the page it leaves
    # and the page it renders both carry this meta, and skips it when the person asks for reduced
    # motion or the browser has no view transitions. An element with data-lc-transition-name="<name>"
    # moves into the element of that name on the next page: `import "lostcoords/ui"` names it only
    # while it is on screen, wholly inside any scroller that holds it, as Turbo captures a page,
    # gives a name to the first such element only, and takes the names away once the visit has
    # finished, so between visits nothing is named. data-lc-transition-pressed-only names one on
    # the page left only when the reader pressed it. data-lc-transition-live, with an id, on an
    # element that stays through the visit (a map that is data-turbo-permanent) keeps it live and
    # clickable while the transition runs, instead of frozen in the page's picture. A visit from a page with nothing named, or
    # under the app's own reduced motion (<html data-motion="reduced"> or "none"), runs no
    # transition at all, unless crossfade: true.
    def lc_view_transition_meta_tag(**options)
      ViewTransition.parse(options) => [ { crossfade: }, attributes ]
      tag.meta(**lc_attributes({ name: "view-transition", content: "same-origin", data: { lc_view_transition: crossfade ? "crossfade" : "named" } }, attributes))
    end
  end
end
