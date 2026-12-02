module Lostcoords::Ui
  module Skeleton
    extend Component
    component classes: %w[lc-skeleton], slots: %w[skeleton]
  end

  module SkeletonHelper
    # A placeholder line, full width and one line tall; size it with class:. It is hidden from
    # assistive technology, so mark the region that is loading with aria-busy.
    def lc_skeleton(**attributes)
      tag.span(**lc_attributes({ class: "lc-skeleton", aria: { hidden: true }, data: { slot: "skeleton" } }, attributes))
    end
  end
end
