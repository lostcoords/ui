module Lostcoords::Ui
  module ViewTransition
    extend Component
    component helpers: %i[lc_view_transition_meta_tag], attributes: %w[data-lc-transition-name]
  end

  module ViewTransitionHelper
    # In the layout's <head>: Turbo 8 runs a visit inside a view transition when the page it leaves
    # and the page it renders both carry this meta, and skips it when the person asks for reduced
    # motion or the browser has no view transitions. Without a name of its own the page crossfades.
    # An element with data-lc-transition-name="<name>" moves into the element of that name on the
    # next page: `import "lostcoords/ui"` names it only while it is on screen as Turbo captures a
    # page, gives a name to the first such element only, and takes the names away once the visit
    # has finished, so between visits nothing is named.
    def lc_view_transition_meta_tag(**attributes)
      tag.meta(**lc_attributes({ name: "view-transition", content: "same-origin" }, attributes))
    end
  end
end
